/**
 * Qué se puede escribir en los nombres del registro.
 *
 * Antes eran `A-Z`: "Torres de San José", "Usaquén" o "Muñoz" no pasaban, y
 * eso es casi cualquier conjunto o persona en Colombia. `À-ÖØ-öø-ÿ` cubre
 * tildes, ñ y diéresis sin colar × ni ÷ (el target es ES2017, sin `\p{L}`).
 *
 * Cada patrón sirve para las dos cosas: filtrar lo que se teclea en el
 * `InputField` (con `regexType="custom"`) y validar el valor completo en yup.
 */
const LETTERS = "A-Za-zÀ-ÖØ-öø-ÿ";

/** Nombre de persona: letras, espacio, apóstrofo, guion y punto. */
export const PERSON_NAME = new RegExp(`^[${LETTERS} '.\\-]*$`);

/** Nombre del conjunto: además números y "P.H.", "No. 5", "Etapa 2 & 3", "(Torre A)". */
export const PLACE_NAME = new RegExp(`^[${LETTERS}0-9 '.,&#()\\-]*$`);

/** Barrio o sector: letras, números y la puntuación habitual de un nombre. */
export const NEIGHBORHOOD = new RegExp(`^[${LETTERS}0-9 '.,#\\-]*$`);
