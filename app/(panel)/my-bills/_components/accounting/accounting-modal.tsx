"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Modal } from "complexes-next-components";
import { useConjuntoStore } from "@/app/(sets)/ensemble/components/use-store";
import { useAlertStore } from "@/app/components/store/useAlertStore";
import { ExpenseAccountingServices } from "../../services/expenseAccountingServices";
import { ExpenseResponse } from "../../services/response/expenseResponse";
import InvoiceFields, {
  invoicePayload,
  invoiceValuesFrom,
} from "./invoice-fields";

/**
 * Completar o corregir los datos de la factura de un gasto ya registrado.
 *
 * La abren la administración y el contador. No cambia el monto, el concepto
 * ni el pago, así que no vuelve a pedir aprobación, y sirve también sobre lo
 * ya pagado.
 */
export default function AccountingModal({
  expense,
  onClose,
}: {
  expense: ExpenseResponse;
  onClose: () => void;
}) {
  const [values, setValues] = useState(() => invoiceValuesFrom(expense));
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const conjuntoId = useConjuntoStore((state) => state.conjuntoId) ?? "";
  const showAlert = useAlertStore((state) => state.showAlert);

  const save = useMutation({
    mutationFn: () =>
      ExpenseAccountingServices.updateAccounting(
        expense.id,
        invoicePayload(values),
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["query_info_expense", conjuntoId],
      });
      showAlert("Datos de la factura guardados.", "success");
      onClose();
    },
    onError: (err: Error) => setError(err.message),
  });

  return (
    <Modal
      className="w-11/12 max-w-2xl max-h-[88vh] overflow-y-auto"
      isOpen
      closeOnOverlayClick={false}
      onClose={onClose}
      title="Datos de la factura"
    >
      <div className="flex flex-col gap-3 py-2">
        <p className="text-sm text-slate-600">
          <strong className="text-slate-900">{expense.concept}</strong> ·{" "}
          {Number(expense.amount).toLocaleString("es-CO", {
            style: "currency",
            currency: "COP",
            maximumFractionDigits: 0,
          })}
        </p>

        <InvoiceFields
          values={values}
          onChange={(next) => {
            setError(null);
            setValues(next);
          }}
          amount={Number(expense.amount)}
        />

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
            onClick={() => save.mutate()}
            disabled={save.isPending}
            className="rounded-md bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
          >
            {save.isPending ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
