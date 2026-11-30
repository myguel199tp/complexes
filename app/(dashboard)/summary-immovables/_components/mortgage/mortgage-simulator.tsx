"use client";

import React, { CSSProperties, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  LuCalculator,
  LuCheck,
  LuInfo,
  LuLogIn,
  LuMail,
  LuRotateCcw,
  LuWallet,
} from "react-icons/lu";
import { Button } from "@/app/components/ui/form";
import { route } from "@/app/_domain/constants/routes";
import { displayMessage } from "@/app/helpers/backendError";
import {
  FALLBACK_RULES,
  minDownPaymentPct,
  simulateMortgage,
} from "./mortgage";
import { emailMortgageSimulation, getMortgageRules } from "./mortgageService";
import styles from "./mortgage-simulator.module.css";

const pesos = (value: number) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Math.round(value || 0));

const pct = (value: number, digits = 1) =>
  `${Number(value.toFixed(digits)).toLocaleString("es-CO")} %`;

/**
 * Las cuatro partes de lo que cuesta el inmueble, en el orden fijo de la
 * paleta categórica (azul, naranja, aguamarina, amarillo; validada contra el
 * fondo claro). El nombre y el monto van siempre en texto al lado, así que el
 * color nunca es lo único que dice qué es cada parte.
 */
const PARTS = [
  { key: "downPayment", label: "Cuota inicial", bar: "bg-[#257de0]" },
  { key: "loanAmount", label: "Crédito (capital)", bar: "bg-[#f47230]" },
  { key: "totalInterest", label: "Intereses", bar: "bg-[#00b894]" },
  { key: "extraCosts", label: "Seguros y escrituración", bar: "bg-[#f2a600]" },
] as const;

interface Props {
  saleId?: string;
  /** Precio del anuncio: el valor con el que arranca el simulador. */
  price: number;
}

function Slider({
  id,
  label,
  value,
  display,
  hint,
  min,
  max,
  step,
  onChange,
  marks,
}: {
  id: string;
  label: string;
  value: number;
  display: string;
  /** Lo mismo dicho de otra forma (en pesos, en cuotas…), en gris al lado. */
  hint?: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  marks: string[];
}) {
  const fill = max > min ? ((value - min) / (max - min)) * 100 : 0;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <label htmlFor={id} className="text-sm font-semibold text-slate-800">
          {label}
        </label>
        <p className="text-sm tabular-nums">
          <span className="font-bold text-slate-900">{display}</span>
          {hint && <span className="text-slate-500"> · {hint}</span>}
        </p>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={hint ? `${display}, ${hint}` : display}
        className={styles.range}
        style={{ "--fill": `${fill}%` } as CSSProperties}
      />
      <div aria-hidden className="mt-2 flex justify-between text-[11px] tabular-nums text-slate-500">
        {marks.map((mark, index) => (
          <span key={index}>{mark}</span>
        ))}
      </div>
    </div>
  );
}

/**
 * Simulador de crédito hipotecario de un inmueble en venta. Solo se monta con
 * la sesión iniciada (quien no la tiene ve la invitación de `ListingFinance`);
 * las reglas y el correo salen de rutas que también piden sesión.
 *
 * Va dentro de la tarjeta blanca del detalle, que no cambia con el tema, así
 * que el simulador tampoco.
 */
export default function MortgageSimulator({ saleId, price: listingPrice }: Props) {
  const router = useRouter();
  const { data: loadedRules } = useQuery({
    queryKey: ["mortgage-rules"],
    queryFn: getMortgageRules,
    staleTime: 1000 * 60 * 60,
    retry: 1,
  });
  const rules = loadedRules ?? FALLBACK_RULES;

  const [price, setPrice] = useState(listingPrice);
  const [vis, setVis] = useState(false);
  const [downPaymentPct, setDownPaymentPct] = useState(rules.minDownPaymentPct.noVis);
  const [years, setYears] = useState(rules.years.default);
  const [annualRatePct, setAnnualRatePct] = useState(rules.annualRatePct.default);

  useEffect(() => setPrice(listingPrice), [listingPrice]);

  // Al llegar las reglas del backend se arranca con sus valores de referencia.
  useEffect(() => {
    if (!loadedRules) return;
    setDownPaymentPct((current) => Math.max(current, minDownPaymentPct(vis, loadedRules)));
    setYears(loadedRules.years.default);
    setAnnualRatePct(loadedRules.annualRatePct.default);
    // Solo cuando llegan; `vis` se ajusta en su propio cambio.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadedRules]);

  const minDown = minDownPaymentPct(vis, rules);
  const downPct = Math.max(downPaymentPct, minDown);
  const rateMax = Math.min(rules.annualRatePct.max, 30);
  const monthlyRatePct = (Math.pow(1 + annualRatePct / 100, 1 / 12) - 1) * 100;

  const toggleVis = (next: boolean) => {
    setVis(next);
    const min = minDownPaymentPct(next, rules);
    setDownPaymentPct((current) => (next ? current : Math.max(current, min)));
  };

  const result = useMemo(
    () => simulateMortgage({ price, downPaymentPct: downPct, years, annualRatePct, vis }, rules),
    [price, downPct, years, annualRatePct, vis, rules],
  );

  const email = useMutation({
    mutationFn: () =>
      emailMortgageSimulation({
        saleId,
        price,
        downPaymentPct: downPct,
        years,
        annualRatePct,
        vis,
      }),
  });

  // Cambiar un dato vuelve a ofrecer el envío con los valores nuevos.
  useEffect(() => {
    if (email.isSuccess || email.isError) email.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [price, downPaymentPct, years, annualRatePct, vis]);

  const total = result?.totalCost ?? 0;
  const errorMessage = email.isError ? (email.error as Error)?.message ?? "" : "";
  const sessionExpired = errorMessage === "SESSION_EXPIRED";
  const midDown = Math.round((minDown + rules.maxDownPaymentPct) / 2);
  const midYears = Math.round((rules.years.min + rules.years.max) / 2);

  return (
    <section
      aria-labelledby="mortgage-title"
      className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <header className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
        <span
          aria-hidden
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cyan-50 text-cyan-700"
        >
          <LuCalculator size={20} />
        </span>
        <div className="min-w-0">
          <h2 id="mortgage-title" className="text-base font-bold text-slate-900 sm:text-lg">
            Simulador de crédito hipotecario
          </h2>
          <p className="text-sm text-slate-500">
            Calcula la cuota de este inmueble y organiza la compra de tu hogar.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2">
        {/* Datos */}
        <div className="flex flex-col gap-6 p-5 sm:p-6">
          <div>
            <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3">
              <label htmlFor="mortgage-price" className="text-sm font-semibold text-slate-800">
                Valor del inmueble
              </label>
              {price !== listingPrice && (
                <button
                  type="button"
                  onClick={() => setPrice(listingPrice)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 hover:text-cyan-800 hover:underline"
                >
                  <LuRotateCcw size={12} aria-hidden />
                  Usar el precio del anuncio
                </button>
              )}
            </div>
            <div className="flex items-center rounded-xl border border-slate-300 bg-white transition focus-within:border-cyan-500 focus-within:ring-2 focus-within:ring-cyan-500/20">
              <span aria-hidden className="pl-4 text-base font-semibold text-slate-400">
                $
              </span>
              <input
                id="mortgage-price"
                inputMode="numeric"
                autoComplete="off"
                value={price ? price.toLocaleString("es-CO") : ""}
                onChange={(e) => setPrice(Number(e.target.value.replace(/\D/g, "")) || 0)}
                className="w-full min-w-0 bg-transparent px-2 py-2.5 text-base font-semibold tabular-nums text-slate-900 outline-none"
              />
              <span className="pr-4 text-xs font-bold tracking-wide text-slate-500">COP</span>
            </div>
          </div>

          <label className="flex cursor-pointer select-none items-center justify-between gap-4 rounded-xl border border-slate-200 px-4 py-3 transition hover:border-slate-300 hover:bg-slate-50">
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-slate-800">
                Vivienda de interés social (VIS)
              </span>
              <span className="block text-xs text-slate-500">
                Cuota inicial desde el {rules.minDownPaymentPct.vis} % en vez del{" "}
                {rules.minDownPaymentPct.noVis} %
              </span>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={vis}
              onChange={(e) => toggleVis(e.target.checked)}
              className="peer sr-only"
            />
            <span
              aria-hidden
              className="relative h-6 w-11 shrink-0 rounded-full bg-slate-300 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-cyan-600 peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-cyan-500/40 peer-focus-visible:ring-offset-2"
            />
          </label>

          <Slider
            id="mortgage-down"
            label="Cuota inicial"
            value={downPct}
            display={pct(downPct)}
            hint={result ? pesos(result.downPayment) : undefined}
            min={minDown}
            max={rules.maxDownPaymentPct}
            step={1}
            onChange={setDownPaymentPct}
            marks={[`${minDown} %`, `${midDown} %`, `${rules.maxDownPaymentPct} %`]}
          />
          <Slider
            id="mortgage-years"
            label="Plazo"
            value={years}
            display={`${years} años`}
            hint={`${years * 12} cuotas`}
            min={rules.years.min}
            max={rules.years.max}
            step={1}
            onChange={setYears}
            marks={[`${rules.years.min} años`, `${midYears} años`, `${rules.years.max} años`]}
          />
          <Slider
            id="mortgage-rate"
            label="Tasa de interés (E.A.)"
            value={annualRatePct}
            display={pct(annualRatePct)}
            hint={`${pct(monthlyRatePct, 2)} mensual`}
            min={rules.annualRatePct.min}
            max={rateMax}
            step={0.1}
            onChange={setAnnualRatePct}
            marks={[`${rules.annualRatePct.min} %`, `${rateMax / 2} %`, `${rateMax} %`]}
          />
        </div>

        {/* Resultado */}
        <div className="flex flex-col gap-5 border-t border-slate-100 bg-slate-50 p-5 sm:p-6 lg:border-l lg:border-t-0">
          {result ? (
            <>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Cuota mensual estimada
                </p>
                <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-slate-900 sm:text-4xl">
                  {pesos(result.monthlyInstallment)}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Primer mes con seguros:{" "}
                  <span className="font-semibold tabular-nums text-slate-700">
                    {pesos(result.firstMonthPayment)}
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-3 rounded-xl bg-white px-4 py-3 ring-1 ring-slate-200">
                <span
                  aria-hidden
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-cyan-50 text-cyan-700"
                >
                  <LuWallet size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-700">Ingresos del hogar que necesitas</p>
                  <p className="text-xs text-slate-500">
                    La cuota no puede pasar del {Math.round(rules.maxIncomeShare * 100)} % de los ingresos
                  </p>
                </div>
                <p className="shrink-0 text-base font-bold tabular-nums text-slate-900 sm:text-lg">
                  {pesos(result.requiredMonthlyIncome)}
                </p>
              </div>

              <div>
                <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="text-sm font-semibold text-slate-800">Lo que pagas en total</p>
                  <p className="text-base font-bold tabular-nums text-slate-900">{pesos(total)}</p>
                </div>
                <div
                  role="img"
                  aria-label={PARTS.map((p) => `${p.label} ${pesos(result[p.key])}`).join(", ")}
                  className="flex h-2.5 w-full gap-[2px] overflow-hidden rounded-full"
                >
                  {PARTS.map((part) => (
                    <div
                      key={part.key}
                      className={`${part.bar} h-full first:rounded-l-full last:rounded-r-full`}
                      style={{ width: `${total ? (result[part.key] / total) * 100 : 0}%` }}
                      title={`${part.label}: ${pesos(result[part.key])}`}
                    />
                  ))}
                </div>
                <ul className="mt-2 divide-y divide-slate-200/70">
                  {PARTS.map((part) => (
                    <li key={part.key} className="flex items-center gap-2.5 py-2 text-sm">
                      <span aria-hidden className={`${part.bar} h-2.5 w-2.5 shrink-0 rounded-full`} />
                      <span className="min-w-0 flex-1 text-slate-600">{part.label}</span>
                      <span className="font-semibold tabular-nums text-slate-900">
                        {pesos(result[part.key])}
                      </span>
                      <span className="w-12 text-right text-xs tabular-nums text-slate-500">
                        {total ? pct((result[part.key] / total) * 100) : "—"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-auto rounded-xl bg-white p-4 ring-1 ring-slate-200">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span
                      aria-hidden
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-cyan-50 text-cyan-700"
                    >
                      <LuMail size={18} />
                    </span>
                    <p className="text-sm text-slate-600">
                      Recibe en tu correo cuánto{" "}
                      <strong className="font-semibold text-slate-900">pagarás mes a mes</strong> y todos
                      los <strong className="font-semibold text-slate-900">gastos</strong>.
                    </p>
                  </div>
                  <Button
                    colVariant={email.isSuccess ? "success" : "primary"}
                    variant={email.isSuccess ? "soft" : "solid"}
                    rounded="sm"
                    loading={email.isLoading}
                    disabled={email.isSuccess}
                    leftIcon={email.isSuccess ? <LuCheck size={16} aria-hidden /> : undefined}
                    onClick={() => email.mutate()}
                    className={`shrink-0 ${email.isSuccess ? "disabled:cursor-default disabled:opacity-100" : ""}`}
                  >
                    {email.isLoading ? "Enviando…" : email.isSuccess ? "Enviada" : "Recibir mi simulación"}
                  </Button>
                </div>

                {email.isSuccess && (
                  <p role="status" className="mt-3 text-xs text-emerald-700">
                    Te la enviamos a <strong className="font-semibold">{email.data.email}</strong>. Revisa
                    también la carpeta de spam.
                  </p>
                )}
                {email.isError && (
                  <div
                    role="alert"
                    className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700"
                  >
                    <span>{displayMessage(errorMessage) || "No se pudo enviar la simulación."}</span>
                    {sessionExpired && (
                      <Button
                        size="xs"
                        rounded="sm"
                        variant="outline"
                        colVariant="danger"
                        leftIcon={<LuLogIn size={12} aria-hidden />}
                        onClick={() => router.push(route.auth)}
                      >
                        Iniciar sesión
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="my-auto flex flex-col items-center gap-2 py-10 text-center">
              <LuCalculator size={28} aria-hidden className="text-slate-300" />
              <p className="text-sm text-slate-500">Escribe el valor del inmueble para ver la cuota.</p>
            </div>
          )}
        </div>
      </div>

      <p className="flex gap-2 border-t border-slate-100 px-5 py-3.5 text-xs leading-relaxed text-slate-500 sm:px-6">
        <LuInfo size={14} aria-hidden className="mt-0.5 shrink-0" />
        <span>
          Valores de referencia. El banco financia hasta el {100 - rules.minDownPaymentPct.vis} % en vivienda
          de interés social y hasta el {100 - rules.minDownPaymentPct.noVis} % en las demás, y la cuota no
          puede pasar del {Math.round(rules.maxIncomeShare * 100)} % de los ingresos del hogar. La tasa, los
          seguros y los gastos finales los define cada entidad financiera.
        </span>
      </p>
    </section>
  );
}
