"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useConjuntoStore } from "@/app/(sets)/ensemble/components/use-store";
import { Callout, LoadingCards, ui } from "@/app/(panel)/my-b2b/_components/b2b-ui";
import { BudgetService } from "../../services/accountingService";
import ExecutionView from "./execution-view";
import BudgetEditor from "./budget-editor";

const thisYear = () =>
  Number(
    new Date()
      .toLocaleDateString("en-CA", { timeZone: "America/Bogota" })
      .slice(0, 4),
  );

/**
 * Presupuesto del año (el que aprueba la asamblea) y su ejecución contra lo
 * que la plataforma ya registra.
 */
export default function BudgetTab() {
  const current = thisYear();
  const [year, setYear] = useState(current);
  const [view, setView] = useState<"execution" | "editor">("execution");
  const conjuntoId = useConjuntoStore((state) => state.conjuntoId) ?? "";

  const { data, isLoading, error } = useQuery({
    queryKey: ["budget", conjuntoId, year],
    queryFn: () => BudgetService.get(year),
    enabled: !!conjuntoId,
  });

  return (
    <div className="flex flex-col gap-4 py-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex w-40 flex-col gap-1">
          <span className={ui.label}>Año</span>
          <select
            className={ui.input}
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {[current + 1, current, current - 1, current - 2].map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <div className="flex gap-1" role="tablist" aria-label="Vista del presupuesto">
          {(
            [
              ["execution", "Ejecución"],
              ["editor", "Presupuesto"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={view === key}
              onClick={() => setView(key)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
                view === key
                  ? "bg-cyan-600 text-white"
                  : "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {isLoading && <LoadingCards count={2} />}
      {error && <Callout tone="danger">{(error as Error).message}</Callout>}

      {data && !data.budget && view === "execution" && (
        <Callout
          tone="info"
          title={`No hay presupuesto para ${year}`}
          action={
            <button
              type="button"
              onClick={() => setView("editor")}
              className={`text-sm ${ui.link}`}
            >
              Armarlo
            </button>
          }
        >
          Abajo se ve lo ejecutado del año. Para compararlo, arma el
          presupuesto: puedes partir del año anterior.
        </Callout>
      )}

      {data && view === "execution" && <ExecutionView key={year} year={year} />}
      {data && view === "editor" && <BudgetEditor key={year} year={year} data={data} />}
    </div>
  );
}
