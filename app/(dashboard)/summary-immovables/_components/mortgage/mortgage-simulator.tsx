"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  FALLBACK_RULES,
  minDownPaymentPct,
  simulateMortgage,
} from "./mortgage";
import { emailMortgageSimulation, getMortgageRules } from "./mortgageService";

const pesos = (value: number) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Math.round(value || 0));

const pct = (value: number) =>
  `${Number(value.toFixed(1)).toLocaleString("es-CO")} %`;

/**
 * Las cuatro partes de lo que cuesta el inmueble, en el orden fijo de la
 * paleta categórica (azul, naranja, aguamarina, amarillo). Cada color tiene su
 * paso para el modo oscuro; el nombre y el monto van siempre en texto al lado,
 * así que el color nunca es lo único que dice qué es cada parte.
 */
const PARTS = [
  { key: "downPayment", label: "Cuota inicial", bar: "bg-[#257de0] dark:bg-[#338ced]" },
  { key: "loanAmount", label: "Crédito (capital)", bar: "bg-[#f47230] dark:bg-[#e76624]" },
  { key: "totalInterest", label: "Intereses", bar: "bg-[#00b894] dark:bg-[#00a888]" },
  { key: "extraCosts", label: "Seguros y escrituración", bar: "bg-[#f2a600] dark:bg-[#d28e05]" },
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
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  marks: string[];
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-1 sm:gap-3 items-start">
      <label htmlFor={id} className="text-sm font-semibold text-gray-900 dark:text-gray-100 pt-0.5">
        {label}
      </label>
      <div>
        <div className="flex items-center gap-3">
          <input
            id={id}
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => onChange(Number(e.target.value))}
            className="w-full accent-rose-600 cursor-pointer"
          />
          <span className="min-w-[72px] text-right text-sm font-semibold tabular-nums text-gray-900 dark:text-gray-100">
            {display}
          </span>
        </div>
        <div className="flex justify-between pr-[84px] text-[11px] text-gray-500 dark:text-gray-400">
          {marks.map((mark) => (
            <span key={mark}>{mark}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Simulador de crédito hipotecario de un inmueble en venta. Solo se monta con
 * la sesión iniciada (quien no la tiene ve `MortgageLoginTeaser`); las reglas y
 * el correo salen de rutas que también piden sesión.
 */
export default function MortgageSimulator({ saleId, price: listingPrice }: Props) {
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
  const rateMax = Math.min(rules.annualRatePct.max, 30);

  const toggleVis = (next: boolean) => {
    setVis(next);
    const min = minDownPaymentPct(next, rules);
    setDownPaymentPct((current) => (next ? current : Math.max(current, min)));
  };

  const result = useMemo(
    () =>
      simulateMortgage(
        { price, downPaymentPct: Math.max(downPaymentPct, minDown), years, annualRatePct, vis },
        rules,
      ),
    [price, downPaymentPct, minDown, years, annualRatePct, vis, rules],
  );

  const email = useMutation({
    mutationFn: () =>
      emailMortgageSimulation({
        saleId,
        price,
        downPaymentPct: Math.max(downPaymentPct, minDown),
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

  return (
    <section aria-labelledby="mortgage-title" className="w-full">
      <h2 id="mortgage-title" className="text-lg sm:text-xl font-bold text-gray-900 dark:text-gray-100 mb-3">
        Simulador de crédito hipotecario
      </h2>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Datos */}
        <div className="rounded-2xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 sm:p-6 flex flex-col gap-5">
          <p className="text-base text-gray-600 dark:text-gray-300">
            Calcula tu crédito hipotecario y organiza la compra de tu hogar.*
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-1 sm:gap-3 items-center">
            <label htmlFor="mortgage-price" className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              Valor del inmueble
            </label>
            <div className="flex items-center gap-2">
              <input
                id="mortgage-price"
                inputMode="numeric"
                value={price ? price.toLocaleString("es-CO") : ""}
                onChange={(e) => setPrice(Number(e.target.value.replace(/\D/g, "")) || 0)}
                className="w-full rounded-lg border border-gray-400 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-gray-900 dark:text-gray-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
              <span className="text-sm font-bold text-gray-900 dark:text-gray-100">COP</span>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={vis}
              onChange={(e) => toggleVis(e.target.checked)}
              className="h-4 w-4 accent-rose-600"
            />
            Es vivienda de interés social (VIS)
          </label>

          <Slider
            id="mortgage-down"
            label="Cuota inicial"
            value={Math.max(downPaymentPct, minDown)}
            display={pct(Math.max(downPaymentPct, minDown))}
            min={minDown}
            max={rules.maxDownPaymentPct}
            step={1}
            onChange={setDownPaymentPct}
            marks={[`${minDown}%`, `${Math.round((minDown + rules.maxDownPaymentPct) / 2)}%`, `${rules.maxDownPaymentPct}%`]}
          />
          <Slider
            id="mortgage-years"
            label="Plazo"
            value={years}
            display={`${years} años`}
            min={rules.years.min}
            max={rules.years.max}
            step={1}
            onChange={setYears}
            marks={[`${rules.years.min}`, `${Math.round((rules.years.min + rules.years.max) / 2)}`, `${rules.years.max}`]}
          />
          <Slider
            id="mortgage-rate"
            label="Tasa (E.A.)"
            value={annualRatePct}
            display={pct(annualRatePct)}
            min={rules.annualRatePct.min}
            max={rateMax}
            step={0.1}
            onChange={setAnnualRatePct}
            marks={[`${rules.annualRatePct.min}%`, `${rateMax / 2}%`, `${rateMax}%`]}
          />

          <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
            *Valor de referencia. El banco financia hasta el {100 - rules.minDownPaymentPct.vis} % en
            vivienda de interés social y hasta el {100 - rules.minDownPaymentPct.noVis} % en las demás, y la
            cuota no puede pasar del {Math.round(rules.maxIncomeShare * 100)} % de los ingresos del hogar. La tasa,
            los seguros y los gastos finales los define cada entidad financiera.
          </p>
        </div>

        {/* Resultado */}
        <div className="rounded-2xl bg-slate-50 dark:bg-gray-800 p-4 sm:p-6 flex flex-col gap-5">
          {result ? (
            <>
              <div className="text-center">
                <p className="text-lg text-gray-900 dark:text-gray-100">Cuota mensual</p>
                <p className="text-3xl sm:text-4xl font-bold tabular-nums text-gray-900 dark:text-white">
                  {pesos(result.monthlyInstallment)}
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                  Con seguros, {pesos(result.firstMonthPayment)} el primer mes
                </p>
              </div>

              <div className="rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 px-4 py-3 flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm text-gray-700 dark:text-gray-300">Ingresos del hogar que necesitas</span>
                <span className="text-lg font-bold tabular-nums text-gray-900 dark:text-white">
                  {pesos(result.requiredMonthlyIncome)}
                </span>
              </div>

              <div>
                <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-2">
                  Lo que pagas en total: {pesos(total)}
                </p>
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
                <ul className="mt-3 space-y-1.5">
                  {PARTS.map((part) => (
                    <li key={part.key} className="flex items-center gap-2 text-sm">
                      <span aria-hidden className={`${part.bar} h-3 w-3 rounded-sm shrink-0`} />
                      <span className="text-gray-700 dark:text-gray-300 flex-1">{part.label}</span>
                      <span className="tabular-nums font-semibold text-gray-900 dark:text-gray-100">
                        {pesos(result[part.key])}
                      </span>
                      <span className="tabular-nums text-xs text-gray-500 dark:text-gray-400 w-12 text-right">
                        {total ? pct((result[part.key] / total) * 100) : "—"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-gray-400 dark:border-gray-600 p-4 text-center">
                <p className="text-sm text-gray-800 dark:text-gray-200 mb-3">
                  Descubre cuánto <strong>pagarás mes a mes</strong> y todos los <strong>gastos</strong> en tu email.
                </p>
                <button
                  type="button"
                  onClick={() => email.mutate()}
                  disabled={email.isLoading || email.isSuccess}
                  className="rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 px-5 py-2.5 text-sm font-bold text-white transition"
                >
                  {email.isLoading ? "Enviando…" : email.isSuccess ? "Enviada ✓" : "Recibir mi simulación ahora"}
                </button>
                {email.isSuccess && (
                  <p className="text-xs text-gray-600 dark:text-gray-300 mt-2" role="status">
                    Te la enviamos a {email.data.email}. Revisa también la carpeta de spam.
                  </p>
                )}
                {email.isError && (
                  <p className="text-xs text-red-600 dark:text-red-400 mt-2" role="alert">
                    {(email.error as Error)?.message || "No se pudo enviar la simulación."}
                  </p>
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-gray-600 dark:text-gray-300 text-center my-auto">
              Escribe el valor del inmueble para ver la cuota.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
