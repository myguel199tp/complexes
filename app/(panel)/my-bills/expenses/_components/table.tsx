"use client";

import React, { useState } from "react";
import { Table } from "@/app/components/ui/table";
import { IoSearchCircle } from "react-icons/io5";
import { useInfoExpenseQuery } from "./expense-query";
import MessageNotData from "@/app/components/messageNotData";
import { ExpenseResponse } from "../../services/response/expenseResponse";
import ApprovalStatusCell from "./approval-status-cell";
import PaymentCell from "./payment-cell";
import { InputField } from "@/app/components/ui/form";
import { FaFilePdf } from "react-icons/fa";
import { useOpenExpenseFile } from "@/app/(panel)/my-expense-approvals/_components/use-expense-approvals";
import AccountingModal from "../../_components/accounting/accounting-modal";
import { supplierDocument } from "../../_components/accounting/invoice-fields";

/**
 * Proveedor y factura del gasto, con el botón para completarlos. Lo pagado
 * sin factura se marca: es lo primero que el contador tiene que pedir.
 */
function InvoiceCell({
  expense,
  onEdit,
}: {
  expense: ExpenseResponse;
  onEdit: () => void;
}) {
  const hasInvoice = !!expense.invoiceNumber || !!expense.supplier;

  return (
    <div className="flex flex-col gap-1 text-xs">
      {expense.supplier && (
        <span className="font-medium text-gray-800 dark:text-gray-100">
          {expense.supplier.name}
          <span className="block font-normal text-gray-500 dark:text-gray-400">
            {supplierDocument(expense.supplier)}
          </span>
        </span>
      )}
      {expense.invoiceNumber && (
        <span className="text-gray-600 dark:text-gray-300">
          Fact. {expense.invoiceNumber}
          {expense.invoiceDate &&
            ` · ${new Date(`${expense.invoiceDate.slice(0, 10)}T12:00:00`).toLocaleDateString("es-CO")}`}
        </span>
      )}
      {!hasInvoice && expense.paidAt && (
        <span className="w-fit rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
          Pagado sin datos de factura
        </span>
      )}
      <button
        type="button"
        onClick={onEdit}
        className="w-fit font-medium text-cyan-700 hover:underline dark:text-cyan-300"
      >
        {hasInvoice ? "Ver o corregir" : "Completar factura"}
      </button>
    </div>
  );
}

export default function Tables() {
  const { data = [], error } = useInfoExpenseQuery();
  const openFile = useOpenExpenseFile();
  const [editing, setEditing] = useState<ExpenseResponse | null>(null);

  const [filterText, setFilterText] = useState("");
  const [expandedRows, setExpandedRows] = useState<Record<number, boolean>>({});

  const toggleExpand = (index: number) => {
    setExpandedRows((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  if (error) return <div className="text-red-500">{String(error)}</div>;

  const headers = [
    "Concepto",
    "Monto",
    "Factura",
    "Periodo",
    "Observaciones",
    "Aprobación",
    "Pago",
  ];

  const filteredRows = data
    .filter((expense: ExpenseResponse) => {
      const filterLower = filterText.toLowerCase();

      return (
        expense.concept?.toLowerCase().includes(filterLower) ||
        expense.amount?.toLowerCase().includes(filterLower) ||
        expense.supplier?.name.toLowerCase().includes(filterLower) ||
        expense.supplier?.documentNumber.includes(filterLower) ||
        expense.invoiceNumber?.toLowerCase().includes(filterLower) ||
        expense.paymentDate?.toLowerCase().includes(filterLower) ||
        expense.period?.toLowerCase().includes(filterLower) ||
        expense.observations?.toLowerCase().includes(filterLower)
      );
    })
    .map((expense: ExpenseResponse, index: number) => [
      /*
        La categoría y la factura van con el concepto: la tabla solo enlazaba el
        comprobante de pago, y la factura es lo que se causa en contabilidad.
      */
      <div key={`${expense.id}-concept`} className="flex flex-col gap-1">
        <span>{expense.concept || ""}</span>
        {expense.category?.name && (
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {expense.category.name}
          </span>
        )}
        {expense.hasFile && (
          <button
            type="button"
            onClick={() => openFile(expense.id, "file")}
            className="inline-flex w-fit items-center gap-1 text-xs font-medium text-cyan-700 hover:underline dark:text-cyan-300"
          >
            <FaFilePdf /> Soporte PDF
          </button>
        )}
      </div>,
      expense.amount || "",
      <InvoiceCell
        key={`${expense.id}-invoice`}
        expense={expense}
        onEdit={() => setEditing(expense)}
      />,
      expense.period || "",

      <div key={expense.id} className="text-sm text-gray-700">
        <span className={!expandedRows[index] ? "line-clamp-3" : ""}>
          {expense.observations || ""}
        </span>

        {expense.observations && expense.observations.length > 100 && (
          <button
            onClick={() => toggleExpand(index)}
            className="ml-2 text-blue-600 hover:underline font-medium"
          >
            {!expandedRows[index] ? "Ver más" : "Ver menos"}
          </button>
        )}
      </div>,

      <ApprovalStatusCell key={`${expense.id}-approval`} expense={expense} />,

      <PaymentCell key={`${expense.id}-payment`} expense={expense} />,
    ]);

  const cellClasses = filteredRows.map(() =>
    headers.map(() => "bg-white text-gray-700"),
  );

  return (
    <div className="w-full p-4">
      <div className="flex gap-4 mt-4 w-full">
        <InputField
          regexType="safeChars"
          placeholder="Buscar gasto..."
          helpText="Buscar gasto"
          prefixElement={<IoSearchCircle size={15} />}
          value={filterText}
          sizeHelp="sm"
          onChange={(e) => setFilterText(e.target.value)}
          className="pl-10 pr-4 py-2 w-full"
        />
      </div>

      {filteredRows.length > 0 ? (
        <Table
          headers={headers}
          rows={filteredRows}
          cellClasses={cellClasses}
          columnWidths={["14%", "9%", "16%", "8%", "17%", "17%", "19%"]}
        />
      ) : (
        <div className="text-center py-10 text-gray-500">
          <MessageNotData />
        </div>
      )}

      {editing && (
        <AccountingModal
          key={editing.id}
          expense={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
