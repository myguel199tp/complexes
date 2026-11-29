"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { utils, writeFileXLSX } from "xlsx";
import { FaExclamationTriangle, FaFileExcel } from "react-icons/fa";
import { useConjuntoStore } from "@/app/(sets)/ensemble/components/use-store";
import {
  Callout,
  LoadingCards,
  SectionTitle,
  Stat,
  ui,
} from "@/app/(panel)/my-b2b/_components/b2b-ui";
import {
  BudgetExecution,
  BudgetService,
  ExecutionRow,
} from "../../services/accountingService";

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

const money = (value: number) =>
  value.toLocaleString("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  });

/**
 * Medidor de un rubro: el relleno es lo ejecutado sobre lo presupuestado y el
 * riel es un tono claro del mismo color. Un gasto por encima de lo
 * presupuestado pasa a rojo y lo dice con ícono y texto, no solo con color.
 */
function Meter({ row }: { row: ExecutionRow }) {
  const percent = row.percent ?? 0;
  const over = row.kind === "expense" && (row.variance ?? 0) > 0 && row.budgeted > 0;
  const width = Math.max(0, Math.min(100, percent));

  const fill = over ? "bg-red-600 dark:bg-red-400" : "bg-cyan-600 dark:bg-cyan-400";
  const track = over ? "bg-red-100 dark:bg-red-900/40" : "bg-cyan-100 dark:bg-cyan-900/40";

  return (
    <div
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      aria-label={`${row.label}: ${row.percent ?? 0} % ejecutado`}
      className={`h-2 w-full overflow-hidden rounded-full ${track}`}
    >
      <div className={`h-full rounded-full ${fill}`} style={{ width: `${width}%` }} />
    </div>
  );
}

function RowItem({ row }: { row: ExecutionRow }) {
  const over = row.kind === "expense" && (row.variance ?? 0) > 0 && row.budgeted > 0;
  const short = row.kind === "income" && (row.variance ?? 0) < 0;

  return (
    <div
      className="grid grid-cols-1 gap-1.5 py-2.5 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.2fr)] sm:items-center sm:gap-4"
      title={`Presupuesto ${money(row.budgeted)} · Ejecutado ${money(row.executed ?? 0)}${
        row.collected !== null ? ` · Recaudado ${money(row.collected)}` : ""
      }`}
    >
      <div className="min-w-0">
        <p className={`truncate text-sm font-medium ${ui.strong}`}>{row.label}</p>
        <p className={`text-xs ${ui.faint}`}>
          {row.unbudgeted ? "Sin rubro en el presupuesto" : `Año: ${money(row.annualBudget)}`}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <Meter row={row} />
        <span className={`w-14 shrink-0 text-right text-xs font-semibold tabular-nums ${ui.text}`}>
          {row.percent === null ? "—" : `${row.percent} %`}
        </span>
      </div>

      <div className="text-xs tabular-nums sm:text-right">
        <p className={ui.text}>
          {money(row.executed ?? 0)} <span className={ui.faint}>de {money(row.budgeted)}</span>
        </p>
        {row.collected !== null && (
          <p className={ui.faint}>Recaudado {money(row.collected)}</p>
        )}
        {over && (
          <p className="inline-flex items-center gap-1 font-semibold text-red-700 dark:text-red-300">
            <FaExclamationTriangle aria-hidden /> Por encima {money(row.variance ?? 0)}
          </p>
        )}
        {short && row.budgeted > 0 && (
          <p className="text-amber-700 dark:text-amber-300">
            Faltan {money(Math.abs(row.variance ?? 0))}
          </p>
        )}
      </div>
    </div>
  );
}

function download(report: BudgetExecution) {
  const book = utils.book_new();
  const rowsOf = (rows: ExecutionRow[], withCollected: boolean) =>
    rows.map((row) => ({
      Rubro: row.label,
      "Sin presupuesto": row.unbudgeted ? "Sí" : "",
      "Presupuesto anual": row.annualBudget,
      [`Presupuesto a ${MONTHS[report.upto - 1]}`]: row.budgeted,
      Ejecutado: row.executed ?? 0,
      ...(withCollected ? { Recaudado: row.collected ?? 0 } : {}),
      Diferencia: row.variance ?? 0,
      "% ejecución": row.percent,
      ...Object.fromEntries(
        row.months.flatMap((month, index) => [
          [`${MONTHS[index]} presupuesto`, month.budget],
          [`${MONTHS[index]} ejecutado`, month.executed ?? 0],
        ]),
      ),
    }));

  const t = report.totals;
  const summary = utils.aoa_to_sheet([
    ["Ejecución presupuestal", report.year],
    ["Acumulado a", MONTHS[report.upto - 1]],
    [
      "Presupuesto",
      report.budget
        ? report.budget.status === "approved"
          ? `Aprobado en asamblea${report.budget.approvedAt ? ` el ${report.budget.approvedAt}` : ""}`
          : "Borrador"
        : "Sin presupuesto",
    ],
    [],
    ["", "Presupuesto", "Ejecutado", "Recaudado"],
    ["Ingresos", t.income.budgeted, t.income.executed, t.income.collected],
    ["Gastos", t.expense.budgeted, t.expense.executed],
    ["Resultado", t.result.budgeted, t.result.executed],
    [],
    ["Avisos"],
    ...(report.warnings.length ? report.warnings.map((w) => [w]) : [["Sin avisos"]]),
  ]);
  summary["!cols"] = [{ wch: 28 }, { wch: 18 }, { wch: 18 }, { wch: 18 }];
  utils.book_append_sheet(book, summary, "Resumen");
  utils.book_append_sheet(book, utils.json_to_sheet(rowsOf(report.income, true)), "Ingresos");
  utils.book_append_sheet(
    book,
    utils.json_to_sheet(
      rowsOf(
        report.contingency ? [...report.expense, report.contingency] : report.expense,
        false,
      ),
    ),
    "Gastos",
  );

  writeFileXLSX(book, `ejecucion-presupuestal-${report.year}-a-${MONTHS[report.upto - 1]}.xlsx`);
}

/** Presupuesto contra ejecutado, acumulado de enero al mes elegido. */
export default function ExecutionView({ year }: { year: number }) {
  const conjuntoId = useConjuntoStore((state) => state.conjuntoId) ?? "";
  const [upto, setUpto] = useState<number | undefined>(undefined);

  const { data, isLoading, error } = useQuery({
    queryKey: ["budget-execution", conjuntoId, year, upto ?? "auto"],
    queryFn: () => BudgetService.execution(year, upto),
    enabled: !!conjuntoId,
  });

  if (isLoading) return <LoadingCards count={3} />;
  if (error) return <Callout tone="danger">{(error as Error).message}</Callout>;
  if (!data) return null;

  const t = data.totals;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="flex w-full flex-col gap-1 sm:w-56">
          <span className={ui.label}>Acumulado de enero a</span>
          <select
            className={ui.input}
            value={data.upto}
            onChange={(e) => setUpto(Number(e.target.value))}
          >
            {MONTHS.map((month, index) => (
              <option key={month} value={index + 1}>
                {month}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => download(data)}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <FaFileExcel /> Descargar Excel
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat
          label="Ingresos causados"
          value={money(t.income.executed)}
          hint={`de ${money(t.income.budgeted)} presupuestado · recaudado ${money(t.income.collected)}`}
        />
        <Stat
          label="Gastos ejecutados"
          value={money(t.expense.executed)}
          hint={`de ${money(t.expense.budgeted)} presupuestado${t.expense.percent !== null ? ` (${t.expense.percent} %)` : ""}`}
        />
        <Stat
          label="Resultado"
          value={money(t.result.executed)}
          hint={`Presupuestado ${money(t.result.budgeted)}`}
          tone={t.result.executed < 0 ? "danger" : "neutral"}
        />
      </div>

      {data.warnings.length > 0 && (
        <Callout tone="warning">
          <ul className="ml-4 list-disc space-y-1">
            {data.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </Callout>
      )}

      <section className={`${ui.card} p-4`}>
        <SectionTitle
          title="Ingresos"
          description="Lo causado a las unidades por tipo de cobro, con lo recaudado."
        />
        <div className="mt-2 flex flex-col divide-y divide-slate-200 dark:divide-white/10">
          {data.income.length === 0 ? (
            <p className={`py-3 text-sm ${ui.muted}`}>Nada presupuestado ni causado.</p>
          ) : (
            data.income.map((row) => <RowItem key={row.key} row={row} />)
          )}
        </div>
      </section>

      <section className={`${ui.card} p-4`}>
        <SectionTitle
          title="Gastos"
          description="Lo causado por categoría en el período de cada gasto (sin lo que espera aprobación)."
        />
        <div className="mt-2 flex flex-col divide-y divide-slate-200 dark:divide-white/10">
          {data.expense.length === 0 ? (
            <p className={`py-3 text-sm ${ui.muted}`}>Nada presupuestado ni ejecutado.</p>
          ) : (
            data.expense.map((row) => <RowItem key={row.key} row={row} />)
          )}
        </div>

        {data.contingency && (
          <div className={`mt-3 border-t pt-3 text-sm ${ui.divider} ${ui.text}`}>
            <p className="font-medium">Fondo de imprevistos</p>
            <p className={`text-xs ${ui.muted}`}>
              Presupuestado {money(data.contingency.annualBudget)} en el año
              {data.contingencyCheck?.percent !== null && data.contingencyCheck?.percent !== undefined
                ? ` (${data.contingencyCheck.percent} % de los gastos; la Ley 675 pide mínimo 1 %)`
                : ""}
              . Se aparta del recaudo: la plataforma no lo ejecuta como gasto.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
