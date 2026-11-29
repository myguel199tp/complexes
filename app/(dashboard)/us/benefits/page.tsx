"use client";

import { Title, Text } from "complexes-next-components";
import React from "react";
import { useLanguage } from "@/app/hooks/useLanguage";

export default function Page() {
  const { language } = useLanguage();

  return (
    <section className="space-y-12">
      <header
        key={language}
        className="relative overflow-hidden rounded-2xl p-8 shadow-xl"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-cyan-700 via-cyan-600 to-blue-700 opacity-90" />
        <div className="absolute inset-0 blur-2xl bg-cyan-400/30" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <Title size="sm" font="bold" className="text-white">
              Lo que el plan cambia para los residentes
            </Title>
            <Text className="text-cyan-100 mt-2 max-w-xl">
              Renta vacacional, publicidad y aliados: qué recibe cada residente
              según el plan de su conjunto.
            </Text>
          </div>
        </div>
      </header>

      {/* Antes prometía un "beneficio base del club" pagado al conjunto
          "incluso en periodos sin reservas" y beneficios "según el nivel de
          uso". Nada de eso existe en el backend: lo que el plan sí cambia es
          la comisión de la renta vacacional (`vacation-commission.ts`), los
          cupos de publicación y la publicidad (`ad-policy.ts`). */}
      <section className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2 bg-white rounded-2xl p-8 shadow-lg">
          <Text className="text-gray-800 leading-relaxed">
            El residente que publica su vivienda para estadías cortas paga una
            comisión por cada reserva. Esa comisión baja cuanto más alto es el
            plan pagado del conjunto donde está el inmueble.
          </Text>

          <Text className="text-gray-600 mt-4">
            El plan también define cuántas publicaciones puede tener cada
            residente y cuánta publicidad de comercios ve en la app.
          </Text>
        </div>

        <div className="bg-gradient-to-br from-cyan-50 to-blue-50 rounded-2xl p-8 shadow-inner">
          <Title size="xs" font="bold">
            En todos los planes
          </Title>
          <Text className="mt-3 text-gray-700">
            Aliados B2C que venden a las familias y proveedores B2B para la
            copropiedad, con contratación directa entre el conjunto y el
            proveedor.
          </Text>
        </div>
      </section>

      <section className="grid md:grid-cols-2 gap-6">
        <Card title="Herramientas para el conjunto">
          <ul className="space-y-3">
            <ListItem text="Reservas de renta vacacional que el anfitrión confirma o cancela desde la app." />
            <ListItem text="Control de accesos de visitantes con registro de quién entró y cuándo." />
            <ListItem text="Llamados de atención y multas por incumplir el reglamento." />
          </ul>
        </Card>

        <Card title="Quién paga la comisión">
          <Text>
            La paga el anfitrión sobre cada reserva, no el conjunto. Se calcula
            con el plan pagado del conjunto donde está el inmueble.
          </Text>
        </Card>
      </section>

      <section className="bg-white rounded-2xl p-8 shadow-xl space-y-6">
        <Title size="sm" font="bold">
          Por plan
        </Title>

        <div className="grid md:grid-cols-3 gap-6">
          <PlanCard title="🩵 Plan Básico" color="cyan">
            Comisión de renta vacacional del 15 %. Hasta 2 publicaciones
            vacacionales por residente. Publicidad de comercios en todos los
            formatos.
          </PlanCard>

          <PlanCard title="🟡 Plan Oro" color="yellow">
            Comisión del 12 %. Hasta 5 publicaciones vacacionales por
            residente. Sin anuncios de pantalla completa.
          </PlanCard>

          <PlanCard title="💎 Plan Platino" color="purple">
            Comisión del 10 %. Hasta 15 publicaciones vacacionales por
            residente. Publicidad mínima, solo en las secciones de compras.
          </PlanCard>
        </div>
      </section>

      <section className="bg-gray-50 rounded-2xl p-8 shadow-inner space-y-4">
        <Title size="sm" font="bold">
          Condiciones generales
        </Title>

        <Text>Porcentajes vigentes para Colombia.</Text>

        <Text>
          Una degustación de plan no cambia la comisión: cuenta el plan que el
          conjunto paga.
        </Text>
      </section>
    </section>
  );
}

function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-2xl p-8 shadow-lg space-y-4">
      <Title size="xs" font="bold">
        {title}
      </Title>
      {children}
    </div>
  );
}

function ListItem({ text }: { text: string }) {
  return (
    <li className="flex gap-3 items-start">
      <span className="mt-1 text-cyan-600">✔</span>
      <Text>{text}</Text>
    </li>
  );
}

function PlanCard({
  title,
  children,
  color,
}: {
  title: string;
  children: React.ReactNode;
  color: "cyan" | "yellow" | "purple";
}) {
  const colors = {
    cyan: "from-cyan-50 to-cyan-100",
    yellow: "from-yellow-50 to-yellow-100",
    purple: "from-purple-50 to-purple-100",
  };

  return (
    <div
      className={`rounded-xl p-6 bg-gradient-to-br ${colors[color]} shadow-md`}
    >
      <Text font="bold">{title}</Text>
      <Text className="mt-2">{children}</Text>
    </div>
  );
}
