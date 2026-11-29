"use client";

import { useSession } from "@/app/components/session-provider";
import { useConjuntoStore } from "@/app/(sets)/ensemble/components/use-store";

/**
 * Quién puede tocar las finanzas del conjunto y quién solo mirarlas.
 *
 * Cuotas, cartera, cobro jurídico, convenios, multas y gastos los ve también el
 * contador, pero crear, aprobar, recordar, pagar o borrar sigue siendo de la
 * administración. Las pantallas esconden esos botones con `canManage`; el
 * backend los rechaza igual.
 *
 * Se mira primero el rol con el que entró a este conjunto: los roles de la
 * sesión son de todos sus conjuntos, y quien administra uno y lleva las
 * cuentas de otro solo consulta en el segundo.
 */
export function useFinanceAccess() {
  const { session } = useSession();
  const selectedRole = useConjuntoStore((state) => state.role);
  const roles = session?.roles ?? [];

  const readOnly =
    selectedRole === "accountant" ||
    (!roles.includes("employee") && roles.includes("accountant"));

  return {
    canManage: !readOnly && roles.includes("employee"),
    readOnly,
  };
}
