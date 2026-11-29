"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useConjuntoStore } from "@/app/(sets)/ensemble/components/use-store";
import { useAlertStore } from "@/app/components/store/useAlertStore";
import {
  Callout,
  LoadingCards,
  Pill,
  ui,
} from "@/app/(panel)/my-b2b/_components/b2b-ui";
import {
  ReconciliationService,
  ReconciliationView,
} from "../../services/accountingService";
import { recentPeriods } from "../export-tab";
import UploadStatement, { StatementUpload } from "./upload-statement";
import ReconciliationViewPanel from "./reconciliation-view";

/**
 * Conciliación bancaria del mes: el extracto de cada cuenta contra lo que la
 * plataforma tiene registrado.
 */
export default function ReconciliationTab() {
  const periods = useMemo(() => recentPeriods(), []);
  const [period, setPeriod] = useState(periods[1].value);
  const [accountKey, setAccountKey] = useState<string | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const conjuntoId = useConjuntoStore((state) => state.conjuntoId) ?? "";
  const queryClient = useQueryClient();
  const showAlert = useAlertStore((state) => state.showAlert);

  const listKey = ["reconciliations", conjuntoId, period];
  const { data: list, isLoading, error } = useQuery({
    queryKey: listKey,
    queryFn: () => ReconciliationService.list(period),
    enabled: !!conjuntoId,
  });

  // La cuenta principal de entrada; sin cuentas, "sin especificar".
  useEffect(() => {
    if (list && accountKey === null) {
      setAccountKey(list.accounts[0]?.id ?? "");
    }
  }, [list, accountKey]);

  const current = list?.reconciliations.find(
    (rec) => (rec.bankAccountId ?? "") === (accountKey ?? ""),
  );

  const viewKey = ["reconciliation", conjuntoId, current?.id];
  const { data: view, isLoading: loadingView } = useQuery({
    queryKey: viewKey,
    queryFn: () => ReconciliationService.get(current!.id),
    enabled: !!current?.id,
  });

  const setView = (next: ReconciliationView) => {
    queryClient.setQueryData(["reconciliation", conjuntoId, next.id], next);
    queryClient.invalidateQueries({ queryKey: listKey });
    queryClient.invalidateQueries({ queryKey: ["accounting-export", conjuntoId] });
  };

  const upload = async (data: StatementUpload) => {
    setUploading(true);
    try {
      const next = await ReconciliationService.upload({
        period,
        bankAccountId: accountKey || null,
        ...data,
      });
      setView(next);
      setReplacing(false);
      const matched = next.lines.filter((line) => line.match).length;
      showAlert(
        `Extracto cargado: ${matched} de ${next.lines.length} movimiento(s) conciliados solos.`,
        "success",
      );
    } catch (err) {
      showAlert(err instanceof Error ? err.message : "No se pudo subir el extracto", "error");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 py-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:w-2/3">
        <label className="flex flex-col gap-1">
          <span className={ui.label}>Mes</span>
          <select
            className={ui.input}
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value);
              setReplacing(false);
            }}
          >
            {periods.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={ui.label}>Cuenta</span>
          <select
            className={ui.input}
            value={accountKey ?? ""}
            onChange={(e) => {
              setAccountKey(e.target.value);
              setReplacing(false);
            }}
          >
            {list?.accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.label}
              </option>
            ))}
            <option value="">Sin especificar</option>
          </select>
        </label>
      </div>

      {list && list.reconciliations.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {list.reconciliations.map((rec) => (
            <button
              key={rec.id}
              type="button"
              onClick={() => setAccountKey(rec.bankAccountId ?? "")}
              className="text-left"
            >
              <Pill tone={rec.status === "done" ? "success" : rec.pending ? "warning" : "info"}>
                {rec.bankAccountLabel ?? "Sin especificar"} ·{" "}
                {rec.status === "done"
                  ? "terminada"
                  : rec.pending
                    ? `${rec.pending} pendiente(s)`
                    : "en borrador"}
              </Pill>
            </button>
          ))}
        </div>
      )}

      {(isLoading || loadingView) && <LoadingCards count={2} />}
      {error && <Callout tone="danger">{(error as Error).message}</Callout>}

      {list && (!current || replacing) && (
        <>
          {list.accounts.length > 1 && !current && (
            <Callout tone="info">
              Los pagos no dicen a qué cuenta entraron: lo que se haya
              consignado en otra cuenta aparecerá como no visto en este
              extracto. Márcalo como «de otra cuenta» y sale de los pendientes.
            </Callout>
          )}
          <UploadStatement
            key={`${period}-${accountKey}`}
            period={period}
            submitting={uploading}
            onSubmit={upload}
            onCancel={replacing ? () => setReplacing(false) : undefined}
          />
        </>
      )}

      {current && view && !replacing && (
        <ReconciliationViewPanel
          view={view}
          onChange={setView}
          onReplace={() => setReplacing(true)}
          onDeleted={() => {
            queryClient.removeQueries({ queryKey: viewKey });
            queryClient.invalidateQueries({ queryKey: listKey });
          }}
        />
      )}
    </div>
  );
}
