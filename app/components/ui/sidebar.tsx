/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable jsx-a11y/alt-text */
/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Avatar, Text } from "complexes-next-components";
import { Button } from "@/app/components/ui/form";
import { usePathname, useRouter } from "next/navigation";

import {
  FaAdversal,
  FaCalculator,
  FaCar,
  FaHandshake,
  FaNewspaper,
  FaPeopleArrows,
  FaRobot,
  FaStore,
  FaTools,
  FaUmbrellaBeach,
} from "react-icons/fa";

import {
  MdAnnouncement,
  MdDocumentScanner,
  MdHomeWork,
  MdLocalActivity,
  MdPayments,
  MdAutorenew,
  MdWarning,
} from "react-icons/md";

import {
  GiBeachBucket,
  GiDiscussion,
  GiHamburgerMenu,
  GiVote,
} from "react-icons/gi";

import { AiFillMessage } from "react-icons/ai";
import { ImSpinner9 } from "react-icons/im";
import { RiQrScanFill } from "react-icons/ri";

import {
  FaArrowsDownToPeople,
  FaFolderClosed,
  FaMoneyBills,
  FaUsersGear,
} from "react-icons/fa6";

import LogoutPage from "./close";
import { route } from "@/app/_domain/constants/routes";
import { AlertFlag } from "../alertFalg";
import { useConjuntoStore } from "@/app/(sets)/ensemble/components/use-store";
import { useSidebarInformation } from "./sidebar-information";
// import { useLanguage, type Language } from "@/app/hooks/useLanguage";
import { useTranslation } from "react-i18next";
import { useSidebarQuery } from "./sidebar-query";
import { Sidebarresponse } from "./services/sidebarResponse";
import { useSidebarBadges } from "./use-sidebar-badges";
import { usePlanFeatures } from "@/app/hooks/usePlanFeatures";
import { isRouteAllowedByPlan } from "@/app/_domain/constants/planRoutes";
import { SeasonalParticles, useSeasonalTheme } from "./seasonal";
import { useMyExpenseApproverStatus } from "@/app/(panel)/my-expense-approvals/_components/use-expense-approvals";
import { useMyB2bApprovalStatus } from "@/app/(panel)/my-b2b-approvals/_components/use-b2b-approvals";

type SidebarProps = {
  isCollapsed: boolean;
  setIsCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
};

type MenuItem = {
  id: string;
  key: string;
  label: string;
  icon: React.ReactNode;
  route: string;
};

const iconMap: Record<string, React.ComponentType<{ size?: number }>> = {
  FaNewspaper,
  MdLocalActivity,
  MdDocumentScanner,
  FaUsersGear,
  FaMoneyBills,
  MdAutorenew,
  AiFillMessage,
  FaAdversal,
  FaStore,
  RiQrScanFill,
  MdPayments,
  GiVote,
  FaTools,
  FaArrowsDownToPeople,
  FaFolderClosed,
  MdAnnouncement,
  MdHomeWork,
  GiBeachBucket,
  FaUmbrellaBeach,
  GiDiscussion,
  MdWarning,
  FaCar,
};

function MarqueeText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  return (
    <div className={`overflow-hidden ${className ?? ""}`}>
      <span className="inline-block whitespace-nowrap animate-marquee">
        {text}
      </span>
    </div>
  );
}

type CollapsedTooltip = { label: string; top: number; left: number };

/**
 * Tooltip del sidebar colapsado. Va por portal y con `fixed` porque la
 * sección del menú tiene overflow-hidden/overflow-y-auto y lo recortaría.
 */
function SidebarTooltip({ tooltip }: { tooltip: CollapsedTooltip | null }) {
  if (!tooltip || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="tooltip"
      style={{ top: tooltip.top, left: tooltip.left }}
      className="fixed z-[60] -translate-y-1/2 pointer-events-none whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg dark:bg-slate-700"
    >
      <span className="absolute -left-1 top-1/2 -translate-y-1/2 h-2 w-2 rotate-45 bg-slate-900 dark:bg-slate-700" />
      {tooltip.label}
    </div>,
    document.body,
  );
}

export default function Sidebar({ isCollapsed, setIsCollapsed }: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();

  const { t } = useTranslation();
  // const { language } = useLanguage();

  // const [showLanguage, setShowLanguage] = useState(false);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [tooltip, setTooltip] = useState<CollapsedTooltip | null>(null);

  const showTooltip = (e: React.MouseEvent<HTMLElement>, label: string) => {
    if (!isCollapsed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltip({
      label,
      top: rect.top + rect.height / 2,
      left: rect.right + 10,
    });
  };

  const {
    activeSection,
    isPending,
    setActiveSection,
    startTransition,
    valueState,
    isReady,
  } = useSidebarInformation();

  const { userName, userLastName, fileName, userRolName } = valueState;

  const hasRole = (role: string) => userRolName.includes(role);

  const { data } = useSidebarQuery();

  const userRole = useConjuntoStore((state) => state.role);
  const userReside = useConjuntoStore((state) => state.reside);
  const userConjunto = useConjuntoStore((state) => state.conjuntoName);
  const userConcejo = useConjuntoStore((state) => state.concejo);

  const handleNavigate = (key: string, path: string) => {
    setLoading(key);
    router.push(path);
  };

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };

    handleResize();

    window.addEventListener("resize", handleResize);

    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    setLoading(null);
    setOpen(false);
    setTooltip(null);
  }, [pathname]);

  useEffect(() => {
    if (!isCollapsed) setTooltip(null);
  }, [isCollapsed]);

  // const languages: { key: Language; img: string }[] = [
  //   { key: "es", img: "/espanol.jpg" },
  //   { key: "en", img: "/ingles.jpg" },
  //   { key: "pt", img: "/portugues.jpg" },
  // ];

  const { features: planFeatures } = usePlanFeatures();

  // Solo el propietario que aprueba los gastos ve su bandeja. No sale del
  // catálogo del backend porque depende de la persona, no del rol.
  const { data: approverStatus } = useMyExpenseApproverStatus(
    userRole === "owner",
  );
  const isExpenseApprover = !!approverStatus?.isApprover;
  const pendingExpenseApprovals = approverStatus?.pendingCount ?? 0;

  // Contrataciones B2B: las decide el propietario designado o las vota el
  // consejo, que puede tener propietarios, arrendatarios y residentes.
  const decidesB2b = ["owner", "tenant", "resident"].includes(userRole ?? "");
  const { data: b2bApprovalStatus } = useMyB2bApprovalStatus(decidesB2b);
  const isB2bDecider =
    decidesB2b &&
    (!!b2bApprovalStatus?.isApprover || !!b2bApprovalStatus?.isCouncilMember);
  const pendingB2bApprovals = b2bApprovalStatus?.pendingCount ?? 0;

  const menuItems = useMemo<MenuItem[]>(() => {
    if (!data || userRolName.length === 0) {
      return [];
    }

    // En colapsado el tamaño real lo fija el wrapper del ícono (responsive).
    const iconSize = 20;

    const approvalsItem: MenuItem[] =
      isExpenseApprover && userRole === "owner"
        ? [
            {
              id: "expense-approvals",
              key: "expense-approvals",
              label: "Aprobar gastos",
              icon: <FaMoneyBills size={iconSize} />,
              route: route.myExpenseApprovals,
            },
          ]
        : [];

    const b2bApprovalsItem: MenuItem[] = isB2bDecider
      ? [
          {
            id: "b2b-approvals",
            key: "b2b-approvals",
            label: "Contrataciones",
            icon: <FaHandshake size={iconSize} />,
            route: route.myB2bApprovals,
          },
        ]
      : [];

    const catalogItems = data
      .filter((item: Sidebarresponse) => {
        // solo activos
        if (!item.isActive) {
          return false;
        }

        // validar rol
        if (item.role !== userRole) {
          return false;
        }

        // ocultar subusuario
        if (item.key === "subusuario" && userReside) {
          return false;
        }

        // ocultar concejo
        if (
          (item.key === "concejo" || item.key === "concejo-owner") &&
          userConcejo
        ) {
          return false;
        }

        /*
          Módulos que dependen del plan (foro, locales). El catálogo del
          sidebar los trae para todos los conjuntos; en plan básico no se
          listan. Mientras el plan carga, `usePlanFeatures` devuelve lo más
          restrictivo, así que no alcanzan a aparecer y luego desaparecer.
        */
        if (!isRouteAllowedByPlan(item.route, planFeatures)) {
          return false;
        }

        return true;
      })
      .sort((a, b) => a.order - b.order)
      .map((item: Sidebarresponse) => {
        const IconComponent = iconMap[item.icon];

        return {
          id: item.id,
          key: item.key,
          label: item.label.startsWith("sidebar.") ? t(item.label) : item.label,
          icon: IconComponent ? <IconComponent size={iconSize} /> : null,
          route: item.route,
        };
      });

    // Convivencia tampoco sale del catálogo: cualquier residente puede ser
    // peticionario o convocado, y va con el plan del consejo.
    const convivenciaItem: MenuItem[] =
      ["owner", "tenant", "resident", "employee"].includes(userRole ?? "") &&
      isRouteAllowedByPlan(route.myConvivencia, planFeatures)
        ? [
            {
              id: "convivencia",
              key: "convivencia",
              label: "Convivencia",
              icon: <FaPeopleArrows size={iconSize} />,
              route: route.myConvivencia,
            },
          ]
        : [];

    // Consumo de Lary y de WhatsApp y sus paquetes: los compra la
    // administración, así que solo se lista para ella.
    const usageCreditsItem: MenuItem[] =
      userRole === "employee"
        ? [
            {
              id: "usage-credits",
              key: "usage-credits",
              label: "Lary y WhatsApp",
              icon: <FaRobot size={iconSize} />,
              route: route.myUsageCredits,
            },
          ]
        : [];

    // El contador consulta las finanzas. No sale del catálogo del backend
    // porque el catálogo es una fila por rol en la base de prod, y así no hay
    // que sembrarle filas a cada conjunto.
    const accountantItems: MenuItem[] =
      userRole === "accountant"
        ? [
            {
              id: "accountant-fees",
              key: "accountant-fees",
              label: "Cuotas y cartera",
              icon: <MdPayments size={iconSize} />,
              route: route.myfees,
            },
            {
              id: "accountant-expenses",
              key: "accountant-expenses",
              label: "Gastos",
              icon: <FaMoneyBills size={iconSize} />,
              route: route.myBills,
            },
          ]
        : [];

    // Exporte del mes, cierre de meses y plan de cuentas: del contador y de
    // la administración, que hace sus veces si el conjunto no tiene contador.
    const accountingItem: MenuItem[] =
      userRole === "accountant" || userRole === "employee"
        ? [
            {
              id: "accounting",
              key: "accounting",
              label: "Contabilidad",
              icon: <FaCalculator size={iconSize} />,
              route: route.myAccounting,
            },
          ]
        : [];

    return [
      ...catalogItems,
      ...accountantItems,
      ...accountingItem,
      ...approvalsItem,
      ...b2bApprovalsItem,
      ...convivenciaItem,
      ...usageCreditsItem,
    ];
  }, [
    data,
    isCollapsed,
    t,
    userRole,
    userReside,
    userConcejo,
    userRolName.length,
    planFeatures,
    isExpenseApprover,
    isB2bDecider,
  ]);

  const menuRoutes = useMemo(() => menuItems.map((i) => i.route), [menuItems]);
  const { pqrUnread, nextPaymentDays } = useSidebarBadges(menuRoutes);

  const paymentDayColor =
    nextPaymentDays !== null
      ? nextPaymentDays <= 3
        ? "bg-red-100 text-red-700"
        : nextPaymentDays <= 7
          ? "bg-yellow-100 text-yellow-700"
          : "bg-green-100 text-green-700"
      : "";

  const profileGradient =
    userRole === "owner"
      ? "bg-gradient-to-br from-green-700 via-green-600 to-emerald-500"
      : userRole === "employee"
        ? "bg-gradient-to-br from-cyan-700 via-cyan-600 to-teal-500"
        : "bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-500";

  /**
   * En temporada (Halloween, Navidad...) la tarjeta de perfil deja el color
   * del rol y toma el degradado de la fecha, con sus adornos y el saludo.
   */
  const season = useSeasonalTheme();

  const profileRingOffset = season
    ? "ring-offset-transparent"
    : userRole === "owner"
      ? "ring-offset-green-600"
      : userRole === "employee"
        ? "ring-offset-cyan-600"
        : "ring-offset-blue-600";

  const handleSectionClick = (id: string, path: string) => {
    setActiveSection(id);

    startTransition(() => {
      router.push(path);
    });
  };

  if (!isReady || userRolName.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col h-full z-0">
      {isMobile && !isCollapsed && (
        <div className="absolute inset-0 bg-black/20 z-0 rounded-r-lg"></div>
      )}

      <div className="flex justify-between bg-transparent">
        <GiHamburgerMenu
          size={20}
          className="text-cyan-700 hover:text-cyan-900 dark:text-cyan-300 dark:hover:text-cyan-200 cursor-pointer ml-2 z-30 relative transition"
          onClick={() => setIsCollapsed(!isCollapsed)}
        />
      </div>

      <AlertFlag />

      <section
        className={`
          transition-all duration-300 flex flex-col items-center
          rounded-2xl border border-slate-200 dark:border-white/10 backdrop-blur-2xl
          shadow-sm dark:shadow-[0_0_30px_rgba(34,211,238,0.1)]
          ${isCollapsed ? "w-[40px] md:w-[60px]" : "w-[210px]"}
          ${
            isMobile && !isCollapsed
              ? "fixed z-20 h-[100dvh] left-0 top-0 w-4/5 bg-white/95 dark:bg-slate-950/90"
              : "flex-1 min-h-0 relative bg-white/70 dark:bg-white/[0.03]"
          }
          overflow-hidden
        `}
      >
        {!isCollapsed && (
          <>
            {/* User profile card */}
            <div className="w-full relative">
              <div
                className={`w-full ${season ? "" : profileGradient} px-3 pt-3 pb-2 flex flex-col items-center relative overflow-hidden`}
                style={
                  season
                    ? {
                        backgroundImage: `linear-gradient(135deg, ${season.colors.from}, ${season.colors.to})`,
                      }
                    : undefined
                }
              >
                {/* Decorative blobs */}
                <div className="absolute -top-5 -right-5 w-20 h-20 bg-white/10 rounded-full pointer-events-none" />
                <div className="absolute -bottom-6 -left-6 w-16 h-16 bg-cyan-900/20 rounded-full pointer-events-none" />

                {season && (
                  <SeasonalParticles
                    theme={season}
                    count={7}
                    variant="float"
                    className="opacity-60"
                  />
                )}

                {/* Business icon */}
                <img
                  src="/icongreen.png"
                  alt="negocio"
                  className="absolute cursor-pointer top-2 right-2 w-8 h-8 rounded-full object-cover border-2 border-white/60 shadow-md"
                  onClick={() => router.push(route.complexes)}
                />

                {/* Avatar with glow ring */}
                <div
                  className="relative cursor-pointer group"
                  data-guide="profile-menu"
                  onClick={() => setOpen(!open)}
                >
                  <div
                    className={`ring-[3px] ring-white/70 ring-offset-[3px] ${profileRingOffset} rounded-full shadow-lg shadow-cyan-900/40 transition-transform duration-200 group-hover:scale-105`}
                  >
                    <Avatar
                      src={fileName ?? "/nameImage.png"}
                      alt={`${userName} ${userLastName}`}
                      size="md"
                      border="thick"
                      shape="round"
                    />
                  </div>
                  {/* Online indicator */}
                  <span className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 bg-emerald-400 border-2 border-white rounded-full shadow-sm" />
                </div>

                {/* Name */}
                <Text
                  font="bold"
                  size="md"
                  colVariant="on"
                  className="relative mt-2"
                >
                  {userName} {userLastName}
                </Text>

                {season && (
                  <div
                    title={season.message}
                    className="relative mt-1 flex max-w-full items-center gap-1.5 rounded-full bg-black/20 px-2.5 py-0.5 text-xs font-bold text-white"
                  >
                    <span aria-hidden className="season-wiggle">
                      {season.emoji}
                    </span>
                    <span className="truncate">{season.greeting}</span>
                  </div>
                )}

                {/* Conjunto name */}
                {userConjunto &&
                  (hasRole("employee") ||
                    hasRole("owner") ||
                    hasRole("porter")) &&
                  (userRole === "employee" ||
                    userRole === "owner" ||
                    userRole === "porter") && (
                    <div className="mt-1.5 flex items-center gap-1.5 max-w-full">
                      <div className="px-2.5 py-0.5 rounded-full text-sm font-medium bg-white/20 text-white/90 backdrop-blur-sm min-w-0 flex-1">
                        <MarqueeText text={userConjunto} />
                      </div>
                      {hasRole("employee") && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            router.push(route.myEmergency);
                          }}
                          title="Emergencias"
                          data-guide="emergency"
                          className="flex-shrink-0 p-1 rounded-full bg-red-500/30 hover:bg-red-500/70 text-red-300 hover:text-white transition-colors"
                        >
                          <MdWarning size={14} />
                        </button>
                      )}
                    </div>
                  )}
              </div>

              {/* Dropdown */}
              {open && (
                <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1 bg-slate-900/90 backdrop-blur-xl text-white shadow-xl rounded-2xl p-2 w-48 z-50 border border-white/10">
                  <Button
                    size="sm"
                    variant="soft"
                    className="w-full justify-start"
                    onClick={() => handleNavigate("profile", route.myvip)}
                    disabled={loading !== null}
                  >
                    {loading === "profile" ? <ImSpinner9 /> : "Mi perfil"}
                  </Button>

                  {(hasRole("owner") || hasRole("tenant")) && (
                    <Button
                      size="sm"
                      variant="soft"
                      className="w-full justify-start"
                      onClick={() =>
                        handleNavigate("market", route.myAdvertisement)
                      }
                      disabled={loading !== null}
                    >
                      {loading === "market" ? <ImSpinner9 /> : "Marketplace"}
                    </Button>
                  )}

                  {hasRole("owner") && (
                    <Button
                      size="sm"
                      variant="soft"
                      className="w-full justify-start"
                      onClick={() =>
                        handleNavigate("favorites", route.myfavorites)
                      }
                      disabled={loading !== null}
                    >
                      {loading === "favorites" ? (
                        <ImSpinner9 />
                      ) : (
                        "Mis favoritos"
                      )}
                    </Button>
                  )}

                  {(hasRole("owner") || hasRole("tenant")) && (
                    <Button
                      size="sm"
                      variant="soft"
                      className="w-full justify-start"
                      onClick={() => handleNavigate("store", route.myStore)}
                      disabled={loading !== null}
                    >
                      {loading === "store" ? <ImSpinner9 /> : "Comercio"}
                    </Button>
                  )}

                  {/* Obras que se cotizan (pisos, cocinas…): aparte de la
                      tienda porque no se compra con precio fijo. */}
                  {(hasRole("owner") ||
                    hasRole("tenant") ||
                    hasRole("resident")) && (
                    <Button
                      size="sm"
                      variant="soft"
                      className="w-full justify-start"
                      onClick={() =>
                        handleNavigate("homeServices", route.myHomeServices)
                      }
                      disabled={loading !== null}
                    >
                      {loading === "homeServices" ? <ImSpinner9 /> : "Tu hogar"}
                    </Button>
                  )}

                  {/* Ofrecer su celda o alquilar la de otro residente. */}
                  {(hasRole("owner") ||
                    hasRole("tenant") ||
                    hasRole("resident")) && (
                    <Button
                      size="sm"
                      variant="soft"
                      className="w-full justify-start"
                      onClick={() =>
                        handleNavigate("parkingMarket", route.myParkingMarket)
                      }
                      disabled={loading !== null}
                    >
                      {loading === "parkingMarket" ? <ImSpinner9 /> : "Parqueaderos"}
                    </Button>
                  )}

                  {/* Reservar es de cualquiera con cuenta. */}
                  <Button
                    size="sm"
                    variant="soft"
                    className="w-full justify-start"
                    onClick={() =>
                      handleNavigate("vacations", route.myvacations)
                    }
                    disabled={loading !== null}
                  >
                    {loading === "vacations" ? (
                      <ImSpinner9 />
                    ) : (
                      "Mis vacaciones"
                    )}
                  </Button>

                  <Button
                    size="sm"
                    variant="soft"
                    className="w-full justify-start"
                    onClick={() => handleNavigate("conjuntos", route.ensemble)}
                    disabled={loading !== null}
                  >
                    {loading === "conjuntos" ? "Cargando..." : "Mis conjuntos"}
                  </Button>

                  <LogoutPage />
                </div>
              )}
            </div>
          </>
        )}

        {/* min-h-0 es lo que permite que este hijo flex se encoja: sin él el
            div crece con su contenido y overflow-y-auto nunca llega a scrollear. */}
        <div
          onScroll={() => setTooltip(null)}
          className={`w-full flex-1 min-h-0 overflow-y-auto overscroll-contain no-scrollbar pb-4 ${
            isCollapsed ? "px-1 pt-1" : "px-2"
          }`}
        >
          {menuItems.map((item) => {
            const isPqrItem =
              item.route === route.mypqr || item.route === route.myAllPqr;
            const isFeesItem =
              item.route === route.myvip || item.route === route.myfees;
            const approvalsBadge =
              item.route === route.myExpenseApprovals
                ? pendingExpenseApprovals
                : item.route === route.myB2bApprovals
                  ? pendingB2bApprovals
                  : 0;

            return (
              <div
                key={item.id}
                data-guide-route={item.route}
                aria-label={isCollapsed ? item.label : undefined}
                onClick={() => handleSectionClick(item.id, item.route)}
                onMouseEnter={(e) => showTooltip(e, item.label)}
                onMouseLeave={() => setTooltip(null)}
                className={`relative flex items-center font-bold rounded-lg cursor-pointer transition-colors ${
                  isCollapsed
                    ? "justify-center p-1 md:p-2 mb-1"
                    : "gap-2 p-2 mt-0"
                } ${
                  activeSection === item.id
                    ? "bg-cyan-500/10 border border-cyan-500/40 text-cyan-800 dark:bg-cyan-400/15 dark:border-cyan-400/30 dark:text-cyan-200 dark:shadow-[0_0_15px_rgba(34,211,238,0.15)]"
                    : "text-slate-700 hover:bg-slate-900/5 hover:text-cyan-800 dark:text-slate-200 dark:hover:bg-white/5 dark:hover:text-cyan-200"
                }`}
              >
                <span
                  className={`flex shrink-0 items-center justify-center ${
                    isCollapsed
                      ? "[&>svg]:h-5 [&>svg]:w-5 md:[&>svg]:h-6 md:[&>svg]:w-6"
                      : ""
                  }`}
                >
                  {item.icon}
                </span>

                {/* dot indicators when collapsed */}
                {isCollapsed &&
                  ((isPqrItem && pqrUnread > 0) || approvalsBadge > 0) && (
                    <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
                  )}
                {isCollapsed && isFeesItem && nextPaymentDays !== null && (
                  <span
                    className={`absolute top-1 right-1 w-2 h-2 rounded-full ${
                      nextPaymentDays <= 3
                        ? "bg-red-500"
                        : nextPaymentDays <= 7
                          ? "bg-yellow-400"
                          : "bg-green-400"
                    }`}
                  />
                )}

                {!isCollapsed && <Text size="sm">{item.label}</Text>}

                {/* badges when expanded */}
                {!isCollapsed &&
                  ((isPqrItem && pqrUnread > 0) || approvalsBadge > 0) && (
                    <span className="ml-auto bg-red-500 text-white text-xs font-bold rounded-full px-1.5 py-0.5 min-w-[18px] text-center leading-none">
                      {approvalsBadge || pqrUnread}
                    </span>
                  )}
                {!isCollapsed && isFeesItem && nextPaymentDays !== null && (
                  <span
                    className={`ml-auto text-xs font-bold rounded px-1.5 py-0.5 leading-none ${paymentDayColor}`}
                  >
                    {nextPaymentDays}d
                  </span>
                )}

                {isPending && activeSection === item.id && (
                  <ImSpinner9 className="animate-spin ml-auto" />
                )}
              </div>
            );
          })}
        </div>
      </section>

      {isCollapsed && <SidebarTooltip tooltip={tooltip} />}
    </div>
  );
}
