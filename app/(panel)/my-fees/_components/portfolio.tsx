"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Modal, Text } from "complexes-next-components";
import { Table } from "@/app/components/ui/table";
import { IoSearchCircle } from "react-icons/io5";
import { CiViewTable } from "react-icons/ci";
import { HeaderAction } from "@/app/components/header";
import { route } from "@/app/_domain/constants/routes";
import { useDebouncedValue } from "@/app/hooks/useDebouncedValue";
import {
  formatResetDate,
  usePortfolioQuery,
  useRemindPortfolioMutation,
  useRemindUnitMutation,
} from "./use-portfolio-query";
import TransferToLegalModal from "./transfer-to-legal-modal";
import type { PortfolioUnit } from "../services/portfolioService";
import { Button, InputField, SelectField } from "@/app/components/ui/form";
import { useFinanceAccess } from "@/app/hooks/useFinanceAccess";

/*
  Las columnas dependen del ancho del contenedor y no del de la pantalla: en
  móvil el sidebar se come casi un tercio, y con `grid-cols-2` fijo un monto de
  ocho cifras se salía de la tarjeta. Con `auto-fit` cada tarjeta mide al menos
  lo que necesita y, si no caben dos, baja a una sola columna.
*/
const SUMMARY_GRID =
  "grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3";
const SUMMARY_CARD = "min-w-0 rounded-lg border bg-white p-3";
const SUMMARY_VALUE = "block break-words text-lg leading-tight sm:text-xl";

const money = (value: number) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
  }).format(value || 0);

/**
 * Tramos de mora sobre los que se arma una gestión de cobro. Son los mismos
 * cortes que devuelve el backend en `aging`.
 */
const AGING_OPTIONS = [
  { label: "Toda la cartera", value: "" },
  { label: "Más de 30 días", value: "31" },
  { label: "Más de 60 días", value: "61" },
  { label: "Más de 90 días", value: "91" },
  { label: "Más de 120 días", value: "121" },
];

/**
 * Cartera del conjunto: quién debe, cuánto y desde hace cuánto.
 *
 * Antes esto no existía como pantalla. La deuda solo se veía dentro del
 * dashboard de residentes, que se traía todas las cuotas del conjunto y las
 * sumaba en el navegador, sin antigüedad y sin forma de actuar sobre ella.
 */
interface PortfolioProps {
  /**
   * Dentro de la pestaña "Cartera" de /my-fees la pantalla ya tiene su propio
   * encabezado; repetir el de aquí dejaba dos títulos y un botón de "volver"
   * que no llevaba a ninguna parte.
   */
  embedded?: boolean;
}

export default function Portfolio({ embedded = false }: PortfolioProps) {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [tower, setTower] = useState("");
  const [minDays, setMinDays] = useState("");

  const debouncedSearch = useDebouncedValue(search, 400);

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      tower: tower || undefined,
      minDaysOverdue: minDays ? Number(minDays) : undefined,
    }),
    [debouncedSearch, tower, minDays],
  );

  const { data, isLoading, error } = usePortfolioQuery(filters);

  const remindUnit = useRemindUnitMutation();
  const remindAll = useRemindPortfolioMutation();

  // El contador ve y exporta la cartera; cobrar y trasladar a jurídico lo
  // decide la administración.
  const { canManage } = useFinanceAccess();

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkNote, setBulkNote] = useState("");

  /** Unidad que se está trasladando a cobro jurídico. */
  const [transferring, setTransferring] = useState<PortfolioUnit | null>(null);

  /**
   * Exportar se resuelve en el navegador con los datos que ya están en
   * pantalla: no hace falta un endpoint aparte ni una librería para armar un
   * CSV, y así lo exportado coincide exactamente con lo que se está viendo.
   */
  const exportCsv = () => {
    if (!data?.units.length) return;

    const headers = [
      "Torre",
      "Apartamento",
      "Residente",
      "Correo",
      "Teléfono",
      "Saldo",
      "Vencido",
      "Mora",
      "Por verificar",
      "Cuotas",
      "Días de la más antigua",
      "Hasta 30",
      "31-60",
      "61-90",
      "91-120",
      "+120",
      "Cobro jurídico",
    ];

    // Las comillas dobles dentro de un campo se escapan duplicándolas.
    const escape = (value: unknown) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;

    const rows = data.units.map((unit) =>
      [
        unit.tower,
        unit.apartment,
        unit.resident,
        unit.email,
        unit.phone,
        unit.outstanding,
        unit.overdue,
        unit.mora,
        unit.inReview,
        unit.feesCount,
        unit.daysOverdue,
        unit.aging.current,
        unit.aging.days30,
        unit.aging.days60,
        unit.aging.days90,
        unit.aging.days90plus,
        unit.legalCase
          ? unit.legalCase.statusLabel
          : unit.legalCandidate
            ? "Candidata"
            : "",
      ]
        .map(escape)
        .join(";"),
    );

    // El BOM hace que Excel en español abra el archivo como UTF-8 y no parta
    // las tildes.
    const csv = `﻿${headers.map(escape).join(";")}\n${rows.join("\n")}`;

    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8;" }),
    );

    const link = document.createElement("a");
    link.href = url;
    link.download = `cartera-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();

    URL.revokeObjectURL(url);
  };

  /*
    Cupo de cobros por unidad al mes (Platino 2, Oro 1). Cada cobro sale por
    correo y notificación; agotado, la unidad no se puede volver a cobrar
    hasta el mes siguiente.
  */
  const reminderLimit = data?.reminders?.limit ?? 0;
  const resetLabel = data?.reminders?.resetsAt
    ? formatResetDate(data.reminders.resetsAt)
    : "";

  const remindersLeft = (unit: PortfolioUnit) =>
    Math.max(0, reminderLimit - (unit.remindersUsed ?? 0));

  /** Unidades del filtro actual a las que el masivo sí les enviaría. */
  const bulkTargets = (data?.units ?? []).filter(
    (unit) => unit.outstanding > 0 && remindersLeft(unit) > 0,
  ).length;

  const headers = [
    "Unidad",
    "Residente",
    "Saldo",
    "Vencido",
    "Mora",
    "Antigüedad",
    "Cuotas",
    "Por verificar",
    "Jurídica",
    ...(canManage ? ["Acciones"] : []),
  ];

  const rows = (data?.units ?? []).map((unit: PortfolioUnit) => [
    [unit.tower, unit.apartment].filter(Boolean).join(" - ") || "-",

    unit.resident,

    money(unit.outstanding),

    money(unit.overdue),

    money(unit.mora),

    /*
      La antigüedad es lo que decide a quién se cobra primero y a quién se
      traslada. Se marca en rojo a partir de 90 días, que es el corte habitual.
    */
    <span
      key={`age-${unit.relationId}`}
      className={
        unit.daysOverdue > 90
          ? "font-bold text-red-600"
          : unit.daysOverdue > 60
            ? "font-semibold text-orange-600"
            : "text-gray-700"
      }
    >
      {unit.daysOverdue > 0 ? `${unit.daysOverdue} días` : "Al día"}
    </span>,

    unit.feesCount,

    unit.inReview > 0 ? money(unit.inReview) : "-",

    /*
      Estado de cobro jurídico. La unidad ya trasladada muestra su etapa; la que
      supera el corte del conjunto se marca como candidata, que es solo una
      sugerencia: trasladar siempre lo decide una persona.
    */
    unit.legalCase ? (
      <span
        key={`legal-${unit.relationId}`}
        className="inline-block rounded-full bg-red-100 px-2 py-1 text-xs font-semibold text-red-700"
      >
        {unit.legalCase.statusLabel}
      </span>
    ) : unit.legalCandidate ? (
      <span
        key={`legal-${unit.relationId}`}
        className="inline-block rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-700"
      >
        Candidata
      </span>
    ) : (
      "-"
    ),

    ...(canManage ? [
    <div key={`actions-${unit.relationId}`} className="flex flex-wrap gap-1">
      {remindersLeft(unit) > 0 ? (
        <button
          onClick={() => remindUnit.mutate({ relationId: unit.relationId })}
          disabled={remindUnit.isPending || unit.outstanding <= 0}
          title={`Envía el cobro por correo y notificación. Quedan ${remindersLeft(unit)} de ${reminderLimit} este mes.`}
          className="rounded bg-cyan-600 px-3 py-1 text-sm text-white hover:bg-cyan-700 disabled:opacity-50"
        >
          Cobrar ({remindersLeft(unit)}/{reminderLimit})
        </button>
      ) : (
        <button
          disabled
          title={`Ya se usaron los cobros de este mes para esta unidad. Se renueva el ${resetLabel}.`}
          className="cursor-not-allowed rounded bg-gray-200 px-3 py-1 text-sm text-gray-600"
        >
          Sin cupo · {resetLabel}
        </button>
      )}

      {/*
        Una unidad con caso abierto no se puede volver a trasladar: solo cabe un
        expediente vivo por unidad, y el backend lo rechaza. Se muestra el
        acceso al expediente en su lugar.
      */}
      {unit.legalCase ? (
        <button
          onClick={() => router.push(route.feesLegal)}
          className="rounded border border-red-300 px-3 py-1 text-sm text-red-700 hover:bg-red-50"
        >
          Ver caso
        </button>
      ) : (
        <button
          onClick={() => setTransferring(unit)}
          className="rounded border border-gray-300 px-3 py-1 text-sm text-gray-700 hover:border-red-400 hover:text-red-700"
        >
          Trasladar
        </button>
      )}
    </div>,
    ] : []),
  ]);

  const cellClasses = rows.map(() =>
    headers.map(() => "bg-white text-gray-700"),
  );

  const summary = data?.summary;

  return (
    <div className={`flex w-full flex-col ${embedded ? "" : "p-4"}`}>
      {!embedded && (
        <HeaderAction
          title="Cartera del conjunto"
          tooltip="Volver a cuotas"
          onClick={() => router.push(route.myfees)}
          icon={<CiViewTable color="white" size={34} />}
          idicative="Volver a cuotas"
        />
      )}

      {error && (
        <Text size="sm" className="mt-4 text-red-500">
          No se pudo cargar la cartera: {String(error)}
        </Text>
      )}

      {/* RESUMEN */}
      {summary && (
        <div className={`mt-4 ${SUMMARY_GRID}`}>
          <div className={SUMMARY_CARD}>
            <Text size="xs" className="block text-gray-600">
              Cartera total
            </Text>
            <Text font="bold" className={`${SUMMARY_VALUE} text-red-600`}>
              {money(summary.outstanding)}
            </Text>
          </div>

          <div className={SUMMARY_CARD}>
            <Text size="xs" className="block text-gray-600">
              Vencido
            </Text>
            <Text font="bold" className={`${SUMMARY_VALUE} text-gray-900`}>
              {money(summary.overdue)}
            </Text>
          </div>

          <div className={SUMMARY_CARD}>
            <Text size="xs" className="block text-gray-600">
              Intereses de mora
            </Text>
            <Text font="bold" className={`${SUMMARY_VALUE} text-gray-900`}>
              {money(summary.mora)}
            </Text>
          </div>

          {/*
            Consignado y sin verificar: no es deuda del residente, pero explica
            parte del saldo que la administración ve pendiente.
          */}
          <div className={SUMMARY_CARD}>
            <Text size="xs" className="block text-gray-600">
              Por verificar
            </Text>
            <Text font="bold" className={`${SUMMARY_VALUE} text-blue-600`}>
              {money(summary.inReview)}
            </Text>
          </div>

          <div className={SUMMARY_CARD}>
            <Text size="xs" className="block text-gray-600">
              Unidades con deuda
            </Text>
            <Text font="bold" className={`${SUMMARY_VALUE} text-gray-900`}>
              {summary.units}
            </Text>
          </div>
        </div>
      )}

      {/*
        COBRO JURÍDICO
        Cuánta plata ya está escalada y cuánta el conjunto debería revisar. Solo
        aparece cuando hay algo que mostrar: en un conjunto al día es una fila
        de ceros que no dice nada.
      */}
      {summary && (summary.legalCases > 0 || summary.legalCandidates > 0) && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-3">
          <div className="min-w-0">
            <Text size="xs" className="block text-gray-700">
              En cobro jurídico
            </Text>
            <Text
              font="bold"
              className="block break-words text-lg leading-tight text-red-700 sm:text-xl"
            >
              {money(summary.inLegal)}{" "}
              <span className="whitespace-nowrap text-sm font-normal">
                · {summary.legalCases} unidad(es)
              </span>
            </Text>
          </div>

          {summary.legalCandidates > 0 && (
            <div className="min-w-0 border-l border-red-200 pl-3">
              <Text size="xs" className="block text-gray-700">
                Candidatas a traslado
                {summary.legalThresholdDays
                  ? ` (+${summary.legalThresholdDays} días)`
                  : ""}
              </Text>
              <Text font="bold" className="text-amber-700">
                {summary.legalCandidates}
              </Text>
            </div>
          )}

          <Button
            colVariant="default"
            rounded="md"
            className="w-full sm:ml-auto sm:w-auto"
            onClick={() => router.push(route.feesLegal)}
          >
            Ver casos
          </Button>
        </div>
      )}

      {/* ANTIGÜEDAD */}
      {summary && (
        <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-2">
          {[
            { label: "Hasta 30 días", value: summary.aging.current },
            { label: "31-60 días", value: summary.aging.days30 },
            { label: "61-90 días", value: summary.aging.days60 },
            { label: "91-120 días", value: summary.aging.days90 },
            { label: "+120 días", value: summary.aging.days90plus },
          ].map((bucket) => (
            <div
              key={bucket.label}
              className="min-w-0 rounded-lg border bg-gray-50 p-2"
            >
              <Text size="xs" className="block text-gray-600">
                {bucket.label}
              </Text>
              <Text
                size="sm"
                font="semi"
                className="block break-words text-gray-900"
              >
                {money(bucket.value)}
              </Text>
            </div>
          ))}
        </div>
      )}

      {/* FILTROS Y ACCIONES */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="w-full min-w-0 sm:w-auto sm:min-w-[220px] sm:flex-1">
          <InputField
            regexType="safeChars"
            placeholder="Buscar por apartamento o residente..."
            helpText="Buscar"
            prefixElement={<IoSearchCircle size={15} />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="w-full sm:w-auto sm:min-w-[160px]">
          <SelectField
            defaultOption="Todas las torres"
            helpText="Torre"
            sizeHelp="xs"
            options={(data?.towers ?? []).map((item) => ({
              label: item,
              value: item,
            }))}
            value={tower}
            onChange={(e) => setTower(e.target.value)}
          />
        </div>

        <div className="w-full sm:w-auto sm:min-w-[170px]">
          <SelectField
            defaultOption="Toda la cartera"
            helpText="Antigüedad"
            sizeHelp="xs"
            options={AGING_OPTIONS.filter((option) => option.value)}
            value={minDays}
            onChange={(e) => setMinDays(e.target.value)}
          />
        </div>

        <Button
          colVariant="default"
          rounded="md"
          className="w-full sm:w-auto"
          onClick={exportCsv}
          disabled={!data?.units.length}
        >
          Exportar CSV
        </Button>

        {canManage && (
          <Button
            colVariant="primary"
            rounded="md"
            className="w-full sm:w-auto"
            onClick={() => setBulkOpen(true)}
            disabled={!data?.units.length}
          >
            Gestión de cobro
          </Button>
        )}
      </div>

      {/* TABLA */}
      <div className="mt-4">
        {isLoading ? (
          <Text size="sm" className="text-gray-500">
            Cargando cartera...
          </Text>
        ) : !data?.units.length ? (
          <Text size="sm" className="text-gray-500">
            No hay unidades con deuda para este filtro.
          </Text>
        ) : (
          <Table
            headers={headers}
            rows={rows}
            cellClasses={cellClasses}
            columnWidths={[
              "9%",
              "15%",
              "11%",
              "10%",
              "9%",
              "9%",
              "6%",
              "10%",
              "9%",
              "12%",
            ].slice(0, headers.length)}
          />
        )}
      </div>

      {/* GESTIÓN MASIVA */}
      <Modal
        className="w-11/12 max-w-md max-h-[88vh] overflow-y-auto"
        isOpen={bulkOpen}
        closeOnOverlayClick={false}
        onClose={() => setBulkOpen(false)}
        title="Gestión de cobro"
      >
        <div className="flex flex-col gap-3 py-2">
          <Text size="sm" className="text-gray-600">
            Se enviará un cobro con el saldo al día, por correo y notificación,
            a cada unidad que cumpla el filtro. Cada unidad puede recibir{" "}
            {reminderLimit === 1 ? "1 cobro" : `${reminderLimit} cobros`} al
            mes; las que ya lo agotaron no se incluyen.
          </Text>

          {/*
            El tramo es obligatorio a propósito: sin él se le escribiría a todo
            el que deba un peso, incluida la cuota que se venció ayer.
          */}
          <Badge size="sm" colVariant="warning" rounded="lg">
            {minDays
              ? `${bulkTargets} unidad(es) con más de ${
                  Number(minDays) - 1
                } días de mora y cupo disponible`
              : "Elige un tramo de antigüedad antes de enviar"}
          </Badge>

          <textarea
            value={bulkNote}
            onChange={(e) => setBulkNote(e.target.value)}
            rows={3}
            placeholder="Mensaje adicional (opcional)"
            className="ui-native w-full"
          />

          <div className="flex justify-end gap-2">
            <Button
              colVariant="default"
              rounded="md"
              onClick={() => setBulkOpen(false)}
              disabled={remindAll.isPending}
            >
              Cancelar
            </Button>

            <Button
              colVariant="primary"
              rounded="md"
              disabled={!minDays || !bulkTargets || remindAll.isPending}
              onClick={() =>
                remindAll.mutate(
                  {
                    minDaysOverdue: Number(minDays),
                    tower: tower || undefined,
                    note: bulkNote.trim() || undefined,
                  },
                  {
                    onSuccess: () => {
                      setBulkOpen(false);
                      setBulkNote("");
                    },
                  },
                )
              }
            >
              {remindAll.isPending ? "Enviando..." : "Enviar recordatorios"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* TRASLADO A COBRO JURÍDICO */}
      <TransferToLegalModal
        unit={transferring}
        onClose={() => setTransferring(null)}
      />
    </div>
  );
}
