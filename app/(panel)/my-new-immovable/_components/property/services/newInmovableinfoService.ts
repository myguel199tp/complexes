import { InmovableinfoResponses } from "./response/inmovableInfoResponse";
import { backendError } from "@/app/helpers/backendError";
import { fetchWithAuth } from "@/app/helpers/fetchWithAuth";

/** Las publicaciones de quien inicia sesión (ver InmovableInfoService). */
export async function inmovableInfoService(): Promise<InmovableinfoResponses[]> {
  const response = await fetchWithAuth(
    `${process.env.NEXT_PUBLIC_API_URL}/api/sales/mine`,
  );

  if (!response.ok) {
    throw await backendError(response);
  }

  return response.json();
}
