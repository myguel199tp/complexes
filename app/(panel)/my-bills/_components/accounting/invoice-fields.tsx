"use client";

import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FaFileCode } from "react-icons/fa";
import { useConjuntoStore } from "@/app/(sets)/ensemble/components/use-store";
import { ExpenseAccountingServices } from "../../services/expenseAccountingServices";
import {
  ExpenseAccountingRequest,
  ExpenseResponse,
  ExpenseSupplier,
  SupplierDocumentType,
} from "../../services/response/expenseResponse";

/**
 * Datos de la factura de un gasto: proveedor, número, fecha, base, IVA y
 * retenciones. Se usa al registrar el gasto (administración) y en la ventana
 * donde la administración o el contador los completan después.
 *
 * Va siempre dentro de una tarjeta o un modal blancos, así que usa colores
 * para fondo claro en los dos temas.
 */

export interface InvoiceFormValues {
  supplierId: string;
  invoiceNumber: string;
  invoiceDate: string;
  invoiceCufe: string;
  taxBase: string;
  vatAmount: string;
  withholdingTax: string;
  withholdingConcept: string;
  withholdingVat: string;
  withholdingIca: string;
}

export const EMPTY_INVOICE: InvoiceFormValues = {
  supplierId: "",
  invoiceNumber: "",
  invoiceDate: "",
  invoiceCufe: "",
  taxBase: "",
  vatAmount: "",
  withholdingTax: "",
  withholdingConcept: "",
  withholdingVat: "",
  withholdingIca: "",
};

type MoneyKey =
  | "taxBase"
  | "vatAmount"
  | "withholdingTax"
  | "withholdingVat"
  | "withholdingIca";

/** Lo que ya tiene el gasto, para editarlo. */
export function invoiceValuesFrom(expense: ExpenseResponse): InvoiceFormValues {
  const money = (value?: string | null) =>
    value === null || value === undefined || value === ""
      ? ""
      : String(Number(value));

  return {
    supplierId: expense.supplierId ?? "",
    invoiceNumber: expense.invoiceNumber ?? "",
    invoiceDate: expense.invoiceDate?.slice(0, 10) ?? "",
    invoiceCufe: expense.invoiceCufe ?? "",
    taxBase: money(expense.taxBase),
    vatAmount: money(expense.vatAmount),
    withholdingTax: money(expense.withholdingTax),
    withholdingConcept: expense.withholdingConcept ?? "",
    withholdingVat: money(expense.withholdingVat),
    withholdingIca: money(expense.withholdingIca),
  };
}

const toNumber = (value: string) =>
  value.trim() === "" ? null : Number(value);

/** Para `PATCH /accounting`: todo va, y lo vacío como null para borrarlo. */
export function invoicePayload(values: InvoiceFormValues): ExpenseAccountingRequest {
  const text = (value: string) => value.trim() || null;

  return {
    supplierId: text(values.supplierId),
    invoiceNumber: text(values.invoiceNumber),
    invoiceDate: text(values.invoiceDate),
    invoiceCufe: text(values.invoiceCufe),
    taxBase: toNumber(values.taxBase),
    vatAmount: toNumber(values.vatAmount),
    withholdingTax: toNumber(values.withholdingTax),
    withholdingConcept: text(values.withholdingConcept),
    withholdingVat: toNumber(values.withholdingVat),
    withholdingIca: toNumber(values.withholdingIca),
  };
}

/** Para el registro (multipart): solo lo que tiene valor. */
export function appendInvoice(form: FormData, values: InvoiceFormValues) {
  for (const [key, value] of Object.entries(values)) {
    if (value.trim() !== "") form.append(key, value.trim());
  }
}

export const hasInvoiceData = (values: InvoiceFormValues) =>
  Object.values(values).some((value) => value.trim() !== "");

const money = (value: number) =>
  value.toLocaleString("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  });

export const supplierDocument = (supplier: ExpenseSupplier) =>
  `${supplier.documentType} ${supplier.documentNumber}${
    supplier.verificationDigit ? `-${supplier.verificationDigit}` : ""
  }`;

const WITHHOLDING_CONCEPTS = [
  "Servicios",
  "Compras",
  "Honorarios",
  "Arrendamientos",
  "Transporte",
  "Otros",
];

const DOCUMENT_TYPES: { value: SupplierDocumentType; label: string }[] = [
  { value: "NIT", label: "NIT" },
  { value: "CC", label: "Cédula" },
  { value: "CE", label: "Cédula de extranjería" },
  { value: "PAS", label: "Pasaporte" },
  { value: "OTRO", label: "Otro" },
];

const input =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 [color-scheme:light]";
const label = "flex flex-col gap-1 text-xs font-medium text-slate-600";

export const SUPPLIERS_KEY = "expense-suppliers";

export function useSuppliersQuery() {
  const conjuntoId = useConjuntoStore((state) => state.conjuntoId) ?? "";

  return useQuery({
    queryKey: [SUPPLIERS_KEY, conjuntoId],
    queryFn: () => ExpenseAccountingServices.listSuppliers(),
    enabled: !!conjuntoId,
  });
}

/** Alta rápida de un proveedor sin salir del gasto. */
function NewSupplierForm({
  onCreated,
  onCancel,
}: {
  onCreated: (supplier: ExpenseSupplier) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [documentType, setDocumentType] = useState<SupplierDocumentType>("NIT");
  const [documentNumber, setDocumentNumber] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!name.trim() || !documentNumber.trim()) {
      setError("Escribe el nombre y el documento");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const supplier = await ExpenseAccountingServices.createSupplier({
        name: name.trim(),
        documentType,
        documentNumber: documentNumber.trim(),
      });
      onCreated(supplier);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className="text-xs font-semibold text-slate-700">Nuevo proveedor</p>
      <input
        className={input}
        placeholder="Nombre o razón social"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[150px_1fr]">
        <select
          className={input}
          value={documentType}
          onChange={(e) => setDocumentType(e.target.value as SupplierDocumentType)}
        >
          {DOCUMENT_TYPES.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </select>
        <input
          className={input}
          placeholder={documentType === "NIT" ? "900.123.456-7" : "Número"}
          value={documentNumber}
          onChange={(e) => setDocumentNumber(e.target.value)}
        />
      </div>
      {documentType === "NIT" && (
        <p className="text-xs text-slate-500">
          Si no escribes el dígito de verificación, se calcula solo.
        </p>
      )}
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-white"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="rounded-md bg-cyan-600 px-3 py-1 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
        >
          {saving ? "Guardando…" : "Agregar proveedor"}
        </button>
      </div>
    </div>
  );
}

export default function InvoiceFields({
  values,
  onChange,
  amount,
  onTotalRead,
}: {
  values: InvoiceFormValues;
  onChange: (values: InvoiceFormValues) => void;
  /** Total del gasto, para mostrar cuánto se le paga al proveedor. */
  amount?: number | null;
  /** El total que trae el XML, por si el gasto aún no tiene valor. */
  onTotalRead?: (total: number) => void;
}) {
  const queryClient = useQueryClient();
  const conjuntoId = useConjuntoStore((state) => state.conjuntoId) ?? "";
  const { data: suppliers = [] } = useSuppliersQuery();
  const [creating, setCreating] = useState(false);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [readOk, setReadOk] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = (key: keyof InvoiceFormValues) => (value: string) =>
    onChange({ ...values, [key]: value });

  const refreshSuppliers = () =>
    queryClient.invalidateQueries({ queryKey: [SUPPLIERS_KEY, conjuntoId] });

  const readXml = async (file: File) => {
    setReading(true);
    setReadError(null);
    setWarnings([]);
    setReadOk(null);

    try {
      const data = await ExpenseAccountingServices.readInvoiceXml(file);
      const numberOrKeep = (next: number | null, current: string) =>
        next === null || next === undefined ? current : String(next);

      onChange({
        ...values,
        supplierId: data.supplier.id,
        invoiceNumber: data.invoiceNumber,
        invoiceDate: data.invoiceDate ?? values.invoiceDate,
        invoiceCufe: data.invoiceCufe ?? "",
        taxBase: numberOrKeep(data.taxBase, values.taxBase),
        vatAmount: String(data.vatAmount ?? 0),
        withholdingTax: numberOrKeep(data.withholdingTax, values.withholdingTax),
        withholdingVat: numberOrKeep(data.withholdingVat, values.withholdingVat),
        withholdingIca: numberOrKeep(data.withholdingIca, values.withholdingIca),
      });

      if (data.total !== null) onTotalRead?.(data.total);

      setWarnings(data.warnings);
      setReadOk(
        `Factura ${data.invoiceNumber} de ${data.supplier.name}${
          data.supplierCreated ? " (proveedor nuevo)" : ""
        }${data.total !== null ? ` por ${money(data.total)}` : ""}. Revisa las retenciones antes de guardar.`,
      );
      await refreshSuppliers();
    } catch (err) {
      setReadError(err instanceof Error ? err.message : "No se pudo leer la factura");
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const total = amount && Number.isFinite(amount) ? amount : null;
  const withheld = [
    values.withholdingTax,
    values.withholdingVat,
    values.withholdingIca,
  ].reduce((sum, value) => sum + (Number(value) || 0), 0);
  const baseAndVat =
    values.taxBase.trim() !== ""
      ? (Number(values.taxBase) || 0) + (Number(values.vatAmount) || 0)
      : null;

  const moneyInput = (key: MoneyKey, text: string) => (
    <label className={label}>
      {text}
      <input
        className={input}
        type="number"
        min={0}
        step="0.01"
        inputMode="decimal"
        value={values[key]}
        onChange={(e) => set(key)(e.target.value)}
      />
    </label>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 rounded-lg border border-dashed border-cyan-300 bg-cyan-50 p-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-700">
          ¿Tienes la factura electrónica? Sube el <strong>.xml</strong> que
          viene en el ZIP del proveedor y se llenan estos datos solos.
        </p>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={reading}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-cyan-600 px-3 py-2 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
        >
          <FaFileCode />
          {reading ? "Leyendo…" : "Leer XML de la factura"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".xml,text/xml,application/xml"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) readXml(file);
          }}
        />
      </div>

      {readOk && <p className="text-xs text-green-700">{readOk}</p>}
      {readError && <p className="text-xs text-red-600">{readError}</p>}
      {warnings.length > 0 && (
        <ul className="list-disc space-y-1 rounded-lg border border-amber-200 bg-amber-50 py-2 pl-6 pr-3 text-xs text-amber-800">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-1">
        <div className="flex items-end gap-2">
          <label className={`${label} flex-1`}>
            Proveedor
            <select
              className={input}
              value={values.supplierId}
              onChange={(e) => set("supplierId")(e.target.value)}
            >
              <option value="">Sin proveedor</option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name} · {supplierDocument(supplier)}
                </option>
              ))}
            </select>
          </label>
          {!creating && (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              + Nuevo
            </button>
          )}
        </div>
        {creating && (
          <NewSupplierForm
            onCancel={() => setCreating(false)}
            onCreated={async (supplier) => {
              setCreating(false);
              await refreshSuppliers();
              set("supplierId")(supplier.id);
            }}
          />
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className={label}>
          Número de factura
          <input
            className={input}
            value={values.invoiceNumber}
            maxLength={60}
            onChange={(e) => set("invoiceNumber")(e.target.value)}
          />
        </label>
        <label className={label}>
          Fecha de la factura
          <input
            className={input}
            type="date"
            value={values.invoiceDate}
            max={new Date().toLocaleDateString("en-CA")}
            onChange={(e) => set("invoiceDate")(e.target.value)}
          />
        </label>
        {moneyInput("taxBase", "Base (subtotal antes de impuestos)")}
        {moneyInput("vatAmount", "IVA")}
        {moneyInput("withholdingTax", "Retención en la fuente")}
        <label className={label}>
          Concepto de la retención
          <input
            className={input}
            list="withholding-concepts"
            maxLength={60}
            placeholder="Servicios, compras, honorarios…"
            value={values.withholdingConcept}
            onChange={(e) => set("withholdingConcept")(e.target.value)}
          />
          <datalist id="withholding-concepts">
            {WITHHOLDING_CONCEPTS.map((concept) => (
              <option key={concept} value={concept} />
            ))}
          </datalist>
        </label>
        {moneyInput("withholdingVat", "Retención de IVA")}
        {moneyInput("withholdingIca", "Retención de ICA")}
      </div>

      {values.invoiceCufe && (
        <p className="break-all text-[11px] text-slate-500">
          CUFE: {values.invoiceCufe}
        </p>
      )}

      {total !== null && (
        <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
          <p>
            Total del gasto: <strong>{money(total)}</strong>
            {withheld > 0 && (
              <>
                {" "}
                · retenciones {money(withheld)} · al proveedor se le paga{" "}
                <strong>{money(total - withheld)}</strong>
              </>
            )}
          </p>
          {baseAndVat !== null && Math.abs(baseAndVat - total) > 1 && (
            <p className="mt-1 text-amber-700">
              La base más el IVA suman {money(baseAndVat)}
              {baseAndVat > total
                ? ": es más que el total, revisa los valores."
                : ". La diferencia puede ser impuesto al consumo u otros cargos."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
