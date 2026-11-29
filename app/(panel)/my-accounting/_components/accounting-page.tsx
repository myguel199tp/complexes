"use client";

import { Tabs } from "@/app/components/ui/form";
import { ui } from "@/app/(panel)/my-b2b/_components/b2b-ui";
import ExportTab from "./export-tab";
import PeriodsTab from "./periods-tab";
import AccountsTab from "./accounts-tab";
import ReconciliationTab from "./reconciliation/reconciliation-tab";
import BudgetTab from "./budget/budget-tab";
import CertificatesTab from "./certificates-tab";
import AssemblyReportTab from "./assembly-report-tab";

/**
 * Contabilidad del conjunto: lo que el contador necesita para llevar los
 * libros sin pedir papeles. Exporte del mes, cierre de meses y plan de
 * cuentas. La abren el contador y la administración.
 */
export default function AccountingPage() {
  return (
    <div className="flex w-full flex-col p-4">
      <header>
        <h1 className={`text-xl font-bold sm:text-2xl ${ui.title}`}>Contabilidad</h1>
        <p className={`mt-1 max-w-3xl text-sm ${ui.muted}`}>
          Descarga el mes para tu programa contable, concilia el extracto del
          banco, compara el presupuesto con lo ejecutado, expide los
          certificados de retención, prepara el informe para la asamblea,
          cierra los meses que ya llevaste a los libros y asigna las cuentas de
          cada concepto.
        </p>
      </header>

      <div className="w-full pt-4">
        <Tabs
          defaultActiveIndex={0}
          scrollable
          tabs={[
            { label: "Exportar mes", children: <ExportTab /> },
            { label: "Conciliación bancaria", children: <ReconciliationTab /> },
            { label: "Presupuesto", children: <BudgetTab /> },
            { label: "Certificados de retención", children: <CertificatesTab /> },
            { label: "Informe a la asamblea", children: <AssemblyReportTab /> },
            { label: "Cierre de meses", children: <PeriodsTab /> },
            { label: "Plan de cuentas", children: <AccountsTab /> },
          ]}
        />
      </div>
    </div>
  );
}
