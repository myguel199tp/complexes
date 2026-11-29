import { fetchWithAuth } from "@/app/helpers/fetchWithAuth";
import { backendError } from "@/app/helpers/backendError";
import { useConjuntoStore } from "@/app/(sets)/ensemble/components/use-store";
import {
  ExpenseAccountingRequest,
  ExpenseResponse,
  ExpenseSupplier,
  InvoiceXmlReading,
  SupplierDocumentType,
} from "./response/expenseResponse";

const API = process.env.NEXT_PUBLIC_API_URL;

const conjuntoHeader = () => ({
  "x-conjunto-id": useConjuntoStore.getState().conjuntoId || "",
});

async function json<T>(res: Response, fallback: string): Promise<T> {
  if (!res.ok) throw await backendError(res, fallback);
  return res.json();
}

/**
 * Datos contables del gasto: proveedores del conjunto, lectura del XML de la
 * factura electrónica y edición de los datos de la factura. Los usan la
 * administración y el contador.
 */
export const ExpenseAccountingServices = {
  async listSuppliers(includeInactive = false): Promise<ExpenseSupplier[]> {
    const res = await fetchWithAuth(
      `${API}/api/expense-suppliers${includeInactive ? "?includeInactive=true" : ""}`,
      { headers: conjuntoHeader() },
    );
    return json(res, "No se pudieron cargar los proveedores");
  },

  async createSupplier(data: {
    name: string;
    documentType: SupplierDocumentType;
    documentNumber: string;
    verificationDigit?: string;
    email?: string;
    phone?: string;
  }): Promise<ExpenseSupplier> {
    const res = await fetchWithAuth(`${API}/api/expense-suppliers`, {
      method: "POST",
      headers: { ...conjuntoHeader(), "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return json(res, "No se pudo crear el proveedor");
  },

  async readInvoiceXml(file: File): Promise<InvoiceXmlReading> {
    const form = new FormData();
    form.append("file", file);

    const res = await fetchWithAuth(`${API}/api/expenses/invoice-xml`, {
      method: "POST",
      headers: conjuntoHeader(),
      body: form,
    });
    return json(res, "No se pudo leer la factura");
  },

  async updateAccounting(
    id: string,
    data: ExpenseAccountingRequest,
  ): Promise<ExpenseResponse> {
    const res = await fetchWithAuth(`${API}/api/expenses/${id}/accounting`, {
      method: "PATCH",
      headers: { ...conjuntoHeader(), "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return json(res, "No se pudieron guardar los datos de la factura");
  },
};
