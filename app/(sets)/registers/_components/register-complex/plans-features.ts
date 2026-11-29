export type PlanFeature = {
  text: string;
  tachado?: boolean;
};

/**
 * Qué se le dice a quien cotiza o paga que trae cada plan. El texto de cada
 * clave vive en `locales/*.json` → `plans_features.<plan>.<clave>`.
 *
 * Tiene que decir lo mismo que el backend: `src/common/plan-features.ts`
 * (qué abre Oro y qué solo Platino) y los cupos de cada módulo (Lary,
 * noticias, documentos, mensajes a todos, paz y salvo, inmuebles, renta
 * vacacional, familiares, WhatsApp, publicidad). Antes esta lista prometía
 * cupos y módulos que el backend no daba; si cambia una regla allá, cambia
 * aquí.
 *
 * El orden importa: la tarjeta muestra las 6 primeras sin expandir, así que
 * Oro y Platino abren con lo que suman sobre el plan anterior.
 */
const COMMON = [
  "citofonia",
  "social",
  "pagos",
  "noticias",
  "agente",
  "pqr",
  "documentos",
  "comunicaciones",
  "pazsalvos",
  "gastos",
  "mantenimientos",
  "familiares",
  "colaboradores",
  "inmuebles",
  "vacacional",
  "video",
  "aliados",
  "historial",
];

/** Lo que abre Oro (`PREMIUM_PLANS` en el backend). */
const GOLD_EXTRAS = [
  "cartera",
  "juridico",
  "chatGrupos",
  "foro",
  "tareas",
  "parqueaderos",
  "locales",
  "convenios",
];

/** Lo que solo trae Platino (`TOP_PLANS` en el backend). */
const PLATINUM_EXTRAS = [
  "asambleas",
  "consejo",
  "camaras",
  "whatsapp",
  "hogar",
];

export const planFeatures: Record<"basic" | "gold" | "platinum", string[]> = {
  // El Básico no lleva renglón de publicidad: ve todos los formatos, y
  // ponerle un ✓ a eso sería venderlo como beneficio.
  basic: [...COMMON, "soporte"],
  gold: [...GOLD_EXTRAS, ...COMMON, "publicidad", "soporte"],
  platinum: [
    ...PLATINUM_EXTRAS,
    "publicidad",
    ...GOLD_EXTRAS,
    ...COMMON,
    "soporte",
  ],
};
