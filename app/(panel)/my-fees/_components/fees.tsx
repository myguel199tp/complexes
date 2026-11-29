"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { route } from "@/app/_domain/constants/routes";
// import { useTranslation } from "react-i18next";
import { useLanguage } from "@/app/hooks/useLanguage";
import { usePlanFeatures } from "@/app/hooks/usePlanFeatures";
import { CiViewTable } from "react-icons/ci";
import { HeaderAction } from "@/app/components/header";
import { ImSpinner9 } from "react-icons/im";
import FeePaymentsTable from "./FeePaymentsTable";
import PendingVerificationPanel from "@/app/(panel)/my-new-user/_components/PendingVerificationPanel";
import CollectionAgreements from "./collection-agreements/collection-agreements";
import Portfolio from "./portfolio";
import { Tabs } from "@/app/components/ui/form";
import { BsFileEarmarkSpreadsheet } from "react-icons/bs";
import InitialBalanceImportModal from "./InitialBalanceImportModal";
import FinesList from "./fines-list";
import { useFinanceAccess } from "@/app/hooks/useFinanceAccess";

/**
 * Pantalla de cuotas.
 *
 * Antes todo iba apilado en una sola columna —comprobantes por verificar,
 * botón de cartera, convenios de recaudo y, hasta abajo, la tabla— y había que
 * bajar mucho para llegar a lo que se consulta todos los días. Ahora cada
 * bloque es una pestaña y la tabla de pagos es lo primero que se abre.
 *
 * `Tabs` solo monta la pestaña activa, así que cartera y convenios no piden
 * datos al backend hasta que alguien entra a verlos.
 */
export default function Fees() {
  const router = useRouter();
  //   const { t } = useTranslation();
  const { language } = useLanguage();
  const { features } = usePlanFeatures();
  const [loading, setLoading] = useState(false);
  const [showImport, setShowImport] = useState(false);
  // Cargar saldos y crear cuotas es de la administración; el contador solo
  // consulta. El backend lo exige igual.
  const { canManage: isStaff } = useFinanceAccess();

  /*
    Para el conjunto que llega de otra plataforma: sin saldo inicial no se le
    puede asignar ninguna otra cuota a la unidad, y uno por uno eran cientos
    de formularios.
  */
  const importAction = isStaff
    ? {
        onClickb: () => setShowImport(true),
        iconb: <BsFileEarmarkSpreadsheet color="white" size={22} />,
        idicativeb: "Saldos iniciales",
        tooltipb: "Cargar por Excel lo que debía cada unidad",
      }
    : {};

  const handleNavigate = () => {
    setLoading(true);
    router.push(route.feees);
  };

  const tabs = [
    {
      label: "Cuotas y pagos",
      children: <FeePaymentsTable />,
    },
    {
      /*
        Lo primero que necesita la administración al entrar a cuotas es saber
        qué comprobantes le llegaron. Antes esa lista no estaba en ninguna
        pantalla, pese a que el endpoint existía.
      */
      label: "Comprobantes por verificar",
      children: <PendingVerificationPanel />,
    },
    /*
      Cartera y convenios de recaudo van desde el plan Oro. Antes la pestaña de
      cartera se mostraba igual, con un aviso de qué plan hacía falta; ahora
      ninguna de las dos se pinta en básico. El permiso real lo sigue aplicando
      el backend.
    */
    ...(features.portfolio
      ? [
          {
            label: "Cartera",
            children: <Portfolio embedded />,
          },
        ]
      : []),
    ...(features.collectionAgreements
      ? [
          {
            /*
              Va junto a la configuración de cobro y no en pantalla aparte: para
              el administrador es una forma más de que le paguen, al lado de las
              cuentas bancarias, no un módulo distinto.
            */
            label: "Convenios de recaudo",
            children: <CollectionAgreements />,
          },
        ]
      : []),
    {
      // Ingreso del conjunto: el contador las cuadra con el recaudo.
      label: "Multas",
      children: <FinesList />,
    },
  ];

  return (
    <div
      key={language}
      className="flex flex-col w-full min-h-screen p-4 box-border"
    >
      {isStaff ? (
        <HeaderAction
          title="Cuotas agregadas"
          tooltip="Agrega las cuotas"
          onClick={handleNavigate}
          icon={
            loading ? (
              <ImSpinner9 className="animate-spin text-white text-xl" />
            ) : (
              <CiViewTable color="white" size={34} />
            )
          }
          idicative="Agrega las cuotas"
          {...importAction}
        />
      ) : (
        <HeaderAction title="Cuotas y cartera" />
      )}

      {isStaff && (
        <InitialBalanceImportModal
          isOpen={showImport}
          onClose={() => setShowImport(false)}
        />
      )}

      <div className="w-full pt-4">
        <Tabs defaultActiveIndex={0} tabs={tabs} scrollable />
      </div>
    </div>
  );
}
