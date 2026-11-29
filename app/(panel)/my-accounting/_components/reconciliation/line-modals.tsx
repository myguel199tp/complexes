"use client";

import { useMemo, useState } from "react";
import { Modal } from "complexes-next-components";
import { modal } from "@/app/(panel)/my-b2b/_components/b2b-ui";
import {
  EXPLANATIONS,
  ReconciliationCandidate,
  ReconciliationLine,
} from "../../services/accountingService";

const money = (value: number) =>
  value.toLocaleString("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  });

const dayNumber = (date: string) => {
  const [y, m, d] = date.slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
};

function Buttons({
  busy,
  confirm,
  disabled,
  onCancel,
  onConfirm,
}: {
  busy: boolean;
  confirm: string;
  disabled?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="flex justify-end gap-2">
      <button
        type="button"
        onClick={onCancel}
        className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
      >
        Cancelar
      </button>
      <button
        type="button"
        disabled={busy || disabled}
        onClick={onConfirm}
        className="rounded-md bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
      >
        {busy ? "Guardando…" : confirm}
      </button>
    </div>
  );
}

/**
 * Conciliar a mano una línea del banco: se escoge uno o varios movimientos de
 * la plataforma del mismo tipo (entradas con pagos de residentes, salidas con
 * pagos de gastos). Los más parecidos en valor y fecha van primero.
 */
export function MatchModal({
  line,
  available,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  line: ReconciliationLine;
  available: ReconciliationCandidate[];
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (ids: string[]) => void;
}) {
  const kind = line.amount > 0 ? "income" : "expense_payment";
  const target = Math.abs(line.amount);
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState("");

  const options = useMemo(() => {
    const term = search.trim().toLowerCase();
    return available
      .filter((item) => item.kind === kind)
      .filter(
        (item) =>
          !term ||
          `${item.label} ${item.detail}`.toLowerCase().includes(term) ||
          String(item.amount).includes(term),
      )
      .sort(
        (a, b) =>
          Math.abs(a.amount - target) - Math.abs(b.amount - target) ||
          Math.abs(dayNumber(a.date) - dayNumber(line.date)) -
            Math.abs(dayNumber(b.date) - dayNumber(line.date)),
      )
      .slice(0, 50);
  }, [available, kind, search, target, line.date]);

  const chosen = available.filter((item) => selected.includes(item.key));
  const total = chosen.reduce((acc, item) => acc + item.amount, 0);
  const difference = Math.round((total - target) * 100) / 100;

  return (
    <Modal
      isOpen
      onClose={onClose}
      closeOnOverlayClick={false}
      title="Conciliar a mano"
      className="w-11/12 max-w-2xl max-h-[88vh] overflow-y-auto"
    >
      <div className="flex flex-col gap-3 py-2">
        <p className={modal.text}>
          {line.date} · {line.description || "Sin descripción"} ·{" "}
          <strong className={modal.strong}>{money(line.amount)}</strong>
        </p>
        <p className={modal.muted}>
          {kind === "income"
            ? "Escoge los pagos verificados de los residentes que forman esta entrada."
            : "Escoge los pagos de gastos que forman esta salida."}
        </p>

        <input
          className={modal.input}
          placeholder="Buscar por unidad, proveedor o valor"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="flex max-h-72 flex-col divide-y divide-slate-200 overflow-y-auto rounded-lg border border-slate-200">
          {options.length === 0 && (
            <p className="p-3 text-sm text-slate-500">
              No hay movimientos libres de ese tipo cerca de esta fecha.
            </p>
          )}
          {options.map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-start gap-3 p-2 text-sm hover:bg-slate-50"
            >
              <input
                type="checkbox"
                className="mt-1"
                checked={selected.includes(item.key)}
                onChange={(e) =>
                  setSelected((prev) =>
                    e.target.checked
                      ? [...prev, item.key]
                      : prev.filter((key) => key !== item.key),
                  )
                }
              />
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-slate-900">{item.label}</span>
                <span className="block text-xs text-slate-500">
                  {item.date} · {item.detail}
                </span>
              </span>
              <span className="font-semibold text-slate-900">{money(item.amount)}</span>
            </label>
          ))}
        </div>

        {chosen.length > 0 && (
          <p className={`text-sm ${difference === 0 ? "text-emerald-700" : "text-amber-700"}`}>
            Seleccionado {money(total)}
            {difference === 0
              ? ": cuadra con el banco."
              : `: diferencia de ${money(difference)} con el banco.`}
          </p>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        <Buttons
          busy={busy}
          confirm="Conciliar"
          disabled={!chosen.length}
          onCancel={onClose}
          onConfirm={() => onConfirm(chosen.flatMap((item) => item.ids))}
        />
      </div>
    </Modal>
  );
}

/** Explicar una línea que no tiene contraparte: comisión, 4 x 1000… */
export function ExplainModal({
  line,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  line: ReconciliationLine;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (explained: string, note: string) => void;
}) {
  const [explained, setExplained] = useState<string>(
    line.amount < 0 ? EXPLANATIONS[0] : EXPLANATIONS[2],
  );
  const [note, setNote] = useState("");

  return (
    <Modal
      isOpen
      onClose={onClose}
      closeOnOverlayClick={false}
      title="Explicar movimiento"
      className="w-11/12 max-w-lg"
    >
      <div className="flex flex-col gap-3 py-2">
        <p className={modal.text}>
          {line.date} · {line.description || "Sin descripción"} ·{" "}
          <strong className={modal.strong}>{money(line.amount)}</strong>
        </p>
        <label>
          <span className={modal.label}>Qué es</span>
          <select
            className={modal.input}
            value={explained}
            onChange={(e) => setExplained(e.target.value)}
          >
            {EXPLANATIONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={modal.label}>Nota (opcional)</span>
          <input
            className={modal.input}
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <p className={modal.muted}>
          Las comisiones, el 4 x 1000 y los intereses también son gasto o
          ingreso del conjunto: regístralos en la contabilidad.
        </p>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Buttons
          busy={busy}
          confirm="Guardar"
          onCancel={onClose}
          onConfirm={() => onConfirm(explained, note)}
        />
      </div>
    </Modal>
  );
}

/** Marcar un movimiento de la plataforma como de otra cuenta del conjunto. */
export function ExcludeModal({
  candidate,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  candidate: ReconciliationCandidate;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (note: string) => void;
}) {
  const [note, setNote] = useState("");

  return (
    <Modal
      isOpen
      onClose={onClose}
      closeOnOverlayClick={false}
      title="No va en esta cuenta"
      className="w-11/12 max-w-lg"
    >
      <div className="flex flex-col gap-3 py-2">
        <p className={modal.text}>
          {candidate.label} · {candidate.date} ·{" "}
          <strong className={modal.strong}>{money(candidate.amount)}</strong>
        </p>
        <p className={modal.muted}>
          Los pagos no dicen a qué cuenta entraron. Si este fue a otra cuenta
          del conjunto, márcalo y deja de salir como pendiente aquí.
        </p>
        <label>
          <span className={modal.label}>Nota (opcional)</span>
          <input
            className={modal.input}
            maxLength={300}
            placeholder="Ej.: entró a la cuenta de ahorros"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Buttons
          busy={busy}
          confirm="Marcar"
          onCancel={onClose}
          onConfirm={() => onConfirm(note)}
        />
      </div>
    </Modal>
  );
}
