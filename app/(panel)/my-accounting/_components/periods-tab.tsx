"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Modal } from "complexes-next-components";
import { useConjuntoStore } from "@/app/(sets)/ensemble/components/use-store";
import { useAlertStore } from "@/app/components/store/useAlertStore";
import {
  Callout,
  LoadingCards,
  Pill,
  modal,
  ui,
} from "@/app/(panel)/my-b2b/_components/b2b-ui";
import {
  AccountingPeriodRow,
  AccountingService,
} from "../services/accountingService";

const when = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("es-CO", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "";

/** Confirmar el cierre, con lo que todavía falta en el mes. */
function CloseModal({
  row,
  onClose,
}: {
  row: AccountingPeriodRow;
  onClose: () => void;
}) {
  const conjuntoId = useConjuntoStore((state) => state.conjuntoId) ?? "";
  const queryClient = useQueryClient();
  const showAlert = useAlertStore((state) => state.showAlert);
  const [error, setError] = useState<string | null>(null);

  const preview = useQuery({
    queryKey: ["accounting-export", conjuntoId, row.period],
    queryFn: () => AccountingService.export(row.period),
  });

  const close = useMutation({
    mutationFn: () => AccountingService.close(row.period),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accounting-periods", conjuntoId] });
      queryClient.invalidateQueries({ queryKey: ["accounting-export", conjuntoId] });
      showAlert(`Se cerró ${row.label}.`, "success");
      onClose();
    },
    onError: (err: Error) => setError(err.message),
  });

  return (
    <Modal
      isOpen
      onClose={onClose}
      closeOnOverlayClick={false}
      title={`Cerrar ${row.label}`}
      className="w-11/12 max-w-lg max-h-[88vh] overflow-y-auto"
    >
      <div className="flex flex-col gap-3 py-2">
        <p className={modal.text}>
          Al cerrarlo nadie podrá registrar ni cambiar cuotas, pagos ni gastos
          de este mes. Si después hay que corregir algo, se reabre con un
          motivo y queda registrado.
        </p>

        {preview.isLoading && (
          <p className={modal.muted}>Revisando qué falta en el mes…</p>
        )}

        {preview.data && preview.data.warnings.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-semibold">Antes de cerrar, revisa:</p>
            <ul className="ml-4 mt-1 list-disc space-y-1">
              {preview.data.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        )}

        {preview.data && preview.data.warnings.length === 0 && (
          <p className="text-sm text-emerald-700">
            No hay pendientes en el mes.
          </p>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={close.isPending}
            onClick={() => close.mutate()}
            className="rounded-md bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
          >
            {close.isPending ? "Cerrando…" : "Cerrar el mes"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function ReopenModal({
  row,
  onClose,
}: {
  row: AccountingPeriodRow;
  onClose: () => void;
}) {
  const conjuntoId = useConjuntoStore((state) => state.conjuntoId) ?? "";
  const queryClient = useQueryClient();
  const showAlert = useAlertStore((state) => state.showAlert);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const reopen = useMutation({
    mutationFn: () => AccountingService.reopen(row.period, reason.trim()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accounting-periods", conjuntoId] });
      queryClient.invalidateQueries({ queryKey: ["accounting-export", conjuntoId] });
      showAlert(`Se reabrió ${row.label}.`, "success");
      onClose();
    },
    onError: (err: Error) => setError(err.message),
  });

  return (
    <Modal
      isOpen
      onClose={onClose}
      closeOnOverlayClick={false}
      title={`Reabrir ${row.label}`}
      className="w-11/12 max-w-lg max-h-[88vh] overflow-y-auto"
    >
      <div className="flex flex-col gap-3 py-2">
        <p className={modal.text}>
          Mientras esté abierto se pueden corregir cuotas, pagos y gastos de
          este mes. Ciérralo de nuevo cuando terminen las correcciones. La
          administración y el contador reciben un aviso con el motivo.
        </p>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Motivo
          <textarea
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => {
              setError(null);
              setReason(e.target.value);
            }}
            placeholder="Ej.: corregir la factura del mantenimiento del ascensor"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
          />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={reopen.isPending || reason.trim().length < 10}
            onClick={() => reopen.mutate()}
            className="rounded-md bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
          >
            {reopen.isPending ? "Reabriendo…" : "Reabrir"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/**
 * Cierre de los meses que ya terminaron. Cerrado, no se registra ni se
 * cambia nada de ese mes; reabrir pide motivo y deja el historial.
 */
export default function PeriodsTab() {
  const conjuntoId = useConjuntoStore((state) => state.conjuntoId) ?? "";
  const [closing, setClosing] = useState<AccountingPeriodRow | null>(null);
  const [reopening, setReopening] = useState<AccountingPeriodRow | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const { data = [], isLoading, error } = useQuery({
    queryKey: ["accounting-periods", conjuntoId],
    queryFn: () => AccountingService.periods(),
    enabled: !!conjuntoId,
  });

  return (
    <div className="flex flex-col gap-3 py-4">
      <Callout tone="info" title="¿Qué hace cerrar un mes?">
        Nadie puede registrar ni cambiar cuotas, pagos ni gastos de ese mes:
        lo que ya pasó a los libros no cambia a espaldas del contador. Si el
        conjunto tiene contador, solo él lo reabre, con motivo.
      </Callout>

      {isLoading && <LoadingCards count={3} />}
      {error && (
        <Callout tone="danger">{(error as Error).message}</Callout>
      )}

      <div className="flex flex-col gap-2">
        {data.map((row) => (
          <div key={row.period} className={`${ui.card} p-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className={`font-semibold capitalize ${ui.strong}`}>{row.label}</p>
                <p className={`text-xs ${ui.muted}`}>
                  {row.status === "closed"
                    ? `Cerrado ${when(row.closedAt)}${row.closedByName ? ` por ${row.closedByName}` : ""}`
                    : row.lastEvent?.action === "reopened"
                      ? `Reabierto ${when(row.lastEvent.at)}${row.lastEvent.byName ? ` por ${row.lastEvent.byName}` : ""}: "${row.lastEvent.reason ?? ""}"`
                      : "Abierto"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {row.status === "closed" ? (
                  <Pill tone="success">Cerrado</Pill>
                ) : (
                  <Pill tone="neutral">Abierto</Pill>
                )}
                {row.history.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setExpanded(expanded === row.period ? null : row.period)
                    }
                    className={`text-xs ${ui.link}`}
                  >
                    Historial
                  </button>
                )}
                {row.status === "closed" ? (
                  <button
                    type="button"
                    onClick={() => setReopening(row)}
                    className="rounded-md border border-amber-400 px-3 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-500/10"
                  >
                    Reabrir
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setClosing(row)}
                    className="rounded-md bg-cyan-600 px-3 py-1 text-xs font-semibold text-white hover:bg-cyan-700"
                  >
                    Cerrar
                  </button>
                )}
              </div>
            </div>

            {expanded === row.period && (
              <ul className={`mt-2 space-y-1 border-t pt-2 text-xs ${ui.divider} ${ui.text}`}>
                {[...row.history].reverse().map((event) => (
                  <li key={`${event.action}-${event.at}`}>
                    {event.action === "closed" ? "Cerrado" : "Reabierto"}{" "}
                    {when(event.at)}
                    {event.byName ? ` por ${event.byName}` : ""}
                    {event.reason ? `: "${event.reason}"` : ""}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      {closing && (
        <CloseModal key={closing.period} row={closing} onClose={() => setClosing(null)} />
      )}
      {reopening && (
        <ReopenModal
          key={reopening.period}
          row={reopening}
          onClose={() => setReopening(null)}
        />
      )}
    </div>
  );
}
