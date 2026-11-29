"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useConjuntoStore } from "@/app/(sets)/ensemble/components/use-store";
import {
  ConjuntoFine,
  FineStatus,
  FinesService,
} from "../services/finesService";

const STATUS: Record<FineStatus, { label: string; className: string }> = {
  notified: {
    label: "Notificada",
    className:
      "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  },
  pending: {
    label: "Por pagar",
    className:
      "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  },
  appealed: {
    label: "Apelada",
    className:
      "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200",
  },
  paid: {
    label: "Pagada",
    className:
      "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200",
  },
  cancelled: {
    label: "Anulada",
    className:
      "bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300",
  },
};

/** Lo que todavía se le debe al conjunto. */
const OPEN: FineStatus[] = ["notified", "pending", "appealed"];

const money = (value: number) =>
  `$${Math.round(value).toLocaleString("es-CO")}`;

const day = (value?: string | null) =>
  value
    ? new Date(value).toLocaleDateString("es-CO", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "-";

const unitOf = (fine: ConjuntoFine) =>
  [fine.relation?.tower, fine.relation?.apartment].filter(Boolean).join("-") ||
  "-";

const personOf = (fine: ConjuntoFine) =>
  [fine.relation?.user?.name, fine.relation?.user?.lastName]
    .filter(Boolean)
    .join(" ") || "-";

/**
 * Multas del conjunto, en consulta.
 *
 * Son ingreso del conjunto y el contador las necesita para cuadrar el recaudo;
 * hasta ahora solo se veían una por una desde la ficha de cada residente. Se
 * ponen y se anulan desde Usuarios, como siempre.
 */
export default function FinesList() {
  const conjuntoId = useConjuntoStore((state) => state.conjuntoId) ?? "";
  const [status, setStatus] = useState<"all" | "open" | FineStatus>("all");

  const { data = [], isLoading, error } = useQuery({
    queryKey: ["conjunto-fines", conjuntoId],
    queryFn: () => FinesService.list(conjuntoId),
    enabled: !!conjuntoId,
  });

  const totals = useMemo(() => {
    const sum = (list: ConjuntoFine[]) =>
      list.reduce((acc, fine) => acc + Number(fine.amount || 0), 0);

    return {
      open: sum(data.filter((fine) => OPEN.includes(fine.status))),
      paid: sum(data.filter((fine) => fine.status === "paid")),
      cancelled: sum(data.filter((fine) => fine.status === "cancelled")),
    };
  }, [data]);

  const rows = data.filter((fine) =>
    status === "all"
      ? true
      : status === "open"
        ? OPEN.includes(fine.status)
        : fine.status === status,
  );

  if (isLoading) {
    return (
      <p className="p-4 text-sm text-slate-600 dark:text-slate-400">
        Cargando multas...
      </p>
    );
  }

  if (error) {
    return (
      <p className="p-4 text-sm text-red-600 dark:text-red-400">
        {(error as Error).message}
      </p>
    );
  }

  return (
    <div className="flex w-full flex-col gap-4 p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: "Por cobrar", value: totals.open },
          { label: "Pagadas", value: totals.paid },
          { label: "Anuladas", value: totals.cancelled },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-white/[0.04]"
          >
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {item.label}
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {money(item.value)}
            </p>
          </div>
        ))}
      </div>

      <label className="flex w-full flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 sm:w-60">
        Estado
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as typeof status)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-white/[0.06] dark:text-slate-100 dark:[color-scheme:dark]"
        >
          <option value="all">Todas</option>
          <option value="open">Por cobrar</option>
          <option value="paid">Pagadas</option>
          <option value="cancelled">Anuladas</option>
        </select>
      </label>

      {rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-600 dark:text-slate-400">
          No hay multas {status === "all" ? "registradas" : "con ese estado"}.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600 dark:bg-white/[0.03] dark:text-slate-400">
              <tr>
                <th className="px-3 py-2 font-semibold">Unidad</th>
                <th className="px-3 py-2 font-semibold">Residente</th>
                <th className="px-3 py-2 font-semibold">Motivo</th>
                <th className="px-3 py-2 font-semibold">Monto</th>
                <th className="px-3 py-2 font-semibold">Vence</th>
                <th className="px-3 py-2 font-semibold">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white dark:divide-white/10 dark:bg-transparent">
              {rows.map((fine) => (
                <tr key={fine.id} className="align-top">
                  <td className="px-3 py-2 text-slate-900 dark:text-slate-100">
                    {unitOf(fine)}
                  </td>
                  <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                    {personOf(fine)}
                  </td>
                  <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                    <span className="font-medium">{fine.title}</span>
                    {fine.reason && (
                      <span className="block text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {fine.reason}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 font-semibold text-slate-900 dark:text-slate-100">
                    {money(Number(fine.amount || 0))}
                  </td>
                  <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                    {day(fine.dueDate)}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS[fine.status]?.className ?? ""}`}
                    >
                      {STATUS[fine.status]?.label ?? fine.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
