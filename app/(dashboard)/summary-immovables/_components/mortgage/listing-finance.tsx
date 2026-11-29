"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { route } from "@/app/_domain/constants/routes";
import MortgageSimulator from "./mortgage-simulator";

/** `ofert` del anuncio: "1" es venta; lo demás, arriendo. */
const SALE_OFFER = "1";

const pesos = (value: number) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Math.round(value || 0));

interface Props {
  saleId?: string;
  ofert?: string;
  price?: number | string;
  administration?: number | string;
  currency?: string;
  /** Hay sesión iniciada (el mismo criterio del corazón de favoritos). */
  loggedIn: boolean;
}

/**
 * Lo que cuesta el inmueble, debajo del detalle:
 * - En venta y con sesión, el simulador de crédito.
 * - En venta y sin sesión, la invitación a iniciarla: el simulador es de
 *   quien tiene cuenta.
 * - En arriendo, lo que se paga al mes (canon más administración).
 *
 * El simulador sigue las reglas de Colombia, así que solo sale en pesos.
 */
export default function ListingFinance({
  saleId,
  ofert,
  price,
  administration,
  currency,
  loggedIn,
}: Props) {
  const router = useRouter();
  const amount = Number(price) || 0;
  const admin = Number(administration) || 0;

  if (!amount || (currency && currency !== "COP")) return null;

  if (ofert !== SALE_OFFER) {
    return (
      <section className="rounded-2xl bg-slate-50 dark:bg-gray-800 p-4 sm:p-6">
        <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-3">Lo que pagarías al mes</h2>
        <ul className="space-y-1.5 text-sm">
          <li className="flex justify-between gap-2">
            <span className="text-gray-700 dark:text-gray-300">Canon de arriendo</span>
            <span className="tabular-nums font-semibold text-gray-900 dark:text-gray-100">{pesos(amount)}</span>
          </li>
          <li className="flex justify-between gap-2">
            <span className="text-gray-700 dark:text-gray-300">Administración</span>
            <span className="tabular-nums font-semibold text-gray-900 dark:text-gray-100">
              {admin ? pesos(admin) : "No informada"}
            </span>
          </li>
          <li className="flex justify-between gap-2 border-t border-gray-300 dark:border-gray-600 pt-1.5">
            <span className="font-semibold text-gray-900 dark:text-gray-100">Total al mes</span>
            <span className="tabular-nums font-bold text-gray-900 dark:text-white">{pesos(amount + admin)}</span>
          </li>
        </ul>
      </section>
    );
  }

  if (loggedIn) {
    return <MortgageSimulator saleId={saleId} price={amount} />;
  }

  return (
    <section className="rounded-2xl border border-gray-300 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
      <div className="text-3xl" aria-hidden>
        🏦
      </div>
      <div className="flex-1">
        <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Simula tu crédito hipotecario</h2>
        <p className="text-sm text-gray-600 dark:text-gray-300">
          Inicia sesión para calcular la cuota mensual de este inmueble, los ingresos que necesitas y recibir en tu
          correo lo que pagarías mes a mes.
        </p>
      </div>
      <button
        type="button"
        onClick={() => router.push(route.auth)}
        className="rounded-lg bg-rose-600 hover:bg-rose-700 px-5 py-2.5 text-sm font-bold text-white transition whitespace-nowrap"
      >
        Iniciar sesión
      </button>
    </section>
  );
}
