"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FaFilePdf } from "react-icons/fa";
import { useConjuntoStore } from "@/app/(sets)/ensemble/components/use-store";
import { useAlertStore } from "@/app/components/store/useAlertStore";
import {
  Callout,
  LoadingCards,
  Stat,
  fmtMoney,
  ui,
} from "@/app/(panel)/my-b2b/_components/b2b-ui";
import {
  AssemblyReportService,
  ReportSection,
} from "../services/accountingService";
import { defaultReportYear, recentYears } from "./certificates-tab";

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

const today = () =>
  new Date()
    .toLocaleDateString("en-CA", { timeZone: "America/Bogota" })
    .split("-")
    .map(Number);

/** Año pasado: hasta diciembre. Año en curso: hasta el último mes terminado. */
function defaultUpto(year: number) {
  const [current, month] = today();
  return year < current ? 12 : Math.max(1, month - 1);
}

/** Hasta qué mes se puede pedir: en el año en curso, no más allá de hoy. */
function lastMonth(year: number) {
  const [current, month] = today();
  return year < current ? 12 : month;
}

function Section({ section }: { section: ReportSection }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className={`border-b pb-1 text-base font-semibold ${ui.title} ${ui.divider}`}>
        {section.title}
      </h3>
      {section.paragraphs.map((text) => (
        <p key={text} className={`text-sm leading-relaxed ${ui.text}`}>
          {text}
        </p>
      ))}
      {section.table && (
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className={`border-b ${ui.divider}`}>
                {section.table.columns.map((column) => (
                  <th
                    key={column.header}
                    className={`px-2 py-1.5 text-xs font-semibold ${ui.muted} ${
                      column.align === "right" ? "text-right" : "text-left"
                    }`}
                  >
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {section.table.rows.map((row, index) => {
                const total =
                  section.table?.totalRow && index === section.table.rows.length - 1;
                return (
                  <tr key={`${row[0]}-${index}`} className={`border-b ${ui.divider}`}>
                    {row.map((cell, i) => (
                      <td
                        key={i}
                        className={`px-2 py-1.5 ${
                          section.table!.columns[i]?.align === "right"
                            ? "text-right tabular-nums"
                            : "text-left"
                        } ${total ? `font-semibold ${ui.strong}` : ui.text}`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/**
 * El informe de gestión financiera para la asamblea, redactado con las
 * cifras de la plataforma: se revisa aquí, se le agregan los comentarios de
 * la administración y se descarga en PDF.
 */
export default function AssemblyReportTab() {
  const [year, setYear] = useState(defaultReportYear);
  const [upto, setUpto] = useState(() => defaultUpto(defaultReportYear()));
  const [notes, setNotes] = useState("");
  const [downloading, setDownloading] = useState(false);
  const conjuntoId = useConjuntoStore((state) => state.conjuntoId) ?? "";
  const showAlert = useAlertStore((state) => state.showAlert);

  const { data, isLoading, error } = useQuery({
    queryKey: ["assembly-report", conjuntoId, year, upto],
    queryFn: () => AssemblyReportService.preview(year, upto),
    enabled: !!conjuntoId,
  });

  const changeYear = (value: number) => {
    setYear(value);
    setUpto(defaultUpto(value));
  };

  const download = async () => {
    setDownloading(true);
    try {
      await AssemblyReportService.download(year, upto, notes);
    } catch (err) {
      showAlert((err as Error).message, "error");
    } finally {
      setDownloading(false);
    }
  };

  const h = data?.highlights;

  return (
    <div className="flex flex-col gap-4 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="flex w-full flex-col gap-1 sm:w-36">
            <span className={ui.label}>Año</span>
            <select
              className={ui.input}
              value={year}
              onChange={(e) => changeYear(Number(e.target.value))}
            >
              {recentYears().map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="flex w-full flex-col gap-1 sm:w-44">
            <span className={ui.label}>Hasta</span>
            <select
              className={ui.input}
              value={upto}
              onChange={(e) => setUpto(Number(e.target.value))}
            >
              {MONTHS.slice(0, lastMonth(year)).map((name, index) => (
                <option key={name} value={index + 1}>
                  {name}
                  {index === 11 ? " (año completo)" : ""}
                </option>
              ))}
            </select>
          </label>
        </div>

        <button
          type="button"
          disabled={!data || downloading}
          onClick={download}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
        >
          <FaFilePdf /> {downloading ? "Generando…" : "Descargar PDF"}
        </button>
      </div>

      <Callout tone="neutral">
        Este informe resume la gestión con lo registrado en la plataforma. No
        reemplaza los estados financieros, que certifican el representante
        legal y el contador público, ni el dictamen del revisor fiscal.
      </Callout>

      {isLoading && <LoadingCards count={2} />}

      {error && (
        <Callout tone="danger" title="No se pudo armar el informe">
          {(error as Error).message}
        </Callout>
      )}

      {data && h && (
        <>
          {h.openMonths > 0 && (
            <Callout tone="warning" title={`${h.openMonths} mes(es) del período siguen abiertos`}>
              Sus cifras todavía pueden cambiar. Ciérralos en «Cierre de meses»
              antes de presentar el informe.
            </Callout>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="Ingresos causados"
              value={fmtMoney(h.incomeExecuted)}
              hint={`Recaudado ${fmtMoney(h.collected)}`}
            />
            <Stat
              label="Gastos causados"
              value={fmtMoney(h.expenseExecuted)}
              hint={`Pagado ${fmtMoney(h.paidExpenses)}`}
            />
            <Stat
              label={h.result >= 0 ? "Excedente" : "Déficit"}
              value={fmtMoney(Math.abs(h.result))}
              tone={h.result >= 0 ? "success" : "danger"}
              hint="Ingresos menos gastos causados"
            />
            <Stat
              label="Cartera hoy"
              value={fmtMoney(h.portfolio)}
              tone={h.portfolio > 0 ? "warning" : "neutral"}
            />
          </div>

          <label className="flex flex-col gap-1">
            <span className={ui.label}>
              Comentarios de la administración (opcional, salen en el PDF)
            </span>
            <textarea
              className={`${ui.input} min-h-[96px]`}
              maxLength={4000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Obras del año, cambios de contratistas, hechos que la asamblea debe conocer… Deja una línea en blanco entre párrafos."
            />
            <span className={`text-right text-[11px] ${ui.faint}`}>{notes.length}/4000</span>
          </label>

          <article className={`${ui.card} flex flex-col gap-5 p-4 sm:p-6`}>
            <header className="text-center">
              <p className={`text-lg font-bold ${ui.title}`}>Informe de gestión financiera</p>
              <p className={`text-sm ${ui.muted}`}>{data.title}</p>
            </header>
            {data.sections
              .filter((section) => section.key !== "scope")
              .map((section) => (
                <Section key={section.key} section={section} />
              ))}
            {notes.trim() && (
              <Section
                section={{
                  key: "notes",
                  title: "Comentarios de la administración",
                  paragraphs: notes
                    .trim()
                    .split(/\n{2,}/)
                    .map((text) => text.replace(/\s*\n\s*/g, " ").trim())
                    .filter(Boolean),
                }}
              />
            )}
          </article>
        </>
      )}
    </div>
  );
}
