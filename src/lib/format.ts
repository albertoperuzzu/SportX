import type { Prisma } from "@prisma/client";

const eur = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });

export function formatEuro(value: Prisma.Decimal | number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return eur.format(Number(value));
}

export const PAYMENT_METHODS = { CONTANTI: "Contanti", BONIFICO: "Bonifico", POS: "POS", ALTRO: "Altro" } as const;
export const PAYMENT_REASONS = { QUOTA_ASSOCIATIVA: "Quota associativa", CORSO: "Corso", ALTRO: "Altro" } as const;
export const ENROLLMENT_STATUS = { ATTIVA: "Attiva", SOSPESA: "Sospesa", TERMINATA: "Terminata" } as const;
export const CERTIFICATE_TYPES = { NON_AGONISTICO: "Non agonistico", AGONISTICO: "Agonistico" } as const;
export const CONTACT_STATUS = {
  DA_CONTATTARE: "Da contattare",
  CONTATTATO: "Contattato",
  PROVA: "In prova",
  ISCRITTO: "Iscritto",
} as const;

export const CONTACT_STATUS_COLORS = {
  DA_CONTATTARE: "slate",
  CONTATTATO: "purple",
  PROVA: "amber",
  ISCRITTO: "green",
} as const;

export const ROLES = { ADMIN: "Admin", INSTRUCTOR: "Istruttore" } as const;

export function fullName(p: { firstName: string; lastName: string }) {
  return `${p.lastName} ${p.firstName}`;
}

/** Numero per i link: solo cifre, con prefisso 39 se è un numero italiano senza prefisso. */
function phoneDigits(phone: string): string {
  let d = phone.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (d.length >= 9 && d.length <= 10) d = `39${d}`;
  return d;
}

/** Link per aprire la chat WhatsApp con il numero. */
export function whatsappLink(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const d = phoneDigits(phone);
  return d.length >= 8 ? `https://wa.me/${d}` : null;
}

export function telLink(phone: string | null | undefined): string | null {
  if (!phone) return null;
  return `tel:+${phoneDigits(phone)}`;
}

/** Corsi di interesse annotati nelle note ("Interessato/a a: ..."). */
export function interestFromNotes(notes: string | null | undefined): string | null {
  const m = notes?.match(/Interessat[oa/]+ a:?\s*(.+)/i);
  return m ? m[1].trim() : null;
}
