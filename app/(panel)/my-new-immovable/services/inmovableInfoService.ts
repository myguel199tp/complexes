import { InmovableResponses } from "@/app/(dashboard)/immovables/services/response/inmovableResponses";
import { backendError } from "@/app/helpers/backendError";
import { fetchWithAuth } from "@/app/helpers/fetchWithAuth";

/**
 * Las publicaciones de quien inicia sesión. Antes iba a `sales/byuser` con el
 * id en la URL y sin sesión, y cualquiera podía pedir las de otra persona; el
 * backend ahora toma al dueño de la sesión.
 */
export async function InmovableInfoService(): Promise<InmovableResponses[]> {
  const response = await fetchWithAuth(
    `${process.env.NEXT_PUBLIC_API_URL}/api/sales/mine`,
  );

  if (!response.ok) {
    throw await backendError(response);
  }

  return response.json();
}

export interface SaleUpdate {
  price?: number;
  administration?: string;
  description?: string;
  phone?: string;
  area?: number;
  room?: string;
  restroom?: string;
  parking?: string;
  videoUrl?: string;
}

/** Cambia una publicación propia (el backend comprueba que sea del dueño). */
export async function updateSale(id: string, data: SaleUpdate) {
  const response = await fetchWithAuth(
    `${process.env.NEXT_PUBLIC_API_URL}/api/sales/${id}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
  );

  if (!response.ok) {
    throw await backendError(response, "No se pudo guardar la publicación");
  }

  return response.json();
}

/** Borra una publicación propia. */
export async function deleteSale(id: string) {
  const response = await fetchWithAuth(
    `${process.env.NEXT_PUBLIC_API_URL}/api/sales/${id}`,
    { method: "DELETE" },
  );

  if (!response.ok) {
    throw await backendError(response, "No se pudo eliminar la publicación");
  }

  return response.json();
}
