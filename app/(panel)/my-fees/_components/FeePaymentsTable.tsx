"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Modal, Text } from "complexes-next-components";
import { Table } from "@/app/components/ui/table";
import { IoSearchCircle } from "react-icons/io5";
import useFeePaymentsTable from "./useActivitTable";
import { useGenerateFeesMutation } from "./use-generate-fees-mutation";
import { useDeleteConfigMutation } from "./use-delete-config-mutation";
import { useCoefficientsQuery } from "./use-coefficients-query";
import {
  ConjuntoBankAccount,
  ConjuntoBankService,
} from "../services/bankUnitService";
import BankAccountForm from "./bankUnit/bank-account-form";
import BreBKeyModal, { BRE_B_KEY_TYPES } from "./bankUnit/bre-b-key-modal";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  useDeactivateAccount,
  useOnlinePaymentsAccount,
  useSetPrimaryAccount,
} from "./bankUnit/otpBankMutation";
import { useAlertStore } from "@/app/components/store/useAlertStore";
import { useConjuntoStore } from "@/app/(sets)/ensemble/components/use-store";
import { AdminFeePayment } from "../services/admin-fee-payment";
import { route } from "@/app/_domain/constants/routes";
import { Button, InputField } from "@/app/components/ui/form";
import { useFinanceAccess } from "@/app/hooks/useFinanceAccess";

// 👇 tipado de cuenta bancaria

export default function FeePaymentsTable() {
  const { data, error, filterText, setFilterText, bank } =
    useFeePaymentsTable();

  const router = useRouter();

  // El contador ve las cuotas y las cuentas, pero no genera, edita ni cambia
  // nada: sin columna de acciones ni botones en el menú de la cuenta.
  const { canManage } = useFinanceAccess();

  const {
    mutate: generateFees,
    isPending: generating,
    variables: generatingId,
  } = useGenerateFeesMutation();

  const { mutate: deleteConfig, isPending: deleting } =
    useDeleteConfigMutation();

  const { data: coefficients } = useCoefficientsQuery();

  const [showBankInfo, setShowBankInfo] = useState(false);
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [toDeactivate, setToDeactivate] = useState<ConjuntoBankAccount | null>(
    null,
  );
  const [toDelete, setToDelete] = useState<AdminFeePayment | null>(null);

  const conjuntoId = useConjuntoStore((state) => state.conjuntoId) ?? "";

  const accounts = (bank ?? []) as ConjuntoBankAccount[];

  const { mutate: setPrimary, isPending: settingPrimary } =
    useSetPrimaryAccount(conjuntoId);
  const { mutate: deactivateAccount, isPending: deactivatingAccount } =
    useDeactivateAccount(conjuntoId);
  const { mutate: setOnlinePaymentsAccount, isPending: settingOnline } =
    useOnlinePaymentsAccount(conjuntoId);
  const showAlert = useAlertStore((state) => state.showAlert);

  // Cuenta a la que se van a dirigir los pagos en línea, pendiente de confirmar.
  const [toEnableOnline, setToEnableOnline] =
    useState<ConjuntoBankAccount | null>(null);

  // Cuenta a la que se le pone o cambia la llave Bre-B.
  const [breBAccount, setBreBAccount] = useState<ConjuntoBankAccount | null>(
    null,
  );
  const queryClient = useQueryClient();
  const removeBreB = useMutation({
    mutationFn: (id: string) => ConjuntoBankService.removeBreB(id, conjuntoId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["has-bank-account", conjuntoId],
      });
      queryClient.invalidateQueries({
        queryKey: ["admin-fee-payment-instructions", conjuntoId],
      });
      showAlert("Llave Bre-B quitada.", "success");
    },
    onError: (e: Error) => showAlert(e.message, "error"),
  });

  const updatingAccount = settingPrimary || deactivatingAccount || settingOnline;

  /*
    Lo que abre un modal desde el menú de la cuenta cierra el menú primero: es
    un desplegable `absolute z-50` que se pinta después de los modales, así
    que quedaba encima del modal que se acababa de abrir y lo tapaba.
  */
  const fromBankMenu = (open: () => void) => () => {
    setShowBankInfo(false);
    open();
  };

  const changeOnlinePayments = (id: string | null) =>
    setOnlinePaymentsAccount(id, {
      onSuccess: () => {
        setToEnableOnline(null);
        showAlert(
          id
            ? "Los propietarios ya pueden pagar en línea a esta cuenta."
            : "Pagos en línea desactivados.",
          "success",
        );
      },
      onError: (e) =>
        showAlert(
          e instanceof Error ? e.message : "No se pudo guardar el cambio",
          "error",
        ),
    });

  // Fila con una operación en curso, para no bloquear las demás.
  const busyId = generating
    ? generatingId
    : deleting
      ? toDelete?.id
      : undefined;

  if (error) return <div className="text-red-500">{String(error)}</div>;

  const headers = [
    "Fecha inicio",
    "Monto",
    "Moneda",
    "Tipo",
    "Frecuencia",
    "Pago digital",
    "URL pago",
    "Días aviso",
    "Generación",
    "Creado",
    ...(canManage ? ["Acciones"] : []),
  ];

  const filteredRows = data
    .filter((item) => {
      const text = filterText.toLowerCase();

      return (
        String(item.currency).toLowerCase().includes(text) ||
        String(item.recommendedSchedule).toLowerCase().includes(text) ||
        String(item.feeType).toLowerCase().includes(text)
      );
    })
    .map((item) => [
      item.lastPaymentDate
        ? new Date(item.lastPaymentDate).toLocaleDateString()
        : "-",

      item.amount ?? "-",

      item.currency ?? "-",

      item.feeType ?? "-",

      item.recommendedSchedule ?? "-",

      item.digitalPaymentEnabled ? "Sí" : "No",

      item.digitalPaymentUrl ? (
        <a
          href={item.digitalPaymentUrl}
          target="_blank"
          className="text-blue-600 underline"
        >
          Ver link
        </a>
      ) : (
        "-"
      ),

      item.showMessageDaysBefore ?? "-",

      item.feeType === "Cuotas extraordinarias"
        ? item.specificMonths?.join(", ") || "-"
        : `${item.monthsToGenerate ?? "-"} cuotas`,

      item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "-",

      /*
        `isPending` es global a la mutación: deshabilitaba todos los botones a la
        vez y no se sabía cuál configuración estaba corriendo. Se compara contra
        la fila para que solo se bloquee la suya.
      */
      ...(canManage ? [
      <div key={`actions-${item.id}`} className="flex gap-2">
        <button
          onClick={() => generateFees(item.id)}
          disabled={busyId === item.id}
          className="bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {generating && busyId === item.id ? "Generando..." : "Generar"}
        </button>

        {/*
          Editar y eliminar no existían: la única forma de corregir una
          configuración era volver a guardar el formulario, y eso insertaba una
          fila más en lugar de cambiar la que ya estaba.
        */}
        <button
          onClick={() => router.push(`${route.feees}?id=${item.id}`)}
          className="bg-gray-100 text-gray-700 px-3 py-1 rounded hover:bg-gray-200"
        >
          Editar
        </button>

        <button
          onClick={() => setToDelete(item)}
          disabled={busyId === item.id}
          className="bg-red-500 text-white px-3 py-1 rounded hover:bg-red-600 disabled:opacity-50"
        >
          Eliminar
        </button>
      </div>,
      ] : []),
    ]);

  const cellClasses = filteredRows.map(() =>
    headers.map(() => "bg-white text-gray-700"),
  );

  return (
    <div className="w-full p-4">
      {/* 🔎 Buscador */}
      <div className="flex gap-4 mt-4 w-full">
        <InputField
          regexType="safeChars"
          placeholder="Buscar configuración..."
          helpText="Buscar"
          prefixElement={<IoSearchCircle size={15} />}
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          className="pl-10 pr-4 py-2 w-full"
        />
      </div>

      {/*
        Los coeficientes reparten el presupuesto entre las unidades. Si no
        suman 100%, el recaudo no coincide con lo aprobado en asamblea, y antes
        eso solo se descubría sumando a mano al cerrar el mes.
      */}
      {coefficients && !coefficients.isBalanced && (
        <div
          className={`mt-4 rounded-lg border p-3 ${
            coefficients.blocksGeneration
              ? "border-red-200 bg-red-50"
              : "border-yellow-200 bg-yellow-50"
          }`}
        >
          <Text
            size="sm"
            font="semi"
            className={
              coefficients.blocksGeneration ? "text-red-700" : "text-yellow-800"
            }
          >
            {/*
              El default `1` de la columna ya no cuenta en la suma: antes una
              sola unidad configurada entre 20 se mostraba como "1902%", un
              número que no decía qué había que corregir.
            */}
            {!coefficients.configured
              ? `Ninguna de las ${coefficients.units} unidades tiene coeficiente configurado.`
              : coefficients.exceeds
                ? `Los coeficientes configurados suman ${coefficients.percent}%, más del 100%.`
                : coefficients.pending.length > 0
                  ? `Faltan ${coefficients.pending.length} de ${coefficients.units} unidades por configurar su coeficiente.`
                  : `Los coeficientes de copropiedad suman ${coefficients.percent}% en lugar de 100%.`}
          </Text>

          <Text size="xs" className="mt-1 text-gray-600">
            {!coefficients.configured
              ? "Cada unidad pagará el monto base completo. Si ese monto es el presupuesto total del conjunto, configura los coeficientes primero."
              : `Las unidades configuradas suman ${coefficients.percent}%${
                  coefficients.remainingPercent > 0
                    ? `; quedan ${coefficients.remainingPercent}% por repartir`
                    : ""
                }. Corrígelos antes de generar: así el recaudo no cubriría el presupuesto.`}
          </Text>

          {coefficients.pending.length > 0 && (
            <Text size="xs" className="mt-1 text-gray-600">
              Sin coeficiente:{" "}
              {coefficients.pending
                .slice(0, 8)
                .map((unit) =>
                  [unit.tower, unit.apartment].filter(Boolean).join("-"),
                )
                .join(", ")}
              {coefficients.pending.length > 8
                ? ` y ${coefficients.pending.length - 8} más`
                : ""}
            </Text>
          )}

          {canManage && (
            <button
              type="button"
              onClick={() => router.push(route.myuser)}
              className="mt-2 text-xs font-semibold text-cyan-700 underline"
            >
              Configurar coeficientes en Usuarios
            </button>
          )}
        </div>
      )}

      <BreBKeyModal
        account={breBAccount}
        conjuntoId={conjuntoId}
        onClose={() => setBreBAccount(null)}
      />

      {/* 🏦 Cuenta bancaria */}
      <div className="mt-4">
        <button onClick={() => setShowBankInfo((prev) => !prev)}>
          <Badge size="sm" colVariant="primary" rounded="lg">
            Cuenta de banco {showBankInfo ? "▲" : "▼"}
          </Badge>
        </button>

        {showBankInfo && (
          <div className="absolute z-50 mt-2 p-4 border rounded-lg bg-white shadow-lg w-full md:w-[420px]">
            {accounts.length > 0 ? (
              accounts.map((b) => (
                <div key={b.id} className="mb-4 text-sm text-gray-700">
                  <Text size="sm">
                    <strong>Banco:</strong> {b.bankName}
                  </Text>
                  <Text size="sm">
                    <strong>Número:</strong> {b.accountNumber}
                  </Text>
                  <Text size="sm">
                    <strong>Tipo:</strong>{" "}
                    {b.accountType === "SAVINGS" ? "Ahorros" : "Corriente"}
                  </Text>
                  <Text size="sm">
                    <strong>Estado:</strong>{" "}
                    {b.isActive ? "Activa" : "Inactiva"}
                  </Text>

                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    {b.isPrimary ? (
                      <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded">
                        Principal
                      </span>
                    ) : (
                      canManage && (
                        <button
                          type="button"
                          className="text-xs text-blue-600 underline disabled:opacity-50"
                          onClick={() => setPrimary(b.id)}
                          disabled={updatingAccount}
                        >
                          Hacer principal
                        </button>
                      )
                    )}

                    {/*
                      La última cuenta no se puede quitar: sin cuenta activa el
                      módulo de cuotas queda bloqueado.
                    */}
                    {canManage && accounts.length > 1 && (
                      <button
                        type="button"
                        className="text-xs text-red-600 underline disabled:opacity-50"
                        onClick={fromBankMenu(() => setToDeactivate(b))}
                        disabled={updatingAccount}
                      >
                        Desactivar
                      </button>
                    )}
                  </div>

                  {/*
                    Pagos en línea: a qué cuenta llega lo que los propietarios
                    pagan desde la app. Ninguna viene marcada.
                  */}
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    {b.receivesOnlinePayments ? (
                      <>
                        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                          Recibe pagos en línea
                        </span>
                        {canManage && (
                          <button
                            type="button"
                            className="text-xs text-red-600 underline disabled:opacity-50"
                            onClick={() => changeOnlinePayments(null)}
                            disabled={updatingAccount}
                          >
                            Apagar pagos en línea
                          </button>
                        )}
                      </>
                    ) : (
                      canManage && (
                        <button
                          type="button"
                          className="text-xs text-blue-600 underline disabled:opacity-50"
                          onClick={fromBankMenu(() => setToEnableOnline(b))}
                          disabled={updatingAccount || !b.isActive}
                        >
                          Recibir pagos en línea aquí
                        </button>
                      )
                    )}
                  </div>

                  {/*
                    Bre-B: el residente paga a la llave desde su banco y sube el
                    comprobante. La plataforma no toca la plata.
                  */}
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    {b.breBKey ? (
                      <>
                        <span className="text-xs bg-violet-100 text-violet-800 px-2 py-1 rounded">
                          Bre-B:{" "}
                          {BRE_B_KEY_TYPES.find((t) => t.value === b.breBKeyType)
                            ?.label ?? "Llave"}{" "}
                          <span className="font-mono">{b.breBKey}</span>
                        </span>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              className="text-xs text-blue-600 underline"
                              onClick={fromBankMenu(() => setBreBAccount(b))}
                            >
                              Cambiar
                            </button>
                            <button
                              type="button"
                              className="text-xs text-red-600 underline disabled:opacity-50"
                              disabled={removeBreB.isPending}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    "¿Quitar la llave Bre-B? Los residentes dejarán de verla.",
                                  )
                                ) {
                                  removeBreB.mutate(b.id);
                                }
                              }}
                            >
                              Quitar
                            </button>
                          </>
                        )}
                      </>
                    ) : (
                      canManage &&
                      b.isActive && (
                        <button
                          type="button"
                          className="text-xs text-blue-600 underline"
                          onClick={fromBankMenu(() => setBreBAccount(b))}
                        >
                          Agregar llave Bre-B
                        </button>
                      )
                    )}
                  </div>

                  <hr className="mt-3" />
                </div>
              ))
            ) : (
              <Text size="sm" className="text-gray-500">
                No hay cuentas registradas
              </Text>
            )}

            {canManage && (
              <Button
                type="button"
                colVariant="success"
                rounded="sm"
                size="full"
                onClick={fromBankMenu(() => setShowAddAccount(true))}
              >
                Agregar cuenta
              </Button>
            )}
          </div>
        )}
      </div>

      {/* 📊 Tabla */}
      <Table
        headers={headers}
        rows={filteredRows}
        cellClasses={cellClasses}
        /* Había 12 anchos para 11 columnas. */
        columnWidths={[
          "9%",
          "9%",
          "7%",
          "14%",
          "9%",
          "9%",
          "7%",
          "7%",
          "8%",
          "9%",
          "12%",
        ].slice(0, headers.length)}
      />

      <Modal
        className="w-11/12 max-w-md max-h-[88vh] overflow-y-auto"
        isOpen={!!toDelete}
        closeOnOverlayClick={false}
        onClose={() => setToDelete(null)}
        title="Eliminar configuración"
      >
        <div className="flex flex-col gap-3 py-2">
          <Text size="sm">
            Se eliminará la configuración de{" "}
            <strong>{toDelete?.feeType ?? "esta cuota"}</strong>.
          </Text>

          {/*
            Conviene decirlo explícitamente: el backend suelta la referencia de
            las cuotas ya generadas en vez de borrarlas, porque son deuda real
            del residente.
          */}
          <Text size="xs" className="text-gray-500">
            Las cuotas que ya se generaron con ella no se borran: siguen siendo
            deuda de cada unidad. Solo se pierde el vínculo con esta
            configuración.
          </Text>

          <div className="flex justify-end gap-2">
            <Button
              colVariant="default"
              rounded="md"
              onClick={() => setToDelete(null)}
              disabled={deleting}
            >
              Cancelar
            </Button>

            <Button
              colVariant="danger"
              rounded="md"
              disabled={deleting}
              onClick={() =>
                toDelete &&
                deleteConfig(toDelete.id, {
                  onSuccess: () => setToDelete(null),
                })
              }
            >
              {deleting ? "Eliminando..." : "Eliminar"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* ➕ Nueva cuenta bancaria */}
      <Modal
        className="w-11/12 max-w-md max-h-[88vh] overflow-y-auto"
        isOpen={showAddAccount}
        closeOnOverlayClick={false}
        onClose={() => setShowAddAccount(false)}
        title="Agregar cuenta bancaria"
      >
        <div className="flex flex-col gap-3 py-2">
          <Text size="xs" className="text-gray-500">
            La cuenta se verifica con un código OTP enviado a tu correo. La
            primera cuenta queda como principal; luego puedes cambiarla.
          </Text>

          <BankAccountForm
            conjuntoId={conjuntoId}
            submitLabel="Enviar código"
            onCancel={() => setShowAddAccount(false)}
            onSuccess={() => setShowAddAccount(false)}
          />
        </div>
      </Modal>

      {/* 💳 Activar pagos en línea */}
      <Modal
        className="w-11/12 max-w-md max-h-[88vh] overflow-y-auto"
        isOpen={!!toEnableOnline}
        closeOnOverlayClick={false}
        onClose={() => setToEnableOnline(null)}
        title="Activar pagos en línea"
      >
        <div className="flex flex-col gap-3 py-2">
          <Text size="sm">
            Los propietarios podrán pagar sus cuotas desde la app y la web. Lo
            de las cuotas llegará a la cuenta{" "}
            <strong>{toEnableOnline?.accountNumber}</strong> de{" "}
            <strong>{toEnableOnline?.bankName}</strong>, y cada cuota quedará
            pagada en el acto, con su recibo, sin pasar por la bandeja de
            comprobantes.
          </Text>

          <Text size="xs" className="text-gray-500">
            Al activarlo autorizas, en nombre de la copropiedad, que la
            plataforma reciba estos pagos para la cuenta elegida. El propietario
            paga aparte un costo por transacción que cubre la pasarela; el
            conjunto recibe la cuota completa. Cada pago se confirma con un
            código enviado al correo del propietario.
          </Text>

          <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
            <Text size="xs" className="text-blue-800">
              Por ahora no hay pasarela conectada: los pagos son de prueba, no
              mueven dinero y aun así marcan las cuotas como pagadas (con el
              recibo marcado como simulado). Actívalo solo para probar.
            </Text>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              colVariant="default"
              rounded="md"
              onClick={() => setToEnableOnline(null)}
              disabled={settingOnline}
            >
              Cancelar
            </Button>

            <Button
              colVariant="success"
              rounded="md"
              disabled={settingOnline}
              onClick={() => {
                if (toEnableOnline) changeOnlinePayments(toEnableOnline.id);
              }}
            >
              {settingOnline ? "Activando..." : "Activar"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* ⛔ Desactivar cuenta */}
      <Modal
        className="w-11/12 max-w-md max-h-[88vh] overflow-y-auto"
        isOpen={!!toDeactivate}
        closeOnOverlayClick={false}
        onClose={() => setToDeactivate(null)}
        title="Desactivar cuenta"
      >
        <div className="flex flex-col gap-3 py-2">
          <Text size="sm">
            Se desactivará la cuenta{" "}
            <strong>{toDeactivate?.accountNumber}</strong> de{" "}
            <strong>{toDeactivate?.bankName}</strong>.
          </Text>

          <Text size="xs" className="text-gray-500">
            Dejará de mostrarse a los residentes. Si era la principal, otra
            cuenta activa pasa a serlo.
          </Text>

          <div className="flex justify-end gap-2">
            <Button
              colVariant="default"
              rounded="md"
              onClick={() => setToDeactivate(null)}
              disabled={deactivatingAccount}
            >
              Cancelar
            </Button>

            <Button
              colVariant="danger"
              rounded="md"
              disabled={deactivatingAccount}
              onClick={() => {
                if (!toDeactivate) return;

                deactivateAccount(toDeactivate.id, {
                  onSuccess: () => setToDeactivate(null),
                });
              }}
            >
              {deactivatingAccount ? "Desactivando..." : "Desactivar"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
