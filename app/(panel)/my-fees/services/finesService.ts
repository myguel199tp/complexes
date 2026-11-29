import { fetchWithAuth } from "@/app/helpers/fetchWithAuth";
import { backendError } from "@/app/helpers/backendError";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

export type FineStatus =
  | "pending"
  | "paid"
  | "cancelled"
  | "appealed"
  | "notified";

/** Una multa del conjunto, como la devuelve `GET /resident-fines`. */
export interface ConjuntoFine {
  id: string;
  title: string;
  reason: string;
  amount: string;
  dueDate: string;
  incidentDate?: string | null;
  status: FineStatus;
  createdAt: string;
  relation?: {
    tower?: string | null;
    apartment?: string | null;
    user?: { name?: string | null; lastName?: string | null } | null;
  } | null;
}

export class FinesService {
  /** Todas las multas del conjunto: administración y contador. */
  static async list(conjuntoId: string): Promise<ConjuntoFine[]> {
    const res = await fetchWithAuth(`${BASE_URL}/api/resident-fines`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "x-conjunto-id": conjuntoId,
      },
    });

    if (!res.ok) {
      throw await backendError(res);
    }

    return res.json();
  }
}
