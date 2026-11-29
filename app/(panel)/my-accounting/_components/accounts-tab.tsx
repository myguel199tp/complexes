"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useConjuntoStore } from "@/app/(sets)/ensemble/components/use-store";
import { useAlertStore } from "@/app/components/store/useAlertStore";
import {
  Callout,
  LoadingCards,
  SectionTitle,
  ui,
} from "@/app/(panel)/my-b2b/_components/b2b-ui";
import {
  AccountEntry,
  AccountingService,
  AccountsPlan,
} from "../services/accountingService";

const entryKey = (entry: AccountEntry) => `${entry.kind}:${entry.key}`;

function Group({
  title,
  description,
  entries,
  values,
  onChange,
}: {
  title: string;
  description: string;
  entries: AccountEntry[];
  values: Record<string, { code: string; name: string }>;
  onChange: (key: string, field: "code" | "name", value: string) => void;
}) {
  return (
    <section className={`${ui.card} p-4`}>
      <SectionTitle title={title} description={description} />
      {entries.length === 0 ? (
        <p className={`mt-3 text-sm ${ui.muted}`}>No hay nada que asignar todavía.</p>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          {entries.map((entry) => {
            const key = entryKey(entry);
            const value = values[key] ?? { code: "", name: "" };
            return (
              <div
                key={key}
                className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_140px_minmax(0,1fr)] sm:items-center"
              >
                <div className="min-w-0">
                  <p className={`text-sm font-medium ${ui.strong}`}>{entry.label}</p>
                  {entry.hint && <p className={`text-xs ${ui.muted}`}>{entry.hint}</p>}
                </div>
                <input
                  className={ui.input}
                  inputMode="numeric"
                  placeholder="Código"
                  value={value.code}
                  onChange={(e) =>
                    onChange(key, "code", e.target.value.replace(/[^\d]/g, ""))
                  }
                />
                <input
                  className={ui.input}
                  placeholder="Nombre de la cuenta (opcional)"
                  maxLength={120}
                  value={value.name}
                  onChange={(e) => onChange(key, "name", e.target.value)}
                />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/**
 * Plan de cuentas del exporte: la cuenta de cada categoría de gasto, de cada
 * tipo de cobro y de las contrapartidas. Se define una vez.
 */
export default function AccountsTab() {
  const conjuntoId = useConjuntoStore((state) => state.conjuntoId) ?? "";
  const queryClient = useQueryClient();
  const showAlert = useAlertStore((state) => state.showAlert);
  const [values, setValues] = useState<Record<string, { code: string; name: string }>>({});
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading, error: loadError } = useQuery({
    queryKey: ["accounting-accounts", conjuntoId],
    queryFn: () => AccountingService.accounts(),
    enabled: !!conjuntoId,
  });

  const fill = (plan: AccountsPlan) => {
    const next: Record<string, { code: string; name: string }> = {};
    for (const entry of [...plan.fixed, ...plan.incomeTypes, ...plan.expenseCategories]) {
      next[entryKey(entry)] = { code: entry.accountCode, name: entry.accountName };
    }
    setValues(next);
  };

  useEffect(() => {
    if (data) fill(data);
  }, [data]);

  const save = useMutation({
    mutationFn: () => {
      const all = data
        ? [...data.fixed, ...data.incomeTypes, ...data.expenseCategories]
        : [];
      return AccountingService.saveAccounts(
        all.map((entry) => ({
          kind: entry.kind,
          key: entry.key,
          accountCode: values[entryKey(entry)]?.code ?? "",
          accountName: values[entryKey(entry)]?.name ?? "",
        })),
      );
    },
    onSuccess: (plan) => {
      queryClient.setQueryData(["accounting-accounts", conjuntoId], plan);
      queryClient.invalidateQueries({ queryKey: ["accounting-export", conjuntoId] });
      showAlert("Plan de cuentas guardado.", "success");
    },
    onError: (err: Error) => setError(err.message),
  });

  const change = (key: string, field: "code" | "name", value: string) => {
    setError(null);
    setValues((prev) => ({
      ...prev,
      [key]: { ...(prev[key] ?? { code: "", name: "" }), [field]: value },
    }));
  };

  if (isLoading) return <LoadingCards count={3} />;
  if (loadError) {
    return <Callout tone="danger">{(loadError as Error).message}</Callout>;
  }
  if (!data) return null;

  return (
    <div className="flex flex-col gap-4 py-4">
      <Callout tone="info">
        Escribe el código de la cuenta de tu plan (PUC o propio) para cada
        concepto. El exporte la pone en cada línea; lo que quede vacío sale sin
        cuenta y se avisa. Una cuenta vacía borra la asignación.
      </Callout>

      <Group
        title="Contrapartidas"
        description="Bancos, caja menor, cartera, proveedores y retenciones."
        entries={data.fixed}
        values={values}
        onChange={change}
      />
      <Group
        title="Ingresos"
        description="La cuenta de ingreso de cada tipo de cobro a las unidades."
        entries={data.incomeTypes}
        values={values}
        onChange={change}
      />
      <Group
        title="Gastos"
        description="La cuenta de gasto de cada categoría del conjunto."
        entries={data.expenseCategories}
        values={values}
        onChange={change}
      />

      {error && <Callout tone="danger">{error}</Callout>}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={save.isPending}
          onClick={() => save.mutate()}
          className="rounded-lg bg-cyan-600 px-5 py-2 text-sm font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
        >
          {save.isPending ? "Guardando…" : "Guardar plan de cuentas"}
        </button>
      </div>
    </div>
  );
}
