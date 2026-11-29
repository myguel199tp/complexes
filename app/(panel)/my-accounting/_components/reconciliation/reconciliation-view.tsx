"use client";

import { useState } from "react";
import { utils, writeFileXLSX } from "xlsx";
import { FaFileExcel } from "react-icons/fa";
import { useAlertStore } from "@/app/components/store/useAlertStore";
import {
  Callout,
  Pill,
  SectionTitle,
  Stat,
  ui,
} from "@/app/(panel)/my-b2b/_components/b2b-ui";
import {
  ReconciliationCandidate,
  ReconciliationLine,
  ReconciliationService,
  ReconciliationView as View,
} from "../../services/accountingService";
import { ExcludeModal, ExplainModal, MatchModal } from "./line-modals";

const money = (value: number) =>
  value.toLocaleString("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  });

type Filter = "all" | "pending" | "matched" | "explained";

const statusOf = (line: ReconciliationLine) =>
  line.match ? "matched" : line.explained ? "explained" : "pending";

function download(view: View) {
  const book = utils.book_new();
  const s = view.summary;

  const summary = utils.aoa_to_sheet([
    ["Conciliación bancaria", view.label],
    ["Cuenta", view.bankAccountLabel ?? "Sin especificar"],
    ["Extracto", view.fileName ?? ""],
    ["Estado", view.status === "done" ? `Terminada${view.finishedByName ? ` por ${view.finishedByName}` : ""}` : "En borrador"],
    [],
    ["Entradas del banco", s.bankCredits],
    ["Salidas del banco", s.bankDebits],
    ["Entradas conciliadas", s.matchedCredits],
    ["Salidas conciliadas", s.matchedDebits],
    ["Explicadas (comisiones, 4 x 1000…)", s.explained],
    ["En el banco y no registradas (entradas)", s.pendingBankCredits],
    ["En el banco y no registradas (salidas)", s.pendingBankDebits],
    ["Registradas y no vistas en el banco (pagos de residentes)", s.pendingPlatformIncome],
    ["Registradas y no vistas en el banco (pagos de gastos)", s.pendingPlatformPayments],
    ...(s.balanceCheck
      ? [
          [],
          ["Saldo inicial", view.openingBalance],
          ["Saldo final esperado", s.balanceCheck.expectedClosing],
          ["Saldo final del extracto", s.balanceCheck.closing],
          ["Diferencia", s.balanceCheck.difference],
        ]
      : []),
  ]);
  summary["!cols"] = [{ wch: 56 }, { wch: 40 }];
  utils.book_append_sheet(book, summary, "Resumen");

  const lines = utils.json_to_sheet(
    view.lines.map((line) => ({
      Fecha: line.date,
      Descripción: line.description,
      Referencia: line.reference,
      Valor: line.amount,
      Estado:
        statusOf(line) === "matched"
          ? line.match?.auto
            ? "Conciliada (automática)"
            : `Conciliada${line.match?.byName ? ` por ${line.match.byName}` : ""}`
          : statusOf(line) === "explained"
            ? `Explicada: ${line.explained}`
            : "Pendiente",
      "Conciliada con": line.matched.map((item) => `${item.label} (${item.detail})`).join("; "),
      Nota: line.note ?? "",
    })),
  );
  utils.book_append_sheet(book, lines, "Extracto");

  const pending = [...view.pending.income, ...view.pending.payments].map((item) => ({
    Tipo: item.kind === "income" ? "Pago de residente" : "Pago de gasto",
    Fecha: item.date,
    Movimiento: item.label,
    Detalle: item.detail,
    Valor: item.amount,
  }));
  utils.book_append_sheet(
    book,
    utils.json_to_sheet(pending.length ? pending : [{ Nota: "Nada pendiente" }]),
    "No vistas en el banco",
  );

  writeFileXLSX(book, `conciliacion-${view.period}${view.bankAccountLabel ? `-${view.bankAccountLabel.replace(/[^\w]+/g, "-")}` : ""}.xlsx`);
}

/** La conciliación ya cargada: resumen, extracto y lo que falta en el banco. */
export default function ReconciliationViewPanel({
  view,
  onChange,
  onReplace,
  onDeleted,
}: {
  view: View;
  onChange: (view: View) => void;
  onReplace: () => void;
  onDeleted: () => void;
}) {
  const showAlert = useAlertStore((state) => state.showAlert);
  const [filter, setFilter] = useState<Filter>("pending");
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [matching, setMatching] = useState<ReconciliationLine | null>(null);
  const [explaining, setExplaining] = useState<ReconciliationLine | null>(null);
  const [excluding, setExcluding] = useState<ReconciliationCandidate | null>(null);

  const done = view.status === "done";
  const s = view.summary;

  const run = async <T,>(action: () => Promise<T>, success?: string) => {
    setBusy(true);
    setModalError(null);
    try {
      const result = await action();
      if (success) showAlert(success, "success");
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : "No se pudo guardar";
      setModalError(message);
      showAlert(message, "error");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const update = (next: View | null) => {
    if (next) onChange(next);
  };

  const lines = view.lines.filter(
    (line) => filter === "all" || statusOf(line) === filter,
  );

  const counts = {
    all: view.lines.length,
    pending: view.lines.filter((line) => statusOf(line) === "pending").length,
    matched: view.lines.filter((line) => statusOf(line) === "matched").length,
    explained: view.lines.filter((line) => statusOf(line) === "explained").length,
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {done ? (
            <Pill tone="success">
              Terminada{view.finishedByName ? ` por ${view.finishedByName}` : ""}
            </Pill>
          ) : (
            <Pill tone="warning">En borrador</Pill>
          )}
          <span className={`text-xs ${ui.muted}`}>
            {view.fileName ?? "Extracto"} · {view.lines.length} movimiento(s)
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {!done && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const result = await run(() => ReconciliationService.rematch(view.id));
                if (result) {
                  showAlert(
                    result.matched
                      ? `Se conciliaron ${result.matched} movimiento(s) más.`
                      : "No se encontraron cruces nuevos.",
                    "info",
                  );
                  onChange(result);
                }
              }}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${ui.divider} ${ui.text}`}
            >
              Volver a cruzar
            </button>
          )}
          <button
            type="button"
            onClick={() => download(view)}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <FaFileExcel /> Excel
          </button>
          {done ? (
            <button
              type="button"
              disabled={busy}
              onClick={async () =>
                update(await run(() => ReconciliationService.reopen(view.id), "Conciliación abierta de nuevo."))
              }
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${ui.divider} ${ui.text}`}
            >
              Abrir de nuevo
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onReplace}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${ui.divider} ${ui.text}`}
              >
                Reemplazar extracto
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (
                    !window.confirm(
                      counts.pending || s.pendingPlatformIncomeCount || s.pendingPlatformPaymentsCount
                        ? "Todavía hay partidas pendientes. ¿Terminar la conciliación así? Quedan como partidas conciliatorias."
                        : "¿Terminar la conciliación?",
                    )
                  )
                    return;
                  update(await run(() => ReconciliationService.finish(view.id), "Conciliación terminada."));
                }}
                className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-700"
              >
                Terminar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (!window.confirm("¿Borrar esta conciliación y su extracto?")) return;
                  const result = await run(() => ReconciliationService.remove(view.id), "Conciliación borrada.");
                  if (result) onDeleted();
                }}
                className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-500/10"
              >
                Borrar
              </button>
            </>
          )}
        </div>
      </div>

      {view.staleMatches > 0 && (
        <Callout tone="warning">
          {view.staleMatches} cruce(s) quedaron pendientes porque el pago o el
          gasto con que se conciliaron ya no existe (se rechazó o se borró).
        </Callout>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Entró al banco"
          value={money(s.bankCredits)}
          hint={`${money(s.matchedCredits)} conciliado`}
          tone="success"
        />
        <Stat
          label="Salió del banco"
          value={money(s.bankDebits)}
          hint={`${money(s.matchedDebits)} conciliado`}
        />
        <Stat
          label="En el banco, sin registrar"
          value={money(s.pendingBankCredits + s.pendingBankDebits)}
          hint={`${s.pendingBankCreditsCount} entrada(s), ${s.pendingBankDebitsCount} salida(s)`}
          tone={s.pendingBankCreditsCount + s.pendingBankDebitsCount ? "warning" : "neutral"}
        />
        <Stat
          label="Registrado, no visto en el banco"
          value={money(s.pendingPlatformIncome + s.pendingPlatformPayments)}
          hint={`${s.pendingPlatformIncomeCount} pago(s) de residentes, ${s.pendingPlatformPaymentsCount} de gastos`}
          tone={s.pendingPlatformIncomeCount + s.pendingPlatformPaymentsCount ? "warning" : "neutral"}
        />
      </div>

      {s.balanceCheck && (
        <Callout tone={s.balanceCheck.difference === 0 ? "success" : "danger"}>
          {s.balanceCheck.difference === 0
            ? `El extracto cuadra: saldo inicial más entradas menos salidas da ${money(s.balanceCheck.expectedClosing)}.`
            : `El extracto no cuadra: con sus movimientos el saldo final debería ser ${money(s.balanceCheck.expectedClosing)} y dice ${money(s.balanceCheck.closing)} (diferencia ${money(s.balanceCheck.difference)}). Puede faltar alguna fila al leerlo.`}
        </Callout>
      )}

      {/* ── Extracto ── */}
      <section className={`${ui.card} p-4`}>
        <SectionTitle
          title="Movimientos del banco"
          right={
            <div className="flex flex-wrap gap-1">
              {(
                [
                  ["pending", "Pendientes"],
                  ["matched", "Conciliados"],
                  ["explained", "Explicados"],
                  ["all", "Todos"],
                ] as [Filter, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    filter === key
                      ? "bg-cyan-600 text-white"
                      : "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200"
                  }`}
                >
                  {label} ({counts[key]})
                </button>
              ))}
            </div>
          }
        />

        {lines.length === 0 ? (
          <p className={`mt-3 text-sm ${ui.muted}`}>Nada en este filtro.</p>
        ) : (
          <div className="mt-3 flex flex-col divide-y divide-slate-200 dark:divide-white/10">
            {lines.map((line) => {
              const status = statusOf(line);
              return (
                <div
                  key={line.id}
                  className="grid grid-cols-1 gap-2 py-2 sm:grid-cols-[minmax(0,1fr)_130px_minmax(0,1.2fr)] sm:items-center"
                >
                  <div className="min-w-0">
                    <p className={`text-sm ${ui.strong}`}>{line.description || "Sin descripción"}</p>
                    <p className={`text-xs ${ui.muted}`}>
                      {line.date}
                      {line.reference ? ` · Ref. ${line.reference}` : ""}
                    </p>
                  </div>
                  <p
                    className={`text-sm font-semibold sm:text-right ${
                      line.amount > 0
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-red-700 dark:text-red-300"
                    }`}
                  >
                    {money(line.amount)}
                  </p>
                  <div className="min-w-0 text-xs">
                    {status === "matched" && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={ui.text}>
                          {line.matched.map((item) => item.label).join(", ") || "Conciliada"}
                          <span className={`block ${ui.faint}`}>
                            {line.matched.map((item) => item.detail).filter(Boolean).join(" · ")}
                            {line.match?.auto ? " · automático" : line.match?.byName ? ` · ${line.match.byName}` : ""}
                          </span>
                        </span>
                        {!done && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () =>
                              update(await run(() => ReconciliationService.resolveLine(view.id, line.id, {})))
                            }
                            className={ui.link}
                          >
                            Quitar
                          </button>
                        )}
                      </div>
                    )}
                    {status === "explained" && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Pill tone="info">{line.explained}</Pill>
                        {line.note && <span className={ui.muted}>{line.note}</span>}
                        {!done && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () =>
                              update(await run(() => ReconciliationService.resolveLine(view.id, line.id, {})))
                            }
                            className={ui.link}
                          >
                            Quitar
                          </button>
                        )}
                      </div>
                    )}
                    {status === "pending" && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Pill tone="warning">Sin registrar</Pill>
                        {!done && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setModalError(null);
                                setMatching(line);
                              }}
                              className={ui.link}
                            >
                              Conciliar
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setModalError(null);
                                setExplaining(line);
                              }}
                              className={ui.link}
                            >
                              Explicar
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Registrado y no visto en el banco ── */}
      <section className={`${ui.card} p-4`}>
        <SectionTitle
          title="Registrado en la plataforma y no visto en el banco"
          description="Pagos verificados y pagos de gastos del mes que ninguna línea del extracto cubre. Si son de otra cuenta del conjunto, márcalos."
        />
        {view.pending.income.length + view.pending.payments.length === 0 ? (
          <p className={`mt-3 text-sm ${ui.muted}`}>Todo lo registrado aparece en el banco.</p>
        ) : (
          <div className="mt-3 flex flex-col divide-y divide-slate-200 dark:divide-white/10">
            {[...view.pending.income, ...view.pending.payments].map((item) => (
              <div key={item.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className={`text-sm ${ui.strong}`}>
                    {item.kind === "income" ? "Pago de " : "Pago a "}
                    {item.label}
                  </p>
                  <p className={`text-xs ${ui.muted}`}>
                    {item.date} · {item.detail}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`text-sm font-semibold ${
                      item.kind === "income"
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-red-700 dark:text-red-300"
                    }`}
                  >
                    {money(item.kind === "income" ? item.amount : -item.amount)}
                  </span>
                  {!done && (
                    <button
                      type="button"
                      onClick={() => {
                        setModalError(null);
                        setExcluding(item);
                      }}
                      className={`text-xs ${ui.link}`}
                    >
                      Es de otra cuenta
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {view.exclusions.length > 0 && (
          <div className={`mt-4 border-t pt-3 ${ui.divider}`}>
            <p className={`text-xs font-semibold ${ui.muted}`}>Marcados como de otra cuenta</p>
            <ul className="mt-1 space-y-1">
              {view.exclusions.map((item) => (
                <li key={item.ids.join(",")} className={`flex flex-wrap items-center gap-2 text-xs ${ui.text}`}>
                  <span>
                    {item.candidate
                      ? `${item.candidate.label} · ${money(item.candidate.amount)}`
                      : "Movimiento fuera del mes"}
                    {item.note ? ` · ${item.note}` : ""}
                  </span>
                  {!done && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () =>
                        update(await run(() => ReconciliationService.include(view.id, item.kind, item.ids)))
                      }
                      className={ui.link}
                    >
                      Devolver
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {matching && (
        <MatchModal
          line={matching}
          available={view.available}
          busy={busy}
          error={modalError}
          onClose={() => setMatching(null)}
          onConfirm={async (ids) => {
            const next = await run(() =>
              ReconciliationService.resolveLine(view.id, matching.id, { ids }),
            );
            if (next) {
              onChange(next);
              setMatching(null);
            }
          }}
        />
      )}

      {explaining && (
        <ExplainModal
          line={explaining}
          busy={busy}
          error={modalError}
          onClose={() => setExplaining(null)}
          onConfirm={async (explained, note) => {
            const next = await run(() =>
              ReconciliationService.resolveLine(view.id, explaining.id, {
                explained,
                note: note.trim() || null,
              }),
            );
            if (next) {
              onChange(next);
              setExplaining(null);
            }
          }}
        />
      )}

      {excluding && (
        <ExcludeModal
          candidate={excluding}
          busy={busy}
          error={modalError}
          onClose={() => setExcluding(null)}
          onConfirm={async (note) => {
            const next = await run(() =>
              ReconciliationService.exclude(view.id, excluding.kind, excluding.ids, note.trim() || null),
            );
            if (next) {
              onChange(next);
              setExcluding(null);
            }
          }}
        />
      )}
    </div>
  );
}
