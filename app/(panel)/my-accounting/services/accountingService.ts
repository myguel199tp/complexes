import { fetchWithAuth } from "@/app/helpers/fetchWithAuth";
import { backendError } from "@/app/helpers/backendError";
import { useConjuntoStore } from "@/app/(sets)/ensemble/components/use-store";

const API = `${process.env.NEXT_PUBLIC_API_URL}/api/accounting`;

const headers = (json = false) => ({
  "x-conjunto-id": useConjuntoStore.getState().conjuntoId || "",
  ...(json ? { "Content-Type": "application/json" } : {}),
});

async function request<T>(
  path: string,
  fallback: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetchWithAuth(`${API}${path}`, init);
  if (!res.ok) throw await backendError(res, fallback);
  return res.json();
}

export type SheetRow = Record<string, string | number | null>;

export interface AccountingExport {
  period: string;
  label: string;
  conjunto: { name: string; nit: string };
  generatedAt: string;
  closed: { at: string; byName: string | null } | null;
  totals: {
    recaudo: number;
    causado: number;
    gastos: number;
    pagado: number;
    debitos: number;
    creditos: number;
  };
  warnings: string[];
  missingAccounts: string[];
  sheets: {
    recaudo: SheetRow[];
    causacion: SheetRow[];
    gastos: SheetRow[];
    pagosGastos: SheetRow[];
    movimientos: SheetRow[];
  };
}

export interface PeriodEvent {
  action: "closed" | "reopened";
  at: string;
  byId: string;
  byName: string | null;
  reason?: string | null;
}

export interface AccountingPeriodRow {
  period: string;
  label: string;
  status: "open" | "closed";
  closedAt: string | null;
  closedByName: string | null;
  lastEvent: PeriodEvent | null;
  history: PeriodEvent[];
}

export type AccountKind = "expense_category" | "income_type" | "fixed";

export interface AccountEntry {
  kind: AccountKind;
  key: string;
  label: string;
  hint: string;
  accountCode: string;
  accountName: string;
}

export interface AccountsPlan {
  fixed: AccountEntry[];
  incomeTypes: AccountEntry[];
  expenseCategories: AccountEntry[];
}

// ── Conciliación bancaria ────────────────────────────────────────────────

export type MovementKind = "income" | "expense_payment";

export const EXPLANATIONS = [
  "Comisión bancaria",
  "GMF (4 x 1000)",
  "Intereses",
  "Traslado entre cuentas",
  "Otro",
] as const;

export interface ReconciliationCandidate {
  kind: MovementKind;
  key: string;
  ids: string[];
  date: string;
  amount: number;
  references: string[];
  label: string;
  detail: string;
}

export interface MatchedMovement {
  label: string;
  detail: string;
  amount: number;
  date: string;
}

export interface ReconciliationLine {
  id: string;
  date: string;
  description: string;
  reference: string;
  amount: number;
  match?: {
    kind: MovementKind;
    ids: string[];
    auto: boolean;
    at: string;
    byName?: string | null;
  } | null;
  explained?: string | null;
  note?: string | null;
  matched: MatchedMovement[];
}

export interface ReconciliationView {
  id: string;
  period: string;
  label: string;
  bankAccountId: string | null;
  bankAccountLabel: string | null;
  fileName: string | null;
  status: "draft" | "done";
  openingBalance: number | null;
  closingBalance: number | null;
  finishedAt: string | null;
  finishedByName: string | null;
  updatedAt: string;
  updatedByName: string | null;
  staleMatches: number;
  lines: ReconciliationLine[];
  pending: { income: ReconciliationCandidate[]; payments: ReconciliationCandidate[] };
  available: ReconciliationCandidate[];
  exclusions: {
    kind: MovementKind;
    ids: string[];
    note: string | null;
    at: string;
    byName: string | null;
    candidate: MatchedMovement | null;
  }[];
  summary: {
    lines: number;
    bankCredits: number;
    bankDebits: number;
    matchedCredits: number;
    matchedDebits: number;
    explained: number;
    pendingBankCredits: number;
    pendingBankCreditsCount: number;
    pendingBankDebits: number;
    pendingBankDebitsCount: number;
    pendingPlatformIncome: number;
    pendingPlatformIncomeCount: number;
    pendingPlatformPayments: number;
    pendingPlatformPaymentsCount: number;
    balanceCheck: {
      expectedClosing: number;
      closing: number;
      difference: number;
    } | null;
  };
}

export interface ReconciliationList {
  accounts: { id: string; label: string }[];
  reconciliations: {
    id: string;
    bankAccountId: string | null;
    bankAccountLabel: string | null;
    status: "draft" | "done";
    lines: number;
    pending: number;
    updatedAt: string;
  }[];
}

const REC = "/reconciliations";

export const ReconciliationService = {
  list(period: string) {
    return request<ReconciliationList>(
      `${REC}?period=${encodeURIComponent(period)}`,
      "No se pudieron cargar las conciliaciones",
      { headers: headers() },
    );
  },

  get(id: string) {
    return request<ReconciliationView>(`${REC}/${id}`, "No se pudo cargar la conciliación", {
      headers: headers(),
    });
  },

  upload(data: {
    period: string;
    bankAccountId: string | null;
    fileName: string;
    openingBalance: number | null;
    closingBalance: number | null;
    lines: { date: string; description: string; reference: string; amount: number }[];
  }) {
    return request<ReconciliationView>(REC, "No se pudo subir el extracto", {
      method: "POST",
      headers: headers(true),
      body: JSON.stringify({
        ...data,
        bankAccountId: data.bankAccountId || undefined,
        openingBalance: data.openingBalance ?? undefined,
        closingBalance: data.closingBalance ?? undefined,
      }),
    });
  },

  rematch(id: string) {
    return request<ReconciliationView & { matched: number }>(
      `${REC}/${id}/rematch`,
      "No se pudo volver a cruzar",
      { method: "POST", headers: headers() },
    );
  },

  resolveLine(
    id: string,
    lineId: string,
    data: { ids?: string[] | null; explained?: string | null; note?: string | null },
  ) {
    return request<ReconciliationView>(
      `${REC}/${id}/lines/${lineId}`,
      "No se pudo guardar la línea",
      { method: "PATCH", headers: headers(true), body: JSON.stringify(data) },
    );
  },

  exclude(id: string, kind: MovementKind, ids: string[], note: string | null) {
    return request<ReconciliationView>(`${REC}/${id}/exclusions`, "No se pudo marcar", {
      method: "POST",
      headers: headers(true),
      body: JSON.stringify({ kind, ids, note }),
    });
  },

  include(id: string, kind: MovementKind, ids: string[]) {
    return request<ReconciliationView>(
      `${REC}/${id}/exclusions/remove`,
      "No se pudo devolver",
      { method: "POST", headers: headers(true), body: JSON.stringify({ kind, ids }) },
    );
  },

  finish(id: string) {
    return request<ReconciliationView>(`${REC}/${id}/finish`, "No se pudo terminar", {
      method: "POST",
      headers: headers(),
    });
  },

  reopen(id: string) {
    return request<ReconciliationView>(`${REC}/${id}/reopen`, "No se pudo abrir", {
      method: "POST",
      headers: headers(),
    });
  },

  remove(id: string) {
    return request<{ deleted: boolean }>(`${REC}/${id}`, "No se pudo borrar", {
      method: "DELETE",
      headers: headers(),
    });
  },
};

// ── Presupuesto ──────────────────────────────────────────────────────────

export type BudgetLineKind = "income" | "expense" | "contingency";

export interface BudgetLine {
  kind: BudgetLineKind;
  key: string;
  label: string;
  /** Enero a diciembre. */
  months: number[];
}

export interface BudgetEvent {
  action: "approved" | "reopened";
  at: string;
  byName: string | null;
  note?: string | null;
}

export interface BudgetRecord {
  id: string;
  year: number;
  status: "draft" | "approved";
  lines: BudgetLine[];
  approvedAt: string | null;
  approvalNote: string | null;
  history: BudgetEvent[];
  updatedAt: string;
  updatedByName: string | null;
}

export interface BudgetResponse {
  budget: BudgetRecord | null;
  options: {
    income: { key: string; label: string }[];
    expense: { key: string; label: string }[];
    contingency: { key: string; label: string };
  };
}

export interface ExecutionRow {
  kind: BudgetLineKind;
  key: string;
  label: string;
  unbudgeted: boolean;
  annualBudget: number;
  budgeted: number;
  executed: number | null;
  collected: number | null;
  variance: number | null;
  percent: number | null;
  months: { budget: number; executed: number | null }[];
}

export interface BudgetExecution {
  year: number;
  upto: number;
  budget: {
    status: "draft" | "approved";
    approvedAt: string | null;
    approvalNote: string | null;
    updatedAt: string;
    updatedByName: string | null;
  } | null;
  income: ExecutionRow[];
  expense: ExecutionRow[];
  contingency: ExecutionRow | null;
  totals: {
    income: { annualBudget: number; budgeted: number; executed: number; collected: number; percent: number | null };
    expense: { annualBudget: number; budgeted: number; executed: number; percent: number | null };
    result: { annualBudget: number; budgeted: number; executed: number };
  };
  contingencyCheck: { annual: number; percent: number | null; ok: boolean } | null;
  warnings: string[];
}

const BUD = "/budgets";

export const BudgetService = {
  get(year: number) {
    return request<BudgetResponse>(`${BUD}/${year}`, "No se pudo cargar el presupuesto", {
      headers: headers(),
    });
  },

  save(year: number, lines: Pick<BudgetLine, "kind" | "key" | "months">[]) {
    return request<BudgetRecord>(`${BUD}/${year}`, "No se pudo guardar el presupuesto", {
      method: "PUT",
      headers: headers(true),
      body: JSON.stringify({ lines }),
    });
  },

  approve(year: number, approvedAt: string, note: string | null) {
    return request<BudgetRecord>(`${BUD}/${year}/approve`, "No se pudo aprobar", {
      method: "POST",
      headers: headers(true),
      body: JSON.stringify({ approvedAt, note }),
    });
  },

  reopen(year: number, reason: string) {
    return request<BudgetRecord>(`${BUD}/${year}/reopen`, "No se pudo reabrir", {
      method: "POST",
      headers: headers(true),
      body: JSON.stringify({ reason }),
    });
  },

  execution(year: number, upto?: number) {
    return request<BudgetExecution>(
      `${BUD}/${year}/execution${upto ? `?upto=${upto}` : ""}`,
      "No se pudo calcular la ejecución",
      { headers: headers() },
    );
  },

  suggest(year: number, source: "budget" | "execution", increasePercent: number) {
    return request<{ lines: BudgetLine[] }>(`${BUD}/${year}/suggest`, "No se pudo armar la propuesta", {
      method: "POST",
      headers: headers(true),
      body: JSON.stringify({ source, increasePercent }),
    });
  },
};

export const AccountingService = {
  export(period: string) {
    return request<AccountingExport>(
      `/export?period=${encodeURIComponent(period)}`,
      "No se pudo armar el exporte del mes",
      { headers: headers() },
    );
  },

  periods() {
    return request<AccountingPeriodRow[]>(
      "/periods",
      "No se pudieron cargar los meses",
      { headers: headers() },
    );
  },

  close(period: string) {
    return request(`/periods/${period}/close`, "No se pudo cerrar el mes", {
      method: "POST",
      headers: headers(),
    });
  },

  reopen(period: string, reason: string) {
    return request(`/periods/${period}/reopen`, "No se pudo reabrir el mes", {
      method: "POST",
      headers: headers(true),
      body: JSON.stringify({ reason }),
    });
  },

  accounts() {
    return request<AccountsPlan>("/accounts", "No se pudo cargar el plan de cuentas", {
      headers: headers(),
    });
  },

  saveAccounts(
    entries: Pick<AccountEntry, "kind" | "key" | "accountCode" | "accountName">[],
  ) {
    return request<AccountsPlan>("/accounts", "No se pudo guardar el plan de cuentas", {
      method: "PUT",
      headers: headers(true),
      body: JSON.stringify({ entries }),
    });
  },
};

// ─── Certificados de retención e informe a la asamblea ───

/** Baja un PDF del backend (con la sesión) y lo guarda con su nombre. */
async function downloadPdf(path: string, fileName: string, fallback: string, init: RequestInit = {}) {
  const res = await fetchWithAuth(`${API}${path}`, init);
  if (!res.ok) throw await backendError(res, fallback);

  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export interface CertificateRow {
  supplierId: string;
  name: string;
  documentType: string;
  document: string;
  email: string | null;
  base: number;
  withholdingTax: number;
  withholdingVat: number;
  withholdingIca: number;
  total: number;
  concepts: string[];
  months: number;
}

export interface CertificatesList {
  year: number;
  certificates: CertificateRow[];
  totals: {
    suppliers: number;
    withholdingTax: number;
    withholdingVat: number;
    withholdingIca: number;
    total: number;
  };
  warnings: string[];
}

export interface SendCertificatesResult {
  year: number;
  sent: { name: string; email: string }[];
  withoutEmail: string[];
}

const fileSlug = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 40) || "proveedor";

export const CertificatesService = {
  list(year: number) {
    return request<CertificatesList>(
      `/withholding-certificates?year=${year}`,
      "No se pudieron armar los certificados",
      { headers: headers() },
    );
  },

  /** Uno (con proveedor) o todos en un solo PDF. */
  download(year: number, supplier?: { id: string; name: string }) {
    const query = `year=${year}${supplier ? `&supplierId=${supplier.id}` : ""}`;
    return downloadPdf(
      `/withholding-certificates/pdf?${query}`,
      supplier
        ? `certificado-retenciones-${year}-${fileSlug(supplier.name)}.pdf`
        : `certificados-retenciones-${year}.pdf`,
      "No se pudo generar el certificado",
      { headers: headers() },
    );
  },

  send(year: number, supplierIds?: string[]) {
    return request<SendCertificatesResult>(
      "/withholding-certificates/send",
      "No se pudieron enviar los certificados",
      {
        method: "POST",
        headers: headers(true),
        body: JSON.stringify({ year, supplierIds }),
      },
    );
  },
};

export interface ReportTableColumn {
  header: string;
  width: number;
  align?: "left" | "right" | "center";
}

export interface ReportSection {
  key: string;
  title: string;
  paragraphs: string[];
  table?: { columns: ReportTableColumn[]; rows: string[][]; totalRow?: boolean };
}

export interface AssemblyReportPreview {
  year: number;
  upto: number;
  title: string;
  scope: string;
  generatedAt: string;
  highlights: {
    incomeExecuted: number;
    collected: number;
    expenseExecuted: number;
    paidExpenses: number;
    result: number;
    portfolio: number;
    openMonths: number;
  };
  sections: ReportSection[];
}

export const AssemblyReportService = {
  preview(year: number, upto: number) {
    return request<AssemblyReportPreview>(
      `/assembly-report?year=${year}&upto=${upto}`,
      "No se pudo armar el informe",
      { headers: headers() },
    );
  },

  download(year: number, upto: number, notes: string) {
    return downloadPdf(
      "/assembly-report/pdf",
      upto >= 12 ? `informe-asamblea-${year}.pdf` : `informe-asamblea-${year}-hasta-${String(upto).padStart(2, "0")}.pdf`,
      "No se pudo generar el PDF del informe",
      {
        method: "POST",
        headers: headers(true),
        body: JSON.stringify({ year, upto, notes: notes.trim() || undefined }),
      },
    );
  },
};
