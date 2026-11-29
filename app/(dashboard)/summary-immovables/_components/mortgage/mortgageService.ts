import { fetchWithAuth } from "@/app/helpers/fetchWithAuth";
import { backendError } from "@/app/helpers/backendError";
import { MortgageRules } from "./mortgage";

const API = process.env.NEXT_PUBLIC_API_URL;

/** Topes de ley y valores de referencia del simulador (pide sesión). */
export async function getMortgageRules(): Promise<MortgageRules> {
  const response = await fetchWithAuth(`${API}/api/sales/mortgage/rules`);

  if (!response.ok) {
    throw await backendError(response, "No se pudo cargar el simulador");
  }

  return response.json();
}

export interface MortgageEmailRequest {
  saleId?: string;
  price: number;
  downPaymentPct: number;
  years: number;
  annualRatePct: number;
  vis: boolean;
}

/** Manda el PDF mes a mes al correo de la cuenta; devuelve a cuál. */
export async function emailMortgageSimulation(
  body: MortgageEmailRequest,
): Promise<{ sent: boolean; email: string }> {
  const response = await fetchWithAuth(`${API}/api/sales/mortgage/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw await backendError(response, "No se pudo enviar la simulación");
  }

  return response.json();
}
