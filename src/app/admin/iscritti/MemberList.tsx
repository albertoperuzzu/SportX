import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Badge, CertBadge, EmptyState, PageHeader } from "@/components/ui";
import { ContactButtons, CsenBadge, WhatsappToggle } from "@/components/Flags";
import { SubBadge } from "@/components/SubBadge";
import { certificateStatus } from "@/lib/certificates";
import { prisma } from "@/lib/db";
import { today } from "@/lib/dates";
import { CONTACT_STATUS, CONTACT_STATUS_COLORS, interestFromNotes, whatsappLink } from "@/lib/format";
import { loadSubscriptionStatuses } from "@/lib/subscription-status";
import { needsRenewal } from "@/lib/subscriptions";

export type MemberSearch = { q?: string; filtro?: string; corso?: string; stato?: string };
type Mode = "iscritti" | "leads";

const FILTERS: Record<Mode, Record<string, string>> = {
  iscritti: {
    "no-wa": "Non nel gruppo WhatsApp",
    abbonamento: "Abbonamento da rinnovare",
    certificato: "Certificato scaduto/mancante/in scadenza",
    csen: "Tesserati CSEN",
    "no-csen": "Non tesserati CSEN",
    incompleti: "Anagrafica da completare",
  },
  leads: {
    incompleti: "Anagrafica da completare",
    "senza-telefono": "Senza telefono",
  },
};

const STATES: Record<Mode, (keyof typeof CONTACT_STATUS)[]> = {
  iscritti: ["ISCRITTO", "PROVA"],
  leads: ["DA_CONTATTARE", "CONTATTATO", "PROVA", "ISCRITTO"],
};

/**
 * Elenco persone. "iscritti" = con almeno un'iscrizione attiva a un corso;
 * "leads" = contatti senza iscrizioni attive.
 */
export async function MemberList({ mode, search }: { mode: Mode; search: MemberSearch }) {
  const { q = "", filtro = "", corso = "", stato = "" } = search;
  const base = `/admin/${mode}`;
  const isLeads = mode === "leads";

  const where: Prisma.MemberWhereInput = isLeads
    ? { enrollments: { none: { status: "ATTIVA" } } }
    : { enrollments: { some: { status: "ATTIVA", ...(corso ? { courseId: corso } : {}) } } };
  if (q) {
    where.OR = ["firstName", "lastName", "email", "fiscalCode", "phone", "notes", "referent"].map((f) => ({
      [f]: { contains: q, mode: "insensitive" },
    }));
  }
  if (filtro === "incompleti") where.incomplete = true;
  if (filtro === "csen") where.csenMember = true;
  if (filtro === "no-csen") where.csenMember = false;
  if (filtro === "senza-telefono") where.phone = null;
  if (filtro === "no-wa" && !isLeads)
    where.enrollments = { some: { status: "ATTIVA", whatsappGroup: false, ...(corso ? { courseId: corso } : {}) } };

  const [allMembers, courses] = await Promise.all([
    prisma.member.findMany({
      where,
      orderBy: isLeads ? [{ contactStatus: "asc" }, { lastName: "asc" }, { firstName: "asc" }] : [{ lastName: "asc" }, { firstName: "asc" }],
      include: {
        certificates: { select: { expiryDate: true } },
        enrollments: {
          where: { status: "ATTIVA", ...(corso ? { courseId: corso } : {}) },
          include: { course: { select: { name: true } } },
          orderBy: { course: { name: "asc" } },
        },
      },
    }),
    isLeads ? Promise.resolve([]) : prisma.course.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);

  // Conteggi per stato (prima del filtro per stato, per le pillole in alto)
  const counts = new Map<string, number>();
  for (const m of allMembers) counts.set(m.contactStatus, (counts.get(m.contactStatus) ?? 0) + 1);
  const states = STATES[mode].filter((s) => counts.get(s) || stato === s);
  const members = stato in CONTACT_STATUS ? allMembers.filter((m) => m.contactStatus === stato) : allMembers;

  const subStatuses = await loadSubscriptionStatuses(
    members.flatMap((m) => m.enrollments),
    today(),
  );
  const rows = members
    .map((m) => ({ ...m, cert: certificateStatus(m.certificates), interest: interestFromNotes(m.notes) }))
    .filter((m) => filtro !== "certificato" || m.cert.status !== "valido")
    .filter((m) => filtro !== "abbonamento" || m.enrollments.some((e) => needsRenewal(subStatuses.get(e.id)!.kind)));
  const csenCount = rows.filter((m) => m.csenMember).length;
  const waMissing = rows.reduce((n, m) => n + m.enrollments.filter((e) => !e.whatsappGroup).length, 0);

  const qs = (patch: Partial<MemberSearch>) => {
    const p = new URLSearchParams(Object.entries({ q, filtro, corso, stato, ...patch }).filter(([, v]) => v) as [string, string][]);
    const s = p.toString();
    return s ? `${base}?${s}` : base;
  };
  const filtered = Boolean(q || filtro || corso || stato);

  return (
    <>
      <PageHeader
        title={isLeads ? "Leads" : "Iscritti"}
        subtitle={
          isLeads ? (
            <>{rows.length} contatti non iscritti a nessun corso</>
          ) : (
            <>
              {rows.length} iscritti ai corsi · <span className="font-semibold text-orange-700">{csenCount} CSEN</span>
              {waMissing > 0 && (
                <>
                  {" · "}
                  <Link href={qs({ filtro: "no-wa" })} className="font-semibold text-[#128C7E] underline">
                    {waMissing} da aggiungere al gruppo WA
                  </Link>
                </>
              )}
            </>
          )
        }
        actions={
          <Link href={isLeads ? "/admin/iscritti/nuovo?tipo=lead" : "/admin/iscritti/nuovo"} className="btn-accent">
            {isLeads ? "+ Nuovo lead" : "+ Nuovo iscritto"}
          </Link>
        }
      />

      {/* Pillole stato: un tocco per filtrare */}
      {states.length > 1 && (
        <div className="-mx-3 mb-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0">
          <StatePill href={qs({ stato: "" })} active={!stato} label="Tutti" count={allMembers.length} />
          {states.map((k) => (
            <StatePill key={k} href={qs({ stato: k })} active={stato === k} label={CONTACT_STATUS[k]} count={counts.get(k) ?? 0} />
          ))}
        </div>
      )}

      <details className="card mb-3 p-0" open={Boolean(q || filtro || corso)}>
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-slate-700">
          <span>🔍 Cerca e filtra{filtered && <span className="ml-2 text-brand-purple-dark">(attivi)</span>}</span>
          <span className="text-slate-400">▾</span>
        </summary>
        <form className="grid gap-2 border-t border-slate-100 p-3 sm:flex sm:flex-wrap sm:items-end">
          <input type="hidden" name="stato" value={stato} />
          <input
            name="q"
            defaultValue={q}
            placeholder={isLeads ? "Cerca nome, telefono, note, referente…" : "Cerca nome, telefono, email, CF…"}
            className="input sm:max-w-xs"
          />
          {!isLeads && (
            <select name="corso" defaultValue={corso} className="input sm:max-w-xs">
              <option value="">Tutti i corsi</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <select name="filtro" defaultValue={filtro} className="input sm:max-w-xs">
            <option value="">Nessun altro filtro</option>
            {Object.entries(FILTERS[mode]).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <button className="btn-primary flex-1">Filtra</button>
            {filtered && (
              <Link href={base} className="btn-secondary">
                Azzera
              </Link>
            )}
          </div>
        </form>
      </details>

      {rows.length === 0 ? (
        <EmptyState>{isLeads ? "Nessun lead trovato." : "Nessun iscritto trovato."}</EmptyState>
      ) : (
        <>
          {/* Telefono: una scheda per persona */}
          <ul className="space-y-3 md:hidden">
            {rows.map((m) => (
              <li
                key={m.id}
                className={`rounded-2xl border p-3 shadow-sm ${
                  m.csenMember ? "border-orange-300 border-l-4 border-l-brand-orange bg-orange-50" : "border-slate-200 bg-white"
                }`}
              >
                <Link href={`/admin/iscritti/${m.id}`} className="block">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-base font-semibold text-slate-900">
                      {m.lastName} {m.firstName}
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      {m.csenMember && <CsenBadge />}
                      <span className="text-xl leading-none text-slate-300">›</span>
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1 text-xs text-slate-500">
                    <Badge color={CONTACT_STATUS_COLORS[m.contactStatus]}>{CONTACT_STATUS[m.contactStatus]}</Badge>
                    {m.referent && <span>ref. {m.referent}</span>}
                    {m.incomplete && <Badge color="amber">Da completare</Badge>}
                    {m.phone && <span>· {m.phone}</span>}
                  </div>
                  {isLeads && m.interest && <div className="mt-1 text-sm text-slate-600">Interessato/a a: {m.interest}</div>}
                </Link>

                {m.enrollments.length > 0 && (
                  <div className="mt-3 space-y-2 border-t border-slate-200/70 pt-2">
                    {m.enrollments.map((e) => (
                      <div key={e.id} className="flex items-center gap-2 text-sm">
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">{e.course.name}</div>
                          <SubBadge status={subStatuses.get(e.id)!} />
                        </div>
                        <WhatsappToggle enrollmentId={e.id} on={e.whatsappGroup} compact />
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <ContactButtons phone={m.phone} />
                  {!isLeads && (
                    <span className="flex items-center gap-1 text-xs text-slate-500">
                      Cert. <CertBadge {...m.cert} />
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {/* Computer: tabella */}
          <div className="card hidden overflow-x-auto p-0 md:block">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Stato</th>
                  <th>Telefono</th>
                  {isLeads ? <th>Interesse / note</th> : <th>Corsi · abbonamento · gruppo WhatsApp</th>}
                  {!isLeads && <th>Certificato</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id} className={m.csenMember ? "bg-orange-50 shadow-[inset_4px_0_0_var(--color-brand-orange)]" : undefined}>
                    <td>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/admin/iscritti/${m.id}`} className="link">
                          {m.lastName} {m.firstName}
                        </Link>
                        {m.csenMember && <CsenBadge />}
                        {m.incomplete && <Badge color="amber">Da completare</Badge>}
                      </div>
                      {m.email && <div className="text-xs text-slate-500">{m.email}</div>}
                    </td>
                    <td>
                      <Badge color={CONTACT_STATUS_COLORS[m.contactStatus]}>{CONTACT_STATUS[m.contactStatus]}</Badge>
                      {m.referent && <div className="mt-0.5 text-xs text-slate-500">ref. {m.referent}</div>}
                    </td>
                    <td className="whitespace-nowrap text-slate-600">
                      {m.phone ?? "—"}
                      {whatsappLink(m.phone) && (
                        <a
                          href={whatsappLink(m.phone)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Apri chat WhatsApp"
                          className="ml-2 text-[#128C7E] hover:underline"
                        >
                          💬
                        </a>
                      )}
                    </td>
                    {isLeads ? (
                      <td className="max-w-sm text-slate-600">
                        {m.interest ?? <span className="line-clamp-2 text-xs">{m.notes ?? "—"}</span>}
                      </td>
                    ) : (
                      <td className="text-slate-700">
                        {m.enrollments.map((e) => (
                          <div key={e.id} className="flex flex-wrap items-center gap-2 py-0.5">
                            <span>{e.course.name}</span>
                            <SubBadge status={subStatuses.get(e.id)!} />
                            <WhatsappToggle enrollmentId={e.id} on={e.whatsappGroup} compact />
                          </div>
                        ))}
                      </td>
                    )}
                    {!isLeads && (
                      <td>
                        <CertBadge {...m.cert} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

function StatePill({ href, active, label, count }: { href: string; active: boolean; label: string; count: number }) {
  return (
    <Link
      href={href}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-2 text-sm font-semibold transition ${
        active ? "border-brand-green bg-brand-green text-white" : "border-slate-200 bg-white text-slate-600 hover:border-brand-green"
      }`}
    >
      {label}
      <span className={`rounded-full px-1.5 text-xs ${active ? "bg-white/20" : "bg-slate-100"}`}>{count}</span>
    </Link>
  );
}
