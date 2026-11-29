"use client";

import { Title, Text, Badge } from "complexes-next-components";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLanguage } from "@/app/hooks/useLanguage";

type Category =
  | "seguridad"
  | "admin"
  | "comunicacion"
  | "comunidad"
  | "economia"
  | "ia";

type Status = "ready" | "dev";

/** Disponibilidad de un módulo en un plan. */
type Access = "yes" | "lim" | "no";

interface ModuleMeta {
  /** Índice dentro de `serviciosBeneficio` en los archivos de idioma. */
  i: number;
  icon: string;
  category: Category;
  status: Status;
  /**
   * Acceso en [Básico, Oro, Platino], tal como lo da el backend.
   *
   * `key` es la entrada de `plans_features` (locales) que describe lo mismo en
   * el cotizador; `null` si el cotizador no la lista aparte. Las dos fuentes
   * dicen lo mismo a propósito: si una cambia, se cambia la otra.
   */
  plans: [Access, Access, Access];
  key: string | null;
}

/** Posición dentro de `plans`: 0 Básico, 1 Oro, 2 Platino. */
type PlanIndex = 0 | 1 | 2;

const Y: Access = "yes";
const L: Access = "lim";
const N: Access = "no";

/**
 * Catálogo de módulos con su acceso por plan, igual al backend:
 * `src/common/plan-features.ts` (qué abre Oro y qué solo Platino) y los cupos
 * de cada módulo. "lim" es que el plan lo trae con tope (al mes, por unidad o
 * a la vez); "yes", sin tope. Si cambia una regla allá, cambia aquí y en
 * `plans_features` (cotizador y pantalla de pago).
 *
 * El título y la descripción viven en los locales (`serviciosBeneficio`) para
 * que sigan traducidos; aquí solo va la metadata de presentación. El campo `i`
 * es explícito a propósito: si alguien agrega una entrada en medio del arreglo
 * de idiomas, se rompe de forma visible y no en silencio.
 */
const CATALOG: ModuleMeta[] = [
  // ── Todos los planes ──────────────────────────────────────────────────
  {
    i: 0,
    icon: "🔒",
    category: "seguridad",
    status: "ready",
    plans: [Y, Y, Y],
    key: null,
  },
  {
    i: 1,
    icon: "💬",
    category: "comunicacion",
    status: "ready",
    plans: [Y, Y, Y],
    key: null,
  },
  // El foro, que la tarjeta menciona, es desde Oro; el resto, de todos.
  {
    i: 2,
    icon: "🏘️",
    category: "comunidad",
    status: "ready",
    plans: [Y, Y, Y],
    key: null,
  },
  {
    i: 5,
    icon: "📞",
    category: "seguridad",
    status: "ready",
    plans: [Y, Y, Y],
    key: "citofonia",
  },
  {
    i: 8,
    icon: "📅",
    category: "comunidad",
    status: "ready",
    plans: [Y, Y, Y],
    key: null,
  },
  {
    i: 9,
    icon: "🚪",
    category: "seguridad",
    status: "ready",
    plans: [Y, Y, Y],
    key: null,
  },
  {
    i: 10,
    icon: "📝",
    category: "admin",
    status: "ready",
    plans: [Y, Y, Y],
    key: null,
  },
  {
    i: 16,
    icon: "🛠️",
    category: "admin",
    status: "ready",
    plans: [Y, Y, Y],
    key: "mantenimientos",
  },
  {
    i: 20,
    icon: "🏪",
    category: "economia",
    status: "ready",
    plans: [Y, Y, Y],
    key: "aliados",
  },
  {
    i: 21,
    icon: "🤝",
    category: "economia",
    status: "ready",
    plans: [Y, Y, Y],
    key: "aliados",
  },
  {
    i: 22,
    icon: "🛵",
    category: "seguridad",
    status: "ready",
    plans: [Y, Y, Y],
    key: null,
  },
  {
    i: 23,
    icon: "🎟️",
    category: "seguridad",
    status: "ready",
    plans: [Y, Y, Y],
    key: null,
  },
  {
    i: 25,
    icon: "🏊",
    category: "comunidad",
    status: "ready",
    plans: [Y, Y, Y],
    key: "social",
  },
  {
    i: 27,
    icon: "📮",
    category: "comunicacion",
    status: "ready",
    plans: [Y, Y, Y],
    key: "pqr",
  },
  {
    i: 30,
    icon: "🚨",
    category: "seguridad",
    status: "ready",
    plans: [Y, Y, Y],
    key: null,
  },
  {
    i: 31,
    icon: "📄",
    category: "admin",
    status: "ready",
    plans: [Y, Y, Y],
    key: null,
  },
  {
    i: 33,
    icon: "💳",
    category: "admin",
    status: "ready",
    plans: [Y, Y, Y],
    key: "pagos",
  },
  {
    i: 36,
    icon: "🎁",
    category: "economia",
    status: "ready",
    plans: [Y, Y, Y],
    key: null,
  },
  {
    i: 38,
    icon: "🧑‍🔧",
    category: "admin",
    status: "ready",
    plans: [Y, Y, Y],
    key: "colaboradores",
  },
  // La administración crea la multa desde la gestión de residentes y el
  // residente la consulta y paga desde su zona VIP (`/api/resident-fines`).
  {
    i: 41,
    icon: "⚖️",
    category: "admin",
    status: "ready",
    plans: [Y, Y, Y],
    key: null,
  },

  // ── Todos los planes, con tope que sube con el plan ──────────────────
  // Renta vacacional: 2 / 5 / 15 publicaciones por residente.
  {
    i: 3,
    icon: "🏖️",
    category: "economia",
    status: "ready",
    plans: [L, L, L],
    key: "vacacional",
  },
  {
    i: 18,
    icon: "🏨",
    category: "economia",
    status: "ready",
    plans: [L, L, L],
    key: "vacacional",
  },
  // Venta o arriendo: 0 / 1 / 2 gratis a la vez; las demás se pagan.
  {
    i: 4,
    icon: "💰",
    category: "economia",
    status: "ready",
    plans: [L, L, L],
    key: "inmuebles",
  },
  // Familiares: 1 / 2 / 4 por propietario.
  {
    i: 6,
    icon: "👥",
    category: "admin",
    status: "ready",
    plans: [L, L, L],
    key: "familiares",
  },
  // Mensajes a todos: 10 / 18 / 30 envíos al mes.
  {
    i: 7,
    icon: "📢",
    category: "comunicacion",
    status: "ready",
    plans: [L, L, L],
    key: "comunicaciones",
  },
  // Noticias: 5 / 15 al mes; Platino sin límite.
  {
    i: 11,
    icon: "📰",
    category: "comunicacion",
    status: "ready",
    plans: [L, L, Y],
    key: "noticias",
  },
  // Venta entre vecinos: por paquetes del vendedor.
  {
    i: 12,
    icon: "🛒",
    category: "economia",
    status: "ready",
    plans: [L, L, L],
    key: null,
  },
  // Documentos: 5 / 15 / 30 al mes.
  {
    i: 15,
    icon: "📂",
    category: "admin",
    status: "ready",
    plans: [L, L, L],
    key: "documentos",
  },
  // Lary: 5 / 70 / 210 consultas al mes.
  {
    i: 19,
    icon: "🤖",
    category: "ia",
    status: "ready",
    plans: [L, L, L],
    key: "agente",
  },
  // Paz y salvo: 8 / 18 / 27 por unidad al mes.
  {
    i: 26,
    icon: "🧾",
    category: "admin",
    status: "ready",
    plans: [L, L, L],
    key: "pazsalvos",
  },
  // Gastos: el Básico ve solo 90 días del historial de aprobaciones.
  {
    i: 32,
    icon: "💵",
    category: "admin",
    status: "ready",
    plans: [L, Y, Y],
    key: "gastos",
  },
  // Celdas y visitantes en todos; el arriendo de celdas, desde Oro.
  {
    i: 40,
    icon: "🅿️",
    category: "seguridad",
    status: "ready",
    plans: [L, Y, Y],
    key: "parqueaderos",
  },

  // ── Desde Oro (`PREMIUM_PLANS`) ──────────────────────────────────────
  {
    i: 13,
    icon: "📊",
    category: "admin",
    status: "ready",
    plans: [N, Y, Y],
    key: "cartera",
  },
  {
    i: 14,
    icon: "🗣️",
    category: "comunidad",
    status: "ready",
    plans: [N, Y, Y],
    key: "foro",
  },
  {
    i: 34,
    icon: "🏬",
    category: "economia",
    status: "ready",
    plans: [N, Y, Y],
    key: "locales",
  },
  {
    i: 35,
    icon: "🔑",
    category: "economia",
    status: "ready",
    plans: [N, Y, Y],
    key: "locales",
  },
  {
    i: 39,
    icon: "🎫",
    category: "admin",
    status: "ready",
    plans: [N, Y, Y],
    key: "convenios",
  },

  // ── Solo Platino (`TOP_PLANS`) ───────────────────────────────────────
  {
    i: 17,
    icon: "🗳️",
    category: "admin",
    status: "ready",
    plans: [N, N, Y],
    key: "asambleas",
  },
  {
    i: 24,
    icon: "📹",
    category: "seguridad",
    status: "ready",
    plans: [N, N, Y],
    key: "camaras",
  },
  // La firma de las actas del consejo.
  {
    i: 28,
    icon: "✍️",
    category: "admin",
    status: "ready",
    plans: [N, N, Y],
    key: "consejo",
  },
  {
    i: 29,
    icon: "🏛️",
    category: "admin",
    status: "ready",
    plans: [N, N, Y],
    key: "consejo",
  },

  // ── En desarrollo ────────────────────────────────────────────────────
  // `src/exchange` existe, pero su entidad está vacía.
  {
    i: 37,
    icon: "🔄",
    category: "comunidad",
    status: "dev",
    plans: [N, N, N],
    key: null,
  },
];

const MODULES = [...CATALOG].sort((a, b) => a.i - b.i);

const PLANS: { index: PlanIndex; tKey: string; short: string }[] = [
  { index: 0, tKey: "basico", short: "B" },
  { index: 1, tKey: "oro", short: "O" },
  // "plation" es la clave existente en los locales para Platino.
  { index: 2, tKey: "plation", short: "P" },
];

const ACCESS_LABEL: Record<Access, string> = {
  yes: "modulosIncluido",
  lim: "modulosLimitado",
  no: "modulosNoIncluido",
};

/**
 * Filtro de plan: un plan y en qué condición se quiere ver.
 *
 * Antes era solo el plan, y juntaba en un mismo conteo lo que el plan da entero
 * y lo que da con tope mensual. Esa es justo la pregunta que alguien viene a
 * hacerle a esta página —"¿qué me llevo de verdad con el Básico?"—, así que las
 * dos condiciones van separadas.
 */
type PlanFilter = { index: PlanIndex; access: "yes" | "lim" };

/** Las condiciones que se pueden filtrar, en el orden en que salen los chips. */
const FILTERABLE: ("yes" | "lim")[] = ["yes", "lim"];

/** Sufijo del chip: "Básico sin límite", "Básico con límite". */
const ACCESS_SUFFIX: Record<"yes" | "lim", string> = {
  yes: "modulosSinLimite",
  lim: "modulosConLimite",
};

const ACCESS_STYLE: Record<Access, string> = {
  yes: "bg-cyan-700 text-white border-cyan-700",
  lim: "bg-amber-50 text-amber-700 border-amber-400",
  no: "bg-gray-100 text-gray-400 border-gray-200 line-through",
};

const CATEGORY_KEYS: { value: Category; tKey: string }[] = [
  { value: "seguridad", tKey: "modulosSeguridad" },
  { value: "admin", tKey: "modulosAdmin" },
  { value: "comunicacion", tKey: "modulosComunicacion" },
  { value: "comunidad", tKey: "modulosComunidad" },
  { value: "economia", tKey: "modulosEconomia" },
  { value: "ia", tKey: "modulosIa" },
];

export default function Aboutus() {
  const [filter, setFilter] = useState<Category | "all">("all");
  const [plan, setPlan] = useState<PlanFilter | "all">("all");
  const { t } = useTranslation();
  const { language } = useLanguage();

  const items = useMemo(
    () =>
      MODULES.map((m) => ({
        ...m,
        title: t(`serviciosBeneficio.${m.i}.title`),
        text: t(`serviciosBeneficio.${m.i}.text`),
      })),
    [t],
  );

  const porCategoria =
    filter === "all" ? items : items.filter((m) => m.category === filter);

  // Coincidencia exacta con la condición elegida. "Sin límite" y "con límite"
  // son listas distintas a propósito: si "sin límite" arrastrara también lo
  // limitado, el chip mentiría sobre lo que el plan da entero.
  const visibles =
    plan === "all"
      ? porCategoria
      : porCategoria.filter((m) => m.plans[plan.index] === plan.access);

  const enDesarrollo = items.filter((m) => m.status === "dev").length;

  return (
    <section key={language} className="space-y-10">
      <header className="rounded-2xl bg-gradient-to-br from-cyan-800 to-cyan-600 p-8 text-white shadow-xl">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl space-y-3">
            <Badge className="w-fit bg-white/20 text-white">
              Ecosistema modular
            </Badge>

            <Title size="md" font="bold">
              Módulos de la plataforma
            </Title>

            <Text className="text-cyan-100">
              Herramientas integradas para la gestión moderna de conjuntos,
              comunicación institucional y control preventivo. Cada conjunto
              activa lo que necesita.
            </Text>
          </div>

          <div className="flex gap-4">
            <Stat value={items.length - enDesarrollo} label="disponibles" />
            <Stat value={enDesarrollo} label="en desarrollo" />
          </div>
        </div>
      </header>

      {/* FILTROS POR CATEGORÍA */}
      <div className="flex flex-wrap gap-2">
        <FilterChip
          active={filter === "all"}
          onClick={() => setFilter("all")}
          label={`${t("modulosTodos")} (${items.length})`}
        />

        {CATEGORY_KEYS.map((c) => {
          const total = items.filter((m) => m.category === c.value).length;
          if (total === 0) return null;

          return (
            <FilterChip
              key={c.value}
              active={filter === c.value}
              onClick={() => setFilter(c.value)}
              label={`${t(c.tKey)} (${total})`}
            />
          );
        })}
      </div>

      {/* FILTRO POR PLAN + LEYENDA */}
      <div className="rounded-2xl border bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Text size="sm" font="bold" className="mr-1">
              {t("modulosPlanTitulo")}:
            </Text>

            <FilterChip
              active={plan === "all"}
              onClick={() => setPlan("all")}
              label={t("modulosPlanTodos")}
            />

            {PLANS.flatMap((p) =>
              FILTERABLE.map((access) => {
                const total = items.filter(
                  (m) => m.plans[p.index] === access,
                ).length;

                return (
                  <FilterChip
                    key={`${p.index}-${access}`}
                    active={
                      plan !== "all" &&
                      plan.index === p.index &&
                      plan.access === access
                    }
                    onClick={() => setPlan({ index: p.index, access })}
                    label={`${t(p.tKey)} ${t(ACCESS_SUFFIX[access])} (${total})`}
                  />
                );
              }),
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Legend tone="yes" label={t("modulosIncluido")} />
            <Legend tone="lim" label={t("modulosLimitado")} />
            <Legend tone="no" label={t("modulosNoIncluido")} />
          </div>
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {visibles.map((b) => (
          <div
            key={b.i}
            className={`flex flex-col rounded-2xl border bg-white p-6 shadow-sm ${
              b.status === "dev" ? "border-dashed border-amber-300" : ""
            }`}
          >
            <div className="mb-4 flex items-start justify-between">
              <div
                className={`text-3xl ${b.status === "dev" ? "opacity-60" : ""}`}
              >
                {b.icon}
              </div>

              {b.status === "dev" ? (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  {t("modulosDesarrollo")}
                </span>
              ) : null}
            </div>

            <Title as="h3" size="sm" font="semi">
              {b.title}
            </Title>

            {/* Texto completo, sin recorte: ya no hay modal que lo amplíe. */}
            <Text size="xs" className="mb-4 mt-2 text-gray-600">
              {b.text}
            </Text>

            {b.status === "ready" ? (
              <div className="mt-auto flex gap-1.5 border-t pt-3">
                {PLANS.map((p) => (
                  <PlanBadge
                    key={p.index}
                    short={p.short}
                    name={t(p.tKey)}
                    access={b.plans[p.index]}
                    accessLabel={t(ACCESS_LABEL[b.plans[p.index]])}
                  />
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {/* NOTA SOBRE LO QUE AÚN NO ESTÁ */}
      <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/50 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-2xl">🚧</span>
          <Title size="xs" font="bold">
            Módulos en desarrollo
          </Title>
        </div>

        <Text size="sm" className="mt-2 max-w-3xl text-gray-600">
          Los módulos marcados con borde punteado están en construcción y se
          habilitan por etapas. Los publicamos aquí desde ya para que sepas
          hacia dónde va la plataforma, no para venderte algo que todavía no
          puedes usar.
        </Text>
      </div>
    </section>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-2xl bg-white/15 px-5 py-3 text-center backdrop-blur-sm">
      <span className="block text-3xl font-bold">{value}</span>
      <span className="text-xs text-cyan-50">{label}</span>
    </div>
  );
}

function PlanBadge({
  short,
  name,
  access,
  accessLabel,
}: {
  short: string;
  name: string;
  access: Access;
  accessLabel: string;
}) {
  return (
    <span
      title={`${name}: ${accessLabel}`}
      className={`flex h-6 w-6 items-center justify-center rounded-md border text-[11px] font-bold ${ACCESS_STYLE[access]}`}
    >
      {short}
      <span className="sr-only">{`${name}: ${accessLabel}`}</span>
    </span>
  );
}

function Legend({ tone, label }: { tone: Access; label: string }) {
  return (
    <span className="flex items-center gap-2">
      <span
        className={`h-4 w-4 rounded border ${ACCESS_STYLE[tone]}`}
        aria-hidden="true"
      />
      <span className="text-xs text-gray-600">{label}</span>
    </span>
  );
}

function FilterChip({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
        active
          ? "border-cyan-700 bg-cyan-700 text-white"
          : "border-gray-300 bg-white text-gray-600 hover:border-cyan-600 hover:text-cyan-800"
      }`}
    >
      {label}
    </button>
  );
}
