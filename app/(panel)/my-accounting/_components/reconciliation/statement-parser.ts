import { read, utils } from "xlsx";

/**
 * Lectura del extracto bancario en el navegador.
 *
 * Cada banco exporta distinto (columnas, orden, formato de fecha y de valor),
 * así que se lee la hoja, se adivina qué columna es qué y la persona lo
 * corrige si hace falta. Al backend llega ya normalizado.
 */

export type Cell = string | number | boolean | null;

export interface ParsedSheet {
  /** Fila de títulos (índice dentro de `rows`). */
  headerIndex: number;
  headers: string[];
  rows: Cell[][];
}

export interface ColumnMapping {
  date: number;
  description: number;
  reference: number;
  /** "single": una columna con signo; "split": débito y crédito aparte. */
  mode: "single" | "split";
  amount: number;
  debit: number;
  credit: number;
}

export interface NormalizedLine {
  date: string;
  description: string;
  reference: string;
  amount: number;
}

const fold = (value: unknown) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

const HINTS = {
  date: ["fecha", "date", "dia"],
  description: ["descripcion", "concepto", "detalle", "transaccion", "movimiento"],
  reference: ["referencia", "documento", "ref", "comprobante", "numero"],
  amount: ["valor", "monto", "importe", "total"],
  debit: ["debito", "cargo", "retiro", "salida", "egreso"],
  credit: ["credito", "abono", "consignacion", "deposito", "entrada", "ingreso"],
};

const findColumn = (headers: string[], words: string[], skip: number[] = []) =>
  headers.findIndex(
    (header, index) =>
      !skip.includes(index) && words.some((word) => fold(header).includes(word)),
  );

/** Lee el archivo (xlsx, xls o csv) y ubica la fila de títulos. */
export async function readStatement(file: File): Promise<ParsedSheet> {
  const data = await file.arrayBuffer();
  // `raw` en texto plano: un "06/03/2026" de un CSV no se vuelve fecha
  // gringa (6 de junio); la fecha la interpreta `parseDate` en orden día/mes.
  const book = read(data, { raw: true });
  const sheet = book.Sheets[book.SheetNames[0]];

  if (!sheet) throw new Error("El archivo no tiene hojas");

  const rows = utils.sheet_to_json<Cell[]>(sheet, {
    header: 1,
    raw: true,
    defval: "",
    blankrows: false,
  });

  // Los extractos suelen traer encabezado del banco antes de la tabla: la
  // fila de títulos es la primera con al menos dos nombres conocidos.
  const known = Object.values(HINTS).flat();
  let headerIndex = rows.findIndex(
    (row, index) =>
      index < 30 &&
      row.filter((cell) => known.some((word) => fold(cell).includes(word))).length >= 2,
  );
  if (headerIndex < 0) headerIndex = 0;

  const headers = (rows[headerIndex] ?? []).map((cell, index) =>
    String(cell ?? "").trim() || `Columna ${index + 1}`,
  );

  return { headerIndex, headers, rows };
}

/** Lo que se adivina de los títulos; la persona lo puede cambiar. */
export function guessMapping(headers: string[]): ColumnMapping {
  const date = findColumn(headers, HINTS.date);
  const debit = findColumn(headers, HINTS.debit);
  const credit = findColumn(headers, HINTS.credit, [debit]);
  const description = findColumn(headers, HINTS.description, [date]);
  const reference = findColumn(headers, HINTS.reference, [date, description]);
  const amount = findColumn(headers, HINTS.amount, [debit, credit]);

  return {
    date,
    description,
    reference,
    mode: debit >= 0 && credit >= 0 ? "split" : "single",
    amount,
    debit,
    credit,
  };
}

const pad = (value: number) => String(value).padStart(2, "0");

const validDate = (y: number, m: number, d: number) =>
  y > 1990 && y < 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31;

/**
 * Fecha a `YYYY-MM-DD`. Acepta el número de serie de Excel y los textos de
 * los bancos colombianos: día/mes/año (con / o -), año-mes-día y AAAAMMDD.
 */
export function parseDate(value: Cell): string | null {
  if (typeof value === "number") {
    if (value > 19000000 && value < 21000000) {
      // AAAAMMDD guardado como número.
      const y = Math.floor(value / 10000);
      const m = Math.floor((value % 10000) / 100);
      const d = value % 100;
      return validDate(y, m, d) ? `${y}-${pad(m)}-${pad(d)}` : null;
    }
    if (value > 20000 && value < 80000) {
      // La parte decimal es la hora: se descarta, no se redondea (las 2 p. m.
      // del 6 no son el 7). La holgura cubre los 46086,99999 de coma flotante.
      const serial = Math.floor(value + 1e-6);
      const date = new Date(Date.UTC(1899, 11, 30) + serial * 86_400_000);
      return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
    }
    return null;
  }

  const text = String(value ?? "").trim();
  if (!text) return null;

  let match = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (match) {
    const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
    return validDate(y, m, d) ? `${y}-${pad(m)}-${pad(d)}` : null;
  }

  match = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (match) {
    const d = Number(match[1]);
    const m = Number(match[2]);
    let y = Number(match[3]);
    if (y < 100) y += 2000;
    return validDate(y, m, d) ? `${y}-${pad(m)}-${pad(d)}` : null;
  }

  match = text.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (match) {
    const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
    return validDate(y, m, d) ? `${y}-${pad(m)}-${pad(d)}` : null;
  }

  return null;
}

/**
 * Valor a número. Entiende "$ 1.234.567,89", "1,234,567.89", "(12.000)",
 * "12.000-" y "-12000". Con un solo punto seguido de tres dígitos ("1.500")
 * es separador de miles, como se escribe en Colombia.
 */
export function parseAmount(value: Cell): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;

  let text = String(value ?? "").trim();
  if (!text) return null;

  let negative = false;
  if (/^\(.*\)$/.test(text)) {
    negative = true;
    text = text.slice(1, -1);
  }
  if (text.endsWith("-")) {
    negative = true;
    text = text.slice(0, -1);
  }
  if (text.startsWith("-")) {
    negative = !negative;
    text = text.slice(1);
  }

  text = text.replace(/[^\d.,]/g, "");
  if (!text || !/\d/.test(text)) return null;

  const lastDot = text.lastIndexOf(".");
  const lastComma = text.lastIndexOf(",");
  let normalized: string;

  if (lastDot >= 0 && lastComma >= 0) {
    // El que va de último es el decimal.
    normalized =
      lastComma > lastDot
        ? text.replace(/\./g, "").replace(",", ".")
        : text.replace(/,/g, "");
  } else if (lastComma >= 0) {
    const decimals = text.length - lastComma - 1;
    normalized =
      (text.match(/,/g) ?? []).length === 1 && decimals <= 2
        ? text.replace(",", ".")
        : text.replace(/,/g, "");
  } else if (lastDot >= 0) {
    const decimals = text.length - lastDot - 1;
    normalized =
      (text.match(/\./g) ?? []).length === 1 && decimals <= 2
        ? text
        : text.replace(/\./g, "");
  } else {
    normalized = text;
  }

  const number = Number(normalized);
  if (!Number.isFinite(number)) return null;
  return negative ? -number : number;
}

/**
 * Las filas de movimientos ya normalizadas. Se saltan las que no tienen fecha
 * o valor (subtotales, saldos, líneas en blanco). Con débito/crédito aparte,
 * el débito sale con signo negativo.
 */
export function normalizeRows(
  sheet: ParsedSheet,
  mapping: ColumnMapping,
): { lines: NormalizedLine[]; skipped: number } {
  const lines: NormalizedLine[] = [];
  let skipped = 0;

  for (const row of sheet.rows.slice(sheet.headerIndex + 1)) {
    const date = mapping.date >= 0 ? parseDate(row[mapping.date]) : null;

    let amount: number | null = null;
    if (mapping.mode === "single") {
      amount = mapping.amount >= 0 ? parseAmount(row[mapping.amount]) : null;
    } else {
      const debit = mapping.debit >= 0 ? parseAmount(row[mapping.debit]) : null;
      const credit = mapping.credit >= 0 ? parseAmount(row[mapping.credit]) : null;
      if (credit) amount = Math.abs(credit);
      else if (debit) amount = -Math.abs(debit);
    }

    if (!date || amount === null || amount === 0) {
      skipped++;
      continue;
    }

    lines.push({
      date,
      description:
        mapping.description >= 0 ? String(row[mapping.description] ?? "").trim() : "",
      reference:
        mapping.reference >= 0 ? String(row[mapping.reference] ?? "").trim() : "",
      amount: Math.round(amount * 100) / 100,
    });
  }

  return { lines, skipped };
}
