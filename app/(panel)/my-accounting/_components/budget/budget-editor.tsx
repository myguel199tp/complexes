"use client";

import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Modal } from "complexes-next-components";
import { useConjuntoStore } from "@/app/(sets)/ensemble/components/use-store";
import { useAlertStore } from "@/app/components/store/useAlertStore";
import {
  Callout,
  Pill,
  SectionTitle,
  modal,
  ui,
} from "@/app/(panel)/my-b2b/_components/b2b-ui";
import {
  BudgetLine,
  BudgetLineKind,
  BudgetResponse,
  BudgetService,
} from "../../services/accountingService";

const MONTHS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

const money = (value: number) =>
  value.toLocaleString("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  });

const zero = () => Array.from({ length: 12 }, () => 0);
const total = (months: number[]) => months.reduce((acc, value) => acc + value, 0);
const keyOf = (kind: BudgetLineKind, key: string) => `${kind}:${key}`;
const digits = (value: string) => Number(value.replace(/[^\d]/g, "") || 0);

/** Reparte un valor anual en doce meses; diciembre se queda con los pesos que sobran. */
const spread = (annual: number) => {
  const base = Math.floor(annual / 12);
  return Array.from({ length: 12 }, (_, i) => (i === 11 ? annual - base * 11 : base));
};

interface Row {
  kind: BudgetLineKind;
  key: string;
  label: string;
}

function LineRow({
  row,
  months,
  disabled,
  onChange,
}: {
  row: Row;
  months: number[];
  disabled: boolean;
  onChange: (months: number[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const annual = total(months);
  const even = months.every((value, i) => i === 11 || value === months[0]);

  return (
    <div className="py-2">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_180px_auto] sm:items-center">
        <p className={`text-sm font-medium ${ui.strong}`}>{row.label}</p>
        <input
          className={ui.input}
          inputMode="numeric"
          disabled={disabled}
          aria-label={`${row.label}: valor del año`}
          placeholder="Valor del año"
          value={annual ? String(annual) : ""}
          onChange={(e) => onChange(spread(digits(e.target.value)))}
        />
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className={`text-left text-xs sm:text-right ${ui.link}`}
        >
          {open ? "Ocultar meses" : even ? "Por mes" : "Por mes (desigual)"}
        </button>
      </div>
      {annual > 0 && (
        <p className={`mt-0.5 text-xs ${ui.faint}`}>
          {money(annual)} al año{even ? ` · ${money(months[0])} al mes` : ""}
        </p>
      )}
      {open && (
        <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {MONTHS.map((month, index) => (
            <label key={month} className="flex flex-col gap-0.5">
              <span className={`text-[11px] ${ui.muted}`}>{month}</span>
              <input
                className={ui.input}
                inputMode="numeric"
                disabled={disabled}
                value={months[index] ? String(months[index]) : ""}
                onChange={(e) => {
                  const next = [...months];
                  next[index] = digits(e.target.value);
                  onChange(next);
                }}
              />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

/** Armar o modificar el presupuesto del año, y registrar su aprobación. */
export default function BudgetEditor({
  year,
  data,
}: {
  year: number;
  data: BudgetResponse;
}) {
  const conjuntoId = useConjuntoStore((state) => state.conjuntoId) ?? "";
  const queryClient = useQueryClient();
  const showAlert = useAlertStore((state) => state.showAlert);
  const budget = data.budget;
  const approved = budget?.status === "approved";

  const [values, setValues] = useState<Record<string, number[]>>({});
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<"approve" | "reopen" | "suggest" | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [approvedAt, setApprovedAt] = useState(
    new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }),
  );
  const [note, setNote] = useState("");
  const [source, setSource] = useState<"budget" | "execution">("budget");
  const [increase, setIncrease] = useState("0");

  const fill = (lines: BudgetLine[]) => {
    const next: Record<string, number[]> = {};
    for (const line of lines) next[keyOf(line.kind, line.key)] = [...line.months];
    setValues(next);
  };

  useEffect(() => {
    fill(budget?.lines ?? []);
  }, [budget]);

  // Los rubros del catálogo, más los del presupuesto que ya no están en él
  // (una categoría que se borró).
  const rows = useMemo(() => {
    const base: Row[] = [
      ...data.options.income.map((item) => ({ kind: "income" as const, ...item })),
      ...data.options.expense.map((item) => ({ kind: "expense" as const, ...item })),
    ];
    const known = new Set(base.map((row) => keyOf(row.kind, row.key)));
    const orphans = (budget?.lines ?? [])
      .filter((line) => line.kind !== "contingency" && !known.has(keyOf(line.kind, line.key)))
      .map((line) => ({ kind: line.kind, key: line.key, label: `${line.label} (ya no existe)` }));
    return [...base, ...orphans];
  }, [data.options, budget]);

  const monthsOf = (kind: BudgetLineKind, key: string) =>
    values[keyOf(kind, key)] ?? zero();
  const setMonths = (kind: BudgetLineKind, key: string, months: number[]) =>
    setValues((prev) => ({ ...prev, [keyOf(kind, key)]: months }));

  const sumKind = (kind: BudgetLineKind) =>
    rows
      .filter((row) => row.kind === kind)
      .reduce((acc, row) => acc + total(monthsOf(row.kind, row.key)), 0);

  const incomeTotal = sumKind("income");
  const expenseTotal = sumKind("expense");
  const contingency = data.options.contingency;
  const contingencyTotal = total(monthsOf("contingency", contingency.key));
  const contingencyMinMonthly = Math.ceil((expenseTotal * 0.01) / 12 / 1000) * 1000;
  const result = incomeTotal - expenseTotal - contingencyTotal;

  const refresh = (record?: unknown) => {
    if (record) {
      queryClient.setQueryData(["budget", conjuntoId, year], {
        ...data,
        budget: record,
      });
    }
    queryClient.invalidateQueries({ queryKey: ["budget", conjuntoId, year] });
    queryClient.invalidateQueries({ queryKey: ["budget-execution", conjuntoId, year] });
  };

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setDialogError(null);
    try {
      const record = await action();
      refresh(record);
      showAlert(success, "success");
      setDialog(null);
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : "No se pudo guardar";
      setDialogError(message);
      if (!dialog) showAlert(message, "error");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const payload = () =>
    Object.entries(values)
      .filter(([, months]) => total(months) > 0)
      .map(([id, months]) => {
        const [kind, ...rest] = id.split(":");
        return { kind: kind as BudgetLineKind, key: rest.join(":"), months };
      });

  const save = () =>
    run(() => BudgetService.save(year, payload()), "Presupuesto guardado.");

  // Se aprueba lo que está en pantalla: primero se guarda.
  const approve = () =>
    run(async () => {
      await BudgetService.save(year, payload());
      return BudgetService.approve(year, approvedAt, note.trim() || null);
    }, "Aprobación registrada.");

  const suggest = async () => {
    setBusy(true);
    setDialogError(null);
    try {
      const { lines } = await BudgetService.suggest(year, source, Number(increase) || 0);
      fill(lines);
      setDialog(null);
      showAlert("Propuesta cargada. Revísala y guarda.", "info");
    } catch (err) {
      setDialogError(err instanceof Error ? err.message : "No se pudo armar la propuesta");
    } finally {
      setBusy(false);
    }
  };

  const section = (kind: BudgetLineKind, title: string, description: string) => (
    <section className={`${ui.card} p-4`}>
      <SectionTitle
        title={title}
        description={description}
        right={<span className={`text-sm font-semibold ${ui.strong}`}>{money(sumKind(kind))}</span>}
      />
      <div className="mt-2 flex flex-col divide-y divide-slate-200 dark:divide-white/10">
        {rows
          .filter((row) => row.kind === kind)
          .map((row) => (
            <LineRow
              key={keyOf(row.kind, row.key)}
              row={row}
              months={monthsOf(row.kind, row.key)}
              disabled={approved}
              onChange={(months) => setMonths(row.kind, row.key, months)}
            />
          ))}
      </div>
    </section>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {approved ? (
            <Pill tone="success">
              Aprobado en asamblea{budget?.approvedAt ? ` el ${budget.approvedAt}` : ""}
            </Pill>
          ) : budget ? (
            <Pill tone="warning">Borrador</Pill>
          ) : (
            <Pill tone="neutral">Sin presupuesto</Pill>
          )}
          {budget?.approvalNote && (
            <span className={`text-xs ${ui.muted}`}>{budget.approvalNote}</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {approved ? (
            <button
              type="button"
              onClick={() => {
                setDialogError(null);
                setNote("");
                setDialog("reopen");
              }}
              className="rounded-lg border border-amber-400 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-500/10"
            >
              Modificar (reabrir)
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setDialogError(null);
                  setDialog("suggest");
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${ui.divider} ${ui.text}`}
              >
                Partir del año anterior
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={save}
                className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
              >
                {busy ? "Guardando…" : "Guardar"}
              </button>
              {(budget || Object.keys(values).length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setDialogError(null);
                    setNote("");
                    setDialog("approve");
                  }}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Registrar aprobación
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {approved && (
        <Callout tone="info">
          Lo aprobó la asamblea, así que no se edita. Si una asamblea lo
          modificó, ábrelo con el motivo: queda en el historial.
        </Callout>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        {[
          ["Ingresos", incomeTotal],
          ["Gastos", expenseTotal],
          ["Fondo de imprevistos", contingencyTotal],
          ["Resultado", result],
        ].map(([label, value]) => (
          <div key={label as string} className={`${ui.card} p-3`}>
            <p className={`text-xs ${ui.muted}`}>{label}</p>
            <p
              className={`text-lg font-bold tabular-nums ${
                label === "Resultado" && (value as number) < 0
                  ? "text-red-700 dark:text-red-300"
                  : ui.strong
              }`}
            >
              {money(value as number)}
            </p>
          </div>
        ))}
      </div>

      {section("income", "Ingresos", "Lo que se espera cobrar a las unidades en el año, por tipo de cobro.")}
      {section("expense", "Gastos", "Lo que se espera gastar en el año, por categoría.")}

      <section className={`${ui.card} p-4`}>
        <SectionTitle
          title="Fondo de imprevistos"
          description="La Ley 675 (art. 35) pide apartar no menos del 1 % del presupuesto de gastos."
        />
        <LineRow
          row={{ kind: "contingency", key: contingency.key, label: contingency.label }}
          months={monthsOf("contingency", contingency.key)}
          disabled={approved}
          onChange={(months) => setMonths("contingency", contingency.key, months)}
        />
        {expenseTotal > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={contingencyTotal >= expenseTotal * 0.01 ? ui.muted : "text-amber-700 dark:text-amber-300"}>
              Mínimo de ley: {money(contingencyMinMonthly * 12)} al año (
              {expenseTotal > 0 ? ((contingencyTotal / expenseTotal) * 100).toFixed(1) : "0"} % hoy).
            </span>
            {!approved && contingencyTotal < expenseTotal * 0.01 && (
              <button
                type="button"
                onClick={() =>
                  setMonths(
                    "contingency",
                    contingency.key,
                    Array.from({ length: 12 }, () => contingencyMinMonthly),
                  )
                }
                className={ui.link}
              >
                Usar el mínimo
              </button>
            )}
          </div>
        )}
      </section>

      {budget && budget.history.length > 0 && (
        <section className={`${ui.card} p-4`}>
          <SectionTitle title="Historial" />
          <ul className={`mt-2 space-y-1 text-xs ${ui.text}`}>
            {[...budget.history].reverse().map((event) => (
              <li key={`${event.action}-${event.at}`}>
                {event.action === "approved" ? "Aprobado" : "Reabierto"}{" "}
                {new Date(event.at).toLocaleString("es-CO")}
                {event.byName ? ` por ${event.byName}` : ""}
                {event.note ? `: "${event.note}"` : ""}
              </li>
            ))}
          </ul>
        </section>
      )}

      {dialog === "approve" && (
        <Modal isOpen onClose={() => setDialog(null)} closeOnOverlayClick={false} title="Registrar aprobación" className="w-11/12 max-w-lg">
          <div className="flex flex-col gap-3 py-2">
            <p className={modal.text}>
              Registra que la asamblea aprobó este presupuesto, tal como está
              en pantalla. Desde ahí no se edita sin reabrirlo.
            </p>
            <label>
              <span className={modal.label}>Fecha de la asamblea</span>
              <input type="date" className={modal.input} value={approvedAt} onChange={(e) => setApprovedAt(e.target.value)} />
            </label>
            <label>
              <span className={modal.label}>Acta o nota (opcional)</span>
              <input className={modal.input} maxLength={300} placeholder="Ej.: acta 12 de la asamblea ordinaria" value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            {dialogError && <p className="text-sm text-red-600">{dialogError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDialog(null)} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
              <button
                type="button"
                disabled={busy || !approvedAt}
                onClick={approve}
                className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                Registrar
              </button>
            </div>
          </div>
        </Modal>
      )}

      {dialog === "reopen" && (
        <Modal isOpen onClose={() => setDialog(null)} closeOnOverlayClick={false} title="Modificar el presupuesto aprobado" className="w-11/12 max-w-lg">
          <div className="flex flex-col gap-3 py-2">
            <p className={modal.text}>
              Vuelve a borrador para cambiarlo. Escribe por qué (por ejemplo,
              qué asamblea lo modificó); queda en el historial.
            </p>
            <textarea rows={3} maxLength={300} className={modal.input} value={note} onChange={(e) => setNote(e.target.value)} />
            {dialogError && <p className="text-sm text-red-600">{dialogError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDialog(null)} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
              <button
                type="button"
                disabled={busy || note.trim().length < 10}
                onClick={() => run(() => BudgetService.reopen(year, note.trim()), "Presupuesto abierto para modificar.")}
                className="rounded-md bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                Reabrir
              </button>
            </div>
          </div>
        </Modal>
      )}

      {dialog === "suggest" && (
        <Modal isOpen onClose={() => setDialog(null)} closeOnOverlayClick={false} title={`Partir de ${year - 1}`} className="w-11/12 max-w-lg">
          <div className="flex flex-col gap-3 py-2">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="radio" checked={source === "budget"} onChange={() => setSource("budget")} />
              El presupuesto de {year - 1}
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="radio" checked={source === "execution"} onChange={() => setSource("execution")} />
              Lo que realmente se causó en {year - 1}
            </label>
            <label>
              <span className={modal.label}>Incremento (%)</span>
              <input className={modal.input} inputMode="decimal" value={increase} onChange={(e) => setIncrease(e.target.value.replace(/[^\d.-]/g, ""))} />
            </label>
            <p className={modal.muted}>
              Reemplaza lo que hay en pantalla; no se guarda hasta que oprimas
              «Guardar». Los valores se redondean a mil pesos.
            </p>
            {dialogError && <p className="text-sm text-red-600">{dialogError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDialog(null)} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
              <button type="button" disabled={busy} onClick={suggest} className="rounded-md bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700 disabled:opacity-50">
                Cargar propuesta
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
