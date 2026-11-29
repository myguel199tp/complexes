"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { utils, writeFileXLSX } from "xlsx";
import { FaFileExcel } from "react-icons/fa";
import { useConjuntoStore } from "@/app/(sets)/ensemble/components/use-store";
import {
  Callout,
  LoadingCards,
  Pill,
  Stat,
  ui,
} from "@/app/(panel)/my-b2b/_components/b2b-ui";
import {
  AccountingExport,
  AccountingService,
  SheetRow,
} from "../services/accountingService";

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/** Este mes y los 12 anteriores, en hora de Colombia. */
export function recentPeriods(count = 13) {
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Bogota",
  });
  const [year, month] = today.split("-").map(Number);

  return Array.from({ length: count }, (_, i) => {
    const date = new Date(Date.UTC(year, month - 1 - i, 15));
    const y = date.getUTCFullYear();
    const m = date.getUTCMonth();
    return {
      value: `${y}-${String(m + 1).padStart(2, "0")}`,
      label: `${MONTHS[m]} de ${y}${i === 0 ? " (en curso)" : ""}`,
    };
  });
}

const money = (value: number) =>
  value.toLocaleString("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  });

const SHEETS: { key: keyof AccountingExport["sheets"]; name: string }[] = [
  { key: "movimientos", name: "Movimientos" },
  { key: "recaudo", name: "Recaudo" },
  { key: "causacion", name: "Cuotas causadas" },
  { key: "gastos", name: "Gastos del mes" },
  { key: "pagosGastos", name: "Pagos de gastos" },
];

/** Hoja con anchos razonables; si no hay filas, una nota en vez de vacía. */
function sheetOf(rows: SheetRow[]) {
  const sheet = utils.json_to_sheet(
    rows.length ? rows : [{ Nota: "Sin movimientos en el mes" }],
  );
  const keys = Object.keys(rows[0] ?? { Nota: "" });
  sheet["!cols"] = keys.map((key) => ({
    wch: Math.min(40, Math.max(12, key.length + 2)),
  }));
  return sheet;
}

function download(data: AccountingExport) {
  const book = utils.book_new();
  const t = data.totals;

  const summary = utils.aoa_to_sheet([
    ["Exporte contable", data.label],
    ["Conjunto", data.conjunto.name],
    ["NIT", data.conjunto.nit],
    ["Generado", new Date(data.generatedAt).toLocaleString("es-CO")],
    [
      "Estado del mes",
      data.closed
        ? `Cerrado${data.closed.byName ? ` por ${data.closed.byName}` : ""}`
        : "Abierto: los datos pueden cambiar",
    ],
    [],
    ["Recaudo (pagos verificados)", t.recaudo],
    ["Cuotas causadas", t.causado],
    ["Gastos del mes", t.gastos],
    ["Pagos de gastos", t.pagado],
    ["Total débitos", t.debitos],
    ["Total créditos", t.creditos],
    [],
    ["Avisos"],
    ...(data.warnings.length
      ? data.warnings.map((warning) => [warning])
      : [["Sin avisos"]]),
  ]);
  summary["!cols"] = [{ wch: 32 }, { wch: 60 }];
  utils.book_append_sheet(book, summary, "Resumen");

  for (const sheet of SHEETS) {
    utils.book_append_sheet(book, sheetOf(data.sheets[sheet.key]), sheet.name);
  }

  const name = data.conjunto.name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w]+/g, "-")
    .toLowerCase();
  writeFileXLSX(book, `contabilidad-${name || "conjunto"}-${data.period}.xlsx`);
}

/**
 * Exporte del mes para el programa contable: recaudo con recibos, cuotas
 * causadas, gastos con su factura y retenciones, pagos de gastos y los
 * movimientos en débito y crédito con la cuenta de cada línea.
 */
export default function ExportTab() {
  const periods = useMemo(() => recentPeriods(), []);
  const [period, setPeriod] = useState(periods[1].value);
  const conjuntoId = useConjuntoStore((state) => state.conjuntoId) ?? "";

  const { data, isLoading, error } = useQuery({
    queryKey: ["accounting-export", conjuntoId, period],
    queryFn: () => AccountingService.export(period),
    enabled: !!conjuntoId,
  });

  return (
    <div className="flex flex-col gap-4 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <label className="flex w-full flex-col gap-1 sm:w-72">
          <span className={ui.label}>Mes</span>
          <select
            className={ui.input}
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            {periods.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          disabled={!data}
          onClick={() => data && download(data)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          <FaFileExcel /> Descargar Excel
        </button>
      </div>

      {isLoading && <LoadingCards count={2} />}

      {error && (
        <Callout tone="danger" title="No se pudo armar el exporte">
          {(error as Error).message}
        </Callout>
      )}

      {data && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {data.closed ? (
              <Pill tone="success">
                Mes cerrado{data.closed.byName ? ` por ${data.closed.byName}` : ""}
              </Pill>
            ) : (
              <Pill tone="warning">Mes abierto: los datos pueden cambiar</Pill>
            )}
            <span className={`text-xs ${ui.muted}`}>
              {data.sheets.movimientos.length} movimiento(s) ·{" "}
              {data.totals.debitos === data.totals.creditos
                ? "débitos y créditos cuadran"
                : "débitos y créditos no cuadran: revisa las cuentas"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="Recaudo"
              value={money(data.totals.recaudo)}
              hint={`${data.sheets.recaudo.length} pago(s) verificados`}
              tone="success"
            />
            <Stat
              label="Cuotas causadas"
              value={money(data.totals.causado)}
              hint={`${data.sheets.causacion.length} cobro(s)`}
            />
            <Stat
              label="Gastos del mes"
              value={money(data.totals.gastos)}
              hint={`${data.sheets.gastos.length} gasto(s)`}
              tone="warning"
            />
            <Stat
              label="Pagos de gastos"
              value={money(data.totals.pagado)}
              hint={`${data.sheets.pagosGastos.length} pago(s)`}
            />
          </div>

          {data.warnings.length > 0 && (
            <Callout tone="warning" title="Revisa antes de llevarlo a tu programa">
              <ul className="ml-4 list-disc space-y-1">
                {data.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </Callout>
          )}

          <p className={`text-xs ${ui.muted}`}>
            El Excel trae una hoja de resumen y otra por cada bloque. La hoja
            «Movimientos» tiene comprobante, fecha, cuenta, tercero, débito y
            crédito: es la que se importa en el programa contable. Las cuentas
            salen del plan de cuentas; las que falten quedan vacías.
          </p>
        </>
      )}
    </div>
  );
}
