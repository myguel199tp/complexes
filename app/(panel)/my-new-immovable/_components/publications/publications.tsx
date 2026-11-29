/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useMemo, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import useQueryInternInmovable from "./useQueryInternInmovable";
import MessageNotData from "@/app/components/messageNotData";
import { fileUrl } from "@/app/helpers/fileUrl";
import { Text, Title } from "complexes-next-components";
import { useAlertStore } from "@/app/components/store/useAlertStore";
import RegisterOptions from "../property/_components/regsiter-options";
import {
  SaleUpdate,
  deleteSale,
  updateSale,
} from "../../services/inmovableInfoService";

interface Publication {
  id: string;
  codigo?: string;
  ofert?: string;
  price: number;
  currency: string;
  administration?: string;
  neighborhood: string;
  city: string;
  description: string;
  phone?: string;
  room?: string;
  restroom?: string;
  parking?: string;
  area: number;
  videoUrl?: string;
  files?: string[];
  endAt?: string;
}

const QUERY_KEY = "query_intern_inmobable";

const money = (value: number, currency = "COP") =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: currency || "COP",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

/** "Vence el 27 de diciembre" o "Vencida": cada publicación dura 30 días. */
function expiryLabel(endAt?: string) {
  if (!endAt) return null;
  const end = new Date(endAt);
  if (Number.isNaN(end.getTime())) return null;
  const expired = end.getTime() <= Date.now();
  const days = Math.ceil((end.getTime() - Date.now()) / 86_400_000);
  return {
    expired,
    soon: !expired && days <= 5,
    text: expired
      ? "Vencida: ya no se muestra"
      : `Vence el ${end.toLocaleDateString("es-CO", { day: "numeric", month: "long" })}`,
  };
}

const inputClass =
  "w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-semibold text-gray-700 dark:text-gray-300">{label}</span>
      {children}
    </label>
  );
}

function EditModal({
  publication,
  onClose,
}: {
  publication: Publication;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const showAlert = useAlertStore((state) => state.showAlert);
  const { roomOptions, restroomOptions, parkingOptions } = RegisterOptions();
  const [form, setForm] = useState({
    price: String(publication.price || ""),
    administration: publication.administration ?? "",
    area: String(publication.area || ""),
    room: publication.room ?? "",
    restroom: publication.restroom ?? "",
    parking: publication.parking ?? "",
    phone: publication.phone ?? "",
    // Publicaciones viejas guardaron el texto "undefined" sin enlace.
    videoUrl:
      publication.videoUrl && publication.videoUrl !== "undefined"
        ? publication.videoUrl
        : "",
    description: publication.description ?? "",
  });

  const set =
    (key: keyof typeof form) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >,
    ) =>
      setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const price = Number(form.price.replace(/\D/g, "")) || 0;
  const area = Number(form.area) || 0;
  const invalid = price <= 0 || area <= 0 || !form.description.trim();

  const save = useMutation({
    mutationFn: () => {
      const data: SaleUpdate = {
        price,
        area,
        administration: form.administration.replace(/\D/g, ""),
        phone: form.phone.trim(),
        description: form.description.trim(),
        ...(form.room ? { room: form.room } : {}),
        ...(form.restroom ? { restroom: form.restroom } : {}),
        ...(form.parking ? { parking: form.parking } : {}),
        ...(form.videoUrl.trim() ? { videoUrl: form.videoUrl.trim() } : {}),
      };
      return updateSale(publication.id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
      showAlert("Publicación actualizada", "success");
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!invalid) save.mutate();
        }}
        className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto"
      >
        <Title as="h2" size="xs" font="bold" className="mb-4">
          Editar publicación
        </Title>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label={`Precio (${publication.currency || "COP"})`}>
            <input
              inputMode="numeric"
              className={inputClass}
              value={form.price}
              onChange={set("price")}
            />
          </Field>
          <Field label="Administración al mes">
            <input
              inputMode="numeric"
              className={inputClass}
              value={form.administration}
              onChange={set("administration")}
            />
          </Field>
          <Field label="Área (m²)">
            <input
              inputMode="numeric"
              className={inputClass}
              value={form.area}
              onChange={set("area")}
            />
          </Field>
          <Field label="Teléfono de contacto">
            <input
              inputMode="tel"
              className={inputClass}
              value={form.phone}
              onChange={set("phone")}
            />
          </Field>
          <Field label="Habitaciones">
            <select className={inputClass} value={form.room} onChange={set("room")}>
              <option value="">Sin cambiar</option>
              {roomOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Baños">
            <select
              className={inputClass}
              value={form.restroom}
              onChange={set("restroom")}
            >
              <option value="">Sin cambiar</option>
              {restroomOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Parqueaderos">
            <select
              className={inputClass}
              value={form.parking}
              onChange={set("parking")}
            >
              <option value="">Sin cambiar</option>
              {parkingOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Enlace de video (YouTube)">
            <input
              className={inputClass}
              value={form.videoUrl}
              onChange={set("videoUrl")}
              placeholder="https://youtube.com/..."
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Descripción">
              <textarea
                rows={4}
                className={inputClass}
                value={form.description}
                onChange={set("description")}
              />
            </Field>
          </div>
        </div>

        <Text size="xs" className="text-gray-500 dark:text-gray-400 mt-3">
          Las fotos y el video subido no se cambian aquí.
        </Text>

        {save.isError && (
          <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
            {(save.error as Error)?.message || "No se pudo guardar."}
          </p>
        )}

        <div className="flex justify-end gap-3 mt-6">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-800 dark:text-gray-200"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={invalid || save.isLoading}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg"
          >
            {save.isLoading ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </form>
    </div>
  );
}

function DeleteModal({
  publication,
  onClose,
}: {
  publication: Publication;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const showAlert = useAlertStore((state) => state.showAlert);

  const remove = useMutation({
    mutationFn: () => deleteSale(publication.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
      // Borrar una gratis libera su cupo: la cotización cambia.
      queryClient.invalidateQueries({ queryKey: ["sales-publication-quote"] });
      showAlert("Publicación eliminada", "success");
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-md">
        <Title as="h2" size="xs" font="bold" colVariant="danger" className="mb-4">
          Eliminar publicación
        </Title>
        <Text size="sm" className="text-gray-600 dark:text-gray-300">
          ¿Seguro que quieres eliminarla? No se puede deshacer, y si la pagaste
          el cobro no se devuelve.
        </Text>
        <Text size="sm" font="semi" className="mt-3">
          {publication.neighborhood}, {publication.city}
        </Text>

        {remove.isError && (
          <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
            {(remove.error as Error)?.message || "No se pudo eliminar."}
          </p>
        )}

        <div className="flex justify-end gap-3 mt-6">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-800 dark:text-gray-200"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => remove.mutate()}
            disabled={remove.isLoading}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white rounded-lg"
          >
            {remove.isLoading ? "Eliminando…" : "Eliminar"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Publications() {
  const { data } = useQueryInternInmovable();
  const [editing, setEditing] = useState<Publication | null>(null);
  const [deleting, setDeleting] = useState<Publication | null>(null);

  const publications = useMemo<Publication[]>(
    () =>
      ((data ?? []) as unknown as Publication[]).map((item) => ({
        ...item,
        price: Number(item.price),
        area: Number(item.area),
      })),
    [data],
  );

  const getImageUrl = (filename: string) =>
    fileUrl(filename.replace(/^.*[\\/]/, ""));

  if (!publications.length) {
    return (
      <div className="text-center py-10 text-gray-500">
        <MessageNotData />
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-4 w-full">
        {publications.map((item) => {
          const expiry = expiryLabel(item.endAt);

          return (
            <div
              key={item.id}
              className={`bg-white dark:bg-gray-900 rounded-2xl shadow-md overflow-hidden hover:shadow-lg transition ${
                expiry?.expired ? "opacity-70" : ""
              }`}
            >
              <div className="grid grid-cols-3 gap-1 auto-rows-[120px] p-2">
                {item.files?.map((file, index) => (
                  <img
                    key={index}
                    src={getImageUrl(file)}
                    className={`w-full h-full object-cover rounded-md ${
                      index === 0 ? "col-span-2 row-span-2" : ""
                    }`}
                    alt={`Foto ${index + 1}`}
                  />
                ))}
              </div>

              <div className="p-5">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="rounded-full bg-gray-100 dark:bg-gray-800 px-2 py-0.5 text-xs font-semibold text-gray-700 dark:text-gray-300">
                    {item.ofert === "1" ? "Venta" : "Arriendo"}
                    {item.codigo ? ` · ${item.codigo}` : ""}
                  </span>
                  {expiry && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        expiry.expired
                          ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
                          : expiry.soon
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                            : "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                      }`}
                    >
                      {expiry.text}
                    </span>
                  )}
                </div>

                <Title as="h2" size="xs" font="bold" className="text-gray-900 dark:text-gray-100">
                  {money(item.price, item.currency)}
                </Title>

                <Text size="sm" className="text-gray-500 dark:text-gray-400 mt-1">
                  {item.neighborhood}, {item.city}
                </Text>

                <Text size="sm" className="text-gray-600 dark:text-gray-300 mt-3 line-clamp-3">
                  {item.description}
                </Text>

                <div className="flex justify-between mt-4 py-3 border-y border-gray-200 dark:border-gray-700 text-sm text-gray-700 dark:text-gray-300">
                  <span>🚪 {item.room ?? "—"} Hab</span>
                  <span>🛁 {item.restroom ?? "—"} Baños</span>
                  <span>📐 {item.area} m²</span>
                </div>

                <div className="flex gap-3 mt-5">
                  <button
                    type="button"
                    className="flex-1 flex items-center justify-center gap-2 bg-blue-600 text-white py-3 rounded-xl hover:bg-blue-700"
                    onClick={() => setEditing(item)}
                  >
                    <Pencil size={18} />
                    Editar
                  </button>

                  <button
                    type="button"
                    className="flex-1 flex items-center justify-center gap-2 bg-red-600 text-white py-3 rounded-xl hover:bg-red-700"
                    onClick={() => setDeleting(item)}
                  >
                    <Trash2 size={18} />
                    Eliminar
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {editing && (
        <EditModal publication={editing} onClose={() => setEditing(null)} />
      )}
      {deleting && (
        <DeleteModal publication={deleting} onClose={() => setDeleting(null)} />
      )}
    </>
  );
}
