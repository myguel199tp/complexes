"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Modal } from "complexes-next-components";
import { FaFilePdf, FaPaperPlane } from "react-icons/fa";
import { useConjuntoStore } from "@/app/(sets)/ensemble/components/use-store";
import { useAlertStore } from "@/app/components/store/useAlertStore";
import {
  Callout,
  LoadingCards,
  Pill,
  Stat,
  fmtMoney,
  modal,
  ui,
} from "@/app/(panel)/my-b2b/_components/b2b-ui";
import {
  CertificateRow,
  CertificatesService,
} from "../services/accountingService";

const bogotaToday = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });

/** Hasta marzo se certifica el año pasado; después, el año en curso. */
export function defaultReportYear() {
  const [year, month] = bogotaToday().split("-").map(Number);
  return month <= 3 ? year - 1 : year;
}

export const recentYears = () => {
  const year = Number(bogotaToday().slice(0, 4));
  return [year, year - 1, year - 2, year - 3];
};

/** Confirmar el envío: a quién le llega y a quién no. */
function SendModal({
  year,
  rows,
  onClose,
}: {
  year: number;
  rows: CertificateRow[];
  onClose: () => void;
}) {
  const showAlert = useAlertStore((state) => state.showAlert);
  const [error, setError] = useState<string | null>(null);
  const withEmail = rows.filter((row) => row.email);
  const withoutEmail = rows.filter((row) => !row.email);

  const send = useMutation({
    mutationFn: () =>
      CertificatesService.send(
        year,
        withEmail.map((row) => row.supplierId),
      ),
    onSuccess: (result) => {
      showAlert(
        `Se enviaron ${result.sent.length} certificado(s). Llegan en unos minutos.`,
        "success",
      );
      onClose();
    },
    onError: (err: Error) => setError(err.message),
  });

  return (
    <Modal
      isOpen
      onClose={onClose}
      closeOnOverlayClick={false}
      title={
        rows.length === 1
          ? `Enviar el certificado a ${rows[0].name}`
          : `Enviar los certificados de ${year}`
      }
      className="w-11/12 max-w-lg max-h-[88vh] overflow-y-auto"
    >
      <div className="flex flex-col gap-3 py-2">
        <p className={modal.text}>
          A cada proveedor le llega su certificado en PDF, al correo que tiene
          guardado. Revísalos con el contador antes de enviarlos: salen con lo
          anotado en los datos contables de cada gasto.
        </p>

        <div className={modal.box}>
          <p className={`text-sm font-semibold ${modal.strong}`}>
            Le llega a {withEmail.length} proveedor(es)
          </p>
          <ul className={`mt-1 space-y-0.5 ${modal.text}`}>
            {withEmail.map((row) => (
              <li key={row.supplierId} className="break-words">
                {row.name} · {row.email}
              </li>
            ))}
          </ul>
        </div>

        {withoutEmail.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            Sin correo, no les llega: {withoutEmail.map((row) => row.name).join(", ")}.
            Descarga su PDF y entrégalo a mano, o agrega el correo en el proveedor.
          </div>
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
            disabled={send.isPending || !withEmail.length}
            onClick={() => send.mutate()}
            className="rounded-md bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
          >
            {send.isPending ? "Enviando…" : "Enviar"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/**
 * Certificados de retención del año, uno por proveedor: lo que el conjunto,
 * como agente retenedor, les retuvo en la fuente, de IVA y de ICA. Salen de
 * los datos contables de cada gasto.
 */
export default function CertificatesTab() {
  const [year, setYear] = useState(defaultReportYear);
  const [sending, setSending] = useState<CertificateRow[] | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const conjuntoId = useConjuntoStore((state) => state.conjuntoId) ?? "";
  const showAlert = useAlertStore((state) => state.showAlert);

  const { data, isLoading, error } = useQuery({
    queryKey: ["withholding-certificates", conjuntoId, year],
    queryFn: () => CertificatesService.list(year),
    enabled: !!conjuntoId,
  });

  const download = async (row?: CertificateRow) => {
    const key = row?.supplierId ?? "all";
    setDownloading(key);
    try {
      await CertificatesService.download(
        year,
        row ? { id: row.supplierId, name: row.name } : undefined,
      );
    } catch (err) {
      showAlert((err as Error).message, "error");
    } finally {
      setDownloading(null);
    }
  };

  const rows = data?.certificates ?? [];

  return (
    <div className="flex flex-col gap-4 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <label className="flex w-full flex-col gap-1 sm:w-40">
          <span className={ui.label}>Año gravable</span>
          <select
            className={ui.input}
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {recentYears().map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={!rows.length || downloading === "all"}
            onClick={() => download()}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
          >
            <FaFilePdf /> {downloading === "all" ? "Generando…" : "Descargar todos"}
          </button>
          <button
            type="button"
            disabled={!rows.some((row) => row.email)}
            onClick={() => setSending(rows)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
          >
            <FaPaperPlane /> Enviar a los proveedores
          </button>
        </div>
      </div>

      {isLoading && <LoadingCards count={2} />}

      {error && (
        <Callout tone="danger" title="No se pudieron armar los certificados">
          {(error as Error).message}
        </Callout>
      )}

      {data && data.warnings.length > 0 && (
        <Callout tone="warning" title="Antes de expedirlos, revisa">
          <ul className="ml-4 list-disc space-y-0.5">
            {data.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </Callout>
      )}

      {data && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Proveedores" value={data.totals.suppliers} />
          <Stat label="Retención en la fuente" value={fmtMoney(data.totals.withholdingTax)} />
          <Stat label="Retención de IVA" value={fmtMoney(data.totals.withholdingVat)} />
          <Stat label="Retención de ICA" value={fmtMoney(data.totals.withholdingIca)} />
        </div>
      )}

      {data && !rows.length && (
        <Callout tone="info" title={`No hay retenciones a proveedores en ${year}`}>
          Las retenciones se anotan en los datos contables de cada gasto
          (Gastos → Datos contables), con el proveedor. Desde ahí salen los
          certificados.
        </Callout>
      )}

      {rows.length > 0 && (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li key={row.supplierId} className={`${ui.card} p-4`}>
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <p className={`font-semibold ${ui.strong}`}>{row.name}</p>
                  <p className={`text-xs ${ui.muted}`}>
                    {row.documentType === "NIT" ? "NIT" : row.documentType} {row.document} ·{" "}
                    {row.concepts.join(", ") || "Solo IVA o ICA"}
                  </p>
                  <div className="mt-1">
                    {row.email ? (
                      <span className={`break-all text-xs ${ui.faint}`}>{row.email}</span>
                    ) : (
                      <Pill tone="warning">Sin correo</Pill>
                    )}
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
                  {(
                    [
                      ["Fuente", row.withholdingTax],
                      ["IVA", row.withholdingVat],
                      ["ICA", row.withholdingIca],
                      ["Total", row.total],
                    ] as const
                  ).map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className={`text-[11px] uppercase tracking-wide ${ui.faint}`}>{label}</dt>
                      <dd
                        className={`tabular-nums ${label === "Total" ? `font-semibold ${ui.strong}` : ui.text}`}
                      >
                        {fmtMoney(value)}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={downloading === row.supplierId}
                    onClick={() => download(row)}
                    className={`inline-flex items-center gap-1.5 text-sm ${ui.link} disabled:opacity-50`}
                  >
                    <FaFilePdf /> {downloading === row.supplierId ? "Generando…" : "PDF"}
                  </button>
                  {row.email && (
                    <button
                      type="button"
                      onClick={() => setSending([row])}
                      className={`inline-flex items-center gap-1.5 text-sm ${ui.link}`}
                    >
                      <FaPaperPlane /> Enviar
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {sending && (
        <SendModal year={year} rows={sending} onClose={() => setSending(null)} />
      )}
    </div>
  );
}
