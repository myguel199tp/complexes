"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { LuCalculator, LuLogIn, LuWallet } from "react-icons/lu";
import { route } from "@/app/_domain/constants/routes";
import { Button } from "@/app/components/ui/form";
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
      <section
        aria-labelledby="rent-title"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        <header className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <span
            aria-hidden
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cyan-50 text-cyan-700"
          >
            <LuWallet size={20} />
          </span>
          <h2 id="rent-title" className="text-base font-bold text-slate-900 sm:text-lg">
            Lo que pagarías al mes
          </h2>
        </header>
        <dl className="divide-y divide-slate-100 px-5 text-sm sm:px-6">
          <div className="flex justify-between gap-2 py-3">
            <dt className="text-slate-600">Canon de arriendo</dt>
            <dd className="font-semibold tabular-nums text-slate-900">{pesos(amount)}</dd>
          </div>
          <div className="flex justify-between gap-2 py-3">
            <dt className="text-slate-600">Administración</dt>
            <dd className={admin ? "font-semibold tabular-nums text-slate-900" : "text-slate-500"}>
              {admin ? pesos(admin) : "No informada"}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-2 py-3.5">
            <dt className="font-semibold text-slate-900">Total al mes</dt>
            <dd className="text-lg font-bold tabular-nums text-slate-900">{pesos(amount + admin)}</dd>
          </div>
        </dl>
      </section>
    );
  }

  if (loggedIn) {
    return <MortgageSimulator saleId={saleId} price={amount} />;
  }

  return (
    <section className="flex flex-col items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
      <span
        aria-hidden
        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-cyan-50 text-cyan-700"
      >
        <LuCalculator size={22} />
      </span>
      <div className="flex-1">
        <h2 className="text-base font-bold text-slate-900 sm:text-lg">Simula tu crédito hipotecario</h2>
        <p className="text-sm text-slate-500">
          Inicia sesión para calcular la cuota mensual de este inmueble, los ingresos que necesitas y recibir en tu
          correo lo que pagarías mes a mes.
        </p>
      </div>
      <Button
        colVariant="primary"
        rounded="sm"
        leftIcon={<LuLogIn size={16} aria-hidden />}
        onClick={() => router.push(route.auth)}
        className="whitespace-nowrap"
      >
        Iniciar sesión
      </Button>
    </section>
  );
}
