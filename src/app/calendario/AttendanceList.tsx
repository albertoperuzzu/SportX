"use client";

import { useState } from "react";
import { SubmitButton } from "@/components/SubmitButton";

type Person = { id: string; name: string; present: boolean; warnings: string[]; info?: string; tag?: string };

/**
 * Elenco presenti/assenti con toggle grandi, pensato per l'uso da telefono con una mano:
 * contatore e "Salva presenze" restano attaccati al fondo dello schermo. Va messo dentro il form delle presenze.
 * Le scelte non ancora salvate sopravvivono all'aggiunta rapida di una persona (che arriva già presente).
 */
export function AttendanceList({ people }: { people: Person[] }) {
  const [present, setPresent] = useState(() => new Set(people.filter((p) => p.present).map((p) => p.id)));
  const [known, setKnown] = useState(() => new Set(people.map((p) => p.id)));

  // Persone nuove (aggiunta rapida): si prende il loro stato salvato, senza toccare le scelte in corso sulle altre.
  const added = people.filter((p) => !known.has(p.id));
  if (added.length > 0) {
    setKnown(new Set(people.map((p) => p.id)));
    setPresent((prev) => new Set([...prev, ...added.filter((p) => p.present).map((p) => p.id)]));
  }

  const toggle = (id: string) =>
    setPresent((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const unsaved = people.some((p) => p.present !== present.has(p.id));

  return (
    <div>
      <div className="mb-3 flex gap-2">
        <button type="button" className="btn-secondary min-h-11 flex-1" onClick={() => setPresent(new Set(people.map((p) => p.id)))}>
          Tutti presenti
        </button>
        <button type="button" className="btn-secondary min-h-11 flex-1" onClick={() => setPresent(new Set())}>
          Azzera
        </button>
      </div>
      <ul className="space-y-2">
        {people.map((p) => {
          const on = present.has(p.id);
          return (
            <li key={p.id}>
              <input type="hidden" name="member" value={p.id} />
              {on && <input type="hidden" name="present" value={p.id} />}
              <button
                type="button"
                onClick={() => toggle(p.id)}
                aria-pressed={on}
                className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left transition ${
                  on ? "border-brand-green bg-emerald-50" : "border-slate-200 bg-white active:bg-slate-50"
                }`}
              >
                <span>
                  <span className="font-semibold">{p.name}</span>
                  {p.tag && <span className="ml-2 text-xs font-semibold text-amber-700">({p.tag})</span>}
                  {p.warnings.map((w) => (
                    <span key={w} className="block text-xs text-red-600">
                      ⚠ {w}
                    </span>
                  ))}
                  {p.info && <span className="block text-xs text-slate-500">{p.info}</span>}
                </span>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${on ? "bg-brand-green text-white" : "bg-slate-100 text-slate-500"}`}
                >
                  {on ? "PRESENTE" : "ASSENTE"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="sticky bottom-0 z-10 -mx-4 mt-4 flex items-center gap-3 border-t border-slate-200 bg-white/95 px-4 pt-3 pb-safe backdrop-blur sm:-mx-5 sm:px-5">
        <span className="shrink-0 text-sm leading-tight">
          <strong className="text-lg">{present.size}</strong>
          <span className="text-slate-500">/{people.length} presenti</span>
          {unsaved && <span className="block text-xs font-semibold text-brand-orange">da salvare</span>}
        </span>
        <SubmitButton className={`${unsaved ? "btn-accent" : "btn-primary"} min-h-12 flex-1 text-base`}>Salva presenze</SubmitButton>
      </div>
    </div>
  );
}
