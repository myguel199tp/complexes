"use client";

import { Title, Text, Badge } from "complexes-next-components";
import React from "react";
import { useLanguage } from "@/app/hooks/useLanguage";
import { FaShieldAlt, FaBell, FaChartLine } from "react-icons/fa";

/**
 * Cartera y morosidad por plan.
 *
 * Antes describía un "ecosistema preventivo" con alertas por riesgo y
 * comparativos históricos que la plataforma no tiene, y decía "sin procesos
 * legales" cuando Oro y Platino traen proceso jurídico de cobro. Lo de cada
 * plan sale del backend: `planFeatures()` (cartera, jurídico, auditoría y
 * convenios desde Oro) y `MONTHLY_COLLECTION_REMINDERS` (cobros por unidad).
 */
export default function Page() {
  const { language } = useLanguage();
  return (
    <section className="space-y-12">
      <header
        key={language}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-cyan-800 to-cyan-600 px-8 py-10 shadow-xl text-white"
      >
        <div className="max-w-3xl space-y-4">
          <Badge className="bg-white/20 text-white">Cartera y morosidad</Badge>

          <Title size="md" font="bold">
            Herramientas contra la morosidad
          </Title>

          <Text className="text-cyan-100">
            La administración ve quién debe y gestiona el cobro desde la
            plataforma. El dinero de las cuotas va directo a la cuenta del
            conjunto.
          </Text>
        </div>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border bg-white p-6 shadow-sm space-y-3">
          <Text>
            Globaliaph no cobra a nombre del conjunto ni asume su cartera: pone
            las herramientas para que la administración lo haga.
          </Text>

          <Text className="text-gray-600">
            Cuánto de eso trae el conjunto depende de su plan.
          </Text>
        </div>

        <div className="rounded-xl bg-gray-50 p-6 shadow-sm space-y-4">
          <Title size="sm" font="bold">
            Qué hace la plataforma
          </Title>

          <div className="space-y-3">
            <div className="flex gap-3 items-start">
              <FaChartLine className="text-cyan-700 mt-1" />
              <Text>
                Cuotas por unidad y estado de cuenta de cada propietario.
              </Text>
            </div>

            <div className="flex gap-3 items-start">
              <FaBell className="text-cyan-700 mt-1" />
              <Text>Desde Oro, cobro a la unidad por correo y notificación.</Text>
            </div>

            <div className="flex gap-3 items-start">
              <FaShieldAlt className="text-cyan-700 mt-1" />
              <Text>Paz y salvo solo para quien está al día con el conjunto.</Text>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <Title size="md" font="bold">
          Por plan
        </Title>

        <div className="grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border bg-white p-6 shadow-sm space-y-4">
            <Title size="sm" font="bold">
              🩵 Básico
            </Title>

            <Text className="text-gray-600">
              Lo esencial: saber qué se debe y registrar el pago.
            </Text>

            <ul className="space-y-2 text-sm">
              <li>• Cuotas de administración por unidad</li>
              <li>• Registro de pagos con comprobante</li>
              <li>• Estado de cuenta del propietario</li>
              <li>• Llamados de atención y multas</li>
            </ul>
          </div>

          <div className="rounded-2xl border bg-yellow-50 p-6 shadow-sm space-y-4">
            <Title size="sm" font="bold">
              🟡 Oro
            </Title>

            <Text className="text-gray-700">
              Suma la gestión de cartera y el cobro.
            </Text>

            <ul className="space-y-2 text-sm">
              <li>• Cartera: quién debe, cuánto y desde cuándo</li>
              <li>• Cobro a la unidad: 1 al mes por unidad</li>
              <li>• Proceso jurídico de cobro</li>
              <li>• Auditoría de las cuotas</li>
              <li>• Convenios de recaudo bancario</li>
            </ul>
          </div>

          <div className="relative rounded-2xl border-2 border-purple-500 bg-purple-50 p-6 shadow-lg space-y-4">
            <Badge className="absolute -top-3 right-4 bg-purple-600 text-white">
              Recomendado
            </Badge>

            <Title size="sm" font="bold">
              💎 Platino
            </Title>

            <Text className="text-gray-700">
              Todo lo de Oro, con más cobros al mes.
            </Text>

            <ul className="space-y-2 text-sm">
              <li>• Todo lo de Oro</li>
              <li>• Cobro a la unidad: 2 al mes por unidad</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-gray-100 p-6 space-y-2">
        <Text className="text-sm text-gray-700">
          Cada cobro le llega al propietario por correo y como notificación en
          la app.
        </Text>

        <Text className="text-sm text-gray-700">
          Globaliaph no actúa como entidad de cobro ni asume cartera en ningún
          caso.
        </Text>
      </div>
    </section>
  );
}
