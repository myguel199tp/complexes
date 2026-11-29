export interface ExpenseResponse {
  id: string;
  concept: string;
  amount: string;
  /** Nulo hasta que se marca como pagado. */
  paymentDate: string | null;
  period: string;
  observations?: string;

  /**
   * Aprobación antes del pago. Nulo cuando no hace falta: el conjunto no tiene
   * quién apruebe, el gasto entró ya pagado (B2B) o es anterior al cambio.
   */
  approvalStatus?: "pending" | "approved" | "rejected" | null;
  reviewComment?: string | null;
  reviewedAt?: string | null;
  reviewedByName?: string | null;

  /** Cuándo se marcó como pagado; solo lo pagado cuenta en los informes. */
  paidAt?: string | null;
  paidByName?: string | null;
  hasFile?: boolean;
  hasReceipt?: boolean;
  /** Pagado con la caja menor: entró pagado y sin aprobación. */
  pettyCash?: boolean;

  category: {
    id: string;
    name: string;
  };

  // Datos de la factura, para contabilidad. Todos opcionales.
  supplierId?: string | null;
  supplier?: ExpenseSupplier | null;
  invoiceNumber?: string | null;
  /** `YYYY-MM-DD`. */
  invoiceDate?: string | null;
  invoiceCufe?: string | null;
  /** Los montos llegan como texto (columna decimal). */
  taxBase?: string | null;
  vatAmount?: string | null;
  withholdingTax?: string | null;
  withholdingConcept?: string | null;
  withholdingVat?: string | null;
  withholdingIca?: string | null;
  accountingUpdatedAt?: string | null;
}

export type SupplierDocumentType = "NIT" | "CC" | "CE" | "PAS" | "OTRO";

/** Proveedor del conjunto. */
export interface ExpenseSupplier {
  id: string;
  name: string;
  documentType: SupplierDocumentType;
  documentNumber: string;
  verificationDigit: string | null;
  email: string | null;
  phone: string | null;
  active: boolean;
}

/** Lo que se manda a `PATCH /expenses/:id/accounting`; `null` borra. */
export interface ExpenseAccountingRequest {
  supplierId: string | null;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  invoiceCufe: string | null;
  taxBase: number | null;
  vatAmount: number | null;
  withholdingTax: number | null;
  withholdingConcept: string | null;
  withholdingVat: number | null;
  withholdingIca: number | null;
}

/** Lo que devuelve la lectura del XML de una factura electrónica. */
export interface InvoiceXmlReading {
  supplier: ExpenseSupplier;
  supplierCreated: boolean;
  invoiceNumber: string;
  invoiceDate: string | null;
  invoiceCufe: string | null;
  currency: string | null;
  taxBase: number | null;
  vatAmount: number;
  otherTaxes: number;
  total: number | null;
  withholdingTax: number | null;
  withholdingVat: number | null;
  withholdingIca: number | null;
  customerDocument: string | null;
  customerMatches: boolean | null;
  duplicate: { id: string; concept: string } | null;
  warnings: string[];
}
