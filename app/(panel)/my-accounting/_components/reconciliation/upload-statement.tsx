"use client";

import { useMemo, useState } from "react";
import { FaFileUpload } from "react-icons/fa";
import { Callout, ui } from "@/app/(panel)/my-b2b/_components/b2b-ui";
import {
  ColumnMapping,
  ParsedSheet,
  guessMapping,
  normalizeRows,
  parseAmount,
  readStatement,
} from "./statement-parser";

const money = (value: number) =>
  value.toLocaleString("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  });

export interface StatementUpload {
  fileName: string;
  openingBalance: number | null;
  closingBalance: number | null;
  lines: { date: string; description: string; reference: string; amount: number }[];
}

/**
 * Subir el extracto: se lee el archivo, se adivinan las columnas y se ve cómo
 * quedan los primeros movimientos antes de mandarlos a conciliar.
 */
export default function UploadStatement({
  period,
  submitting,
  onSubmit,
  onCancel,
}: {
  period: string;
  submitting: boolean;
  onSubmit: (data: StatementUpload) => void;
  onCancel?: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [sheet, setSheet] = useState<ParsedSheet | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [opening, setOpening] = useState("");
  const [closing, setClosing] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = async (picked: File) => {
    setError(null);
    try {
      const parsed = await readStatement(picked);
      setFile(picked);
      setSheet(parsed);
      setMapping(guessMapping(parsed.headers));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo leer el archivo");
      setSheet(null);
    }
  };

  const result = useMemo(
    () => (sheet && mapping ? normalizeRows(sheet, mapping) : null),
    [sheet, mapping],
  );

  const outOfMonth = result
    ? result.lines.filter((line) => line.date.slice(0, 7) !== period).length
    : 0;

  const credits = result
    ? result.lines.filter((line) => line.amount > 0).reduce((a, l) => a + l.amount, 0)
    : 0;
  const debits = result
    ? result.lines.filter((line) => line.amount < 0).reduce((a, l) => a - l.amount, 0)
    : 0;

  const columnSelect = (
    label: string,
    key: "date" | "description" | "reference" | "amount" | "debit" | "credit",
    optional = false,
  ) => (
    <label className="flex flex-col gap-1">
      <span className={ui.label}>{label}</span>
      <select
        className={ui.input}
        value={mapping?.[key] ?? -1}
        onChange={(e) =>
          setMapping((prev) => (prev ? { ...prev, [key]: Number(e.target.value) } : prev))
        }
      >
        <option value={-1}>{optional ? "Ninguna" : "Elige la columna"}</option>
        {sheet?.headers.map((header, index) => (
          <option key={`${header}-${index}`} value={index}>
            {header}
          </option>
        ))}
      </select>
    </label>
  );

  const submit = () => {
    if (!file || !result?.lines.length) return;
    const toNumber = (value: string) => {
      const parsed = parseAmount(value);
      return value.trim() === "" || parsed === null ? null : parsed;
    };
    onSubmit({
      fileName: file.name,
      openingBalance: toNumber(opening),
      closingBalance: toNumber(closing),
      lines: result.lines,
    });
  };

  return (
    <div className={`${ui.card} flex flex-col gap-4 p-4`}>
      <div>
        <p className={`font-semibold ${ui.strong}`}>Extracto del banco</p>
        <p className={`text-sm ${ui.muted}`}>
          Descarga el extracto del mes desde la sucursal virtual (Excel o CSV) y
          súbelo aquí. Se cruza con los pagos verificados de los residentes y
          con los pagos de gastos.
        </p>
      </div>

      <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700">
        <FaFileUpload />
        {file ? "Cambiar archivo" : "Elegir archivo"}
        <input
          type="file"
          accept=".xlsx,.xls,.csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            if (picked) load(picked);
            e.target.value = "";
          }}
        />
      </label>

      {error && <Callout tone="danger">{error}</Callout>}

      {sheet && mapping && (
        <>
          <p className={`text-xs ${ui.muted}`}>
            {file?.name} · títulos en la fila {sheet.headerIndex + 1}. Revisa que
            cada dato salga de la columna correcta.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {columnSelect("Fecha", "date")}
            {columnSelect("Descripción", "description", true)}
            {columnSelect("Referencia", "reference", true)}
          </div>

          <div className="flex flex-wrap gap-4 text-sm">
            <label className={`flex items-center gap-2 ${ui.text}`}>
              <input
                type="radio"
                checked={mapping.mode === "single"}
                onChange={() => setMapping({ ...mapping, mode: "single" })}
              />
              Un valor con signo (+ entra, − sale)
            </label>
            <label className={`flex items-center gap-2 ${ui.text}`}>
              <input
                type="radio"
                checked={mapping.mode === "split"}
                onChange={() => setMapping({ ...mapping, mode: "split" })}
              />
              Débito y crédito en columnas separadas
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {mapping.mode === "single" ? (
              columnSelect("Valor", "amount")
            ) : (
              <>
                {columnSelect("Débito (sale)", "debit")}
                {columnSelect("Crédito (entra)", "credit")}
              </>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className={ui.label}>Saldo inicial del extracto (opcional)</span>
              <input
                className={ui.input}
                inputMode="decimal"
                value={opening}
                onChange={(e) => setOpening(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className={ui.label}>Saldo final del extracto (opcional)</span>
              <input
                className={ui.input}
                inputMode="decimal"
                value={closing}
                onChange={(e) => setClosing(e.target.value)}
              />
            </label>
          </div>

          {result && (
            <>
              <p className={`text-sm ${ui.text}`}>
                {result.lines.length} movimiento(s): entran {money(credits)}, salen{" "}
                {money(debits)}.
                {result.skipped > 0 &&
                  ` Se saltaron ${result.skipped} fila(s) sin fecha o sin valor (saldos, subtotales).`}
              </p>

              {outOfMonth > 0 && (
                <Callout tone="warning">
                  {outOfMonth} movimiento(s) no son del mes elegido. Revisa que el
                  extracto y el mes coincidan.
                </Callout>
              )}

              {result.lines.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                  <table className="w-full min-w-[520px] text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 dark:bg-white/[0.03] dark:text-slate-400">
                      <tr>
                        <th className="px-3 py-2">Fecha</th>
                        <th className="px-3 py-2">Descripción</th>
                        <th className="px-3 py-2">Referencia</th>
                        <th className="px-3 py-2 text-right">Valor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                      {result.lines.slice(0, 6).map((line, index) => (
                        <tr key={index} className={ui.text}>
                          <td className="px-3 py-1.5">{line.date}</td>
                          <td className="px-3 py-1.5">{line.description}</td>
                          <td className="px-3 py-1.5">{line.reference}</td>
                          <td
                            className={`px-3 py-1.5 text-right font-semibold ${
                              line.amount > 0
                                ? "text-emerald-700 dark:text-emerald-300"
                                : "text-red-700 dark:text-red-300"
                            }`}
                          >
                            {money(line.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className={`rounded-lg border px-4 py-2 text-sm font-semibold ${ui.divider} ${ui.text}`}
          >
            Cancelar
          </button>
        )}
        <button
          type="button"
          disabled={!result?.lines.length || submitting}
          onClick={submit}
          className="rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
        >
          {submitting ? "Conciliando…" : "Conciliar"}
        </button>
      </div>
    </div>
  );
}
