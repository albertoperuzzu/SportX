import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Badge, CertBadge, EmptyState, PageHeader } from "@/components/ui";
import { CsenBadge, WhatsappDot } from "@/components/Flags";
import { certificateStatus } from "@/lib/certificates";
import { prisma } from "@/lib/db";
import { today } from "@/lib/dates";
import { SubBadge } from "@/components/SubBadge";
import { loadSubscriptionStatuses } from "@/lib/subscription-status";
import { needsRenewal } from "@/lib/subscriptions";
import { CONTACT_STATUS, CONTACT_STATUS_COLORS } from "@/lib/format";

type Search = { q?: string; filtro?: string; corso?: string; stato?: string };

const FILTERS = {
  incompleti: "Anagrafica da completare",
  certificato: "Certificato scaduto/mancante/in scadenza",
  abbonamento: "Abbonamento da rinnovare",
  csen: "Tesserati CSEN",
  "no-csen": "Non tesserati CSEN",
  "no-wa": "Non nel gruppo WhatsApp",
} as const;

export default async function MembersPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { q = "", filtro = "", corso = "", stato = "" } = await searchParams;

  const where: Prisma.MemberWhereInput = {};
  if (q) {
    where.OR = ["firstName", "lastName", "email", "fiscalCode", "phone"].map((f) => ({
      [f]: { contains: q, mode: "insensitive" },
    }));
  }
  if (filtro === "incompleti") where.incomplete = true;
  if (filtro === "csen") where.csenMember = true;
  if (filtro === "no-csen") where.csenMember = false;
  if (corso) where.enrollments = { some: { courseId: corso, status: "ATTIVA" } };
  if (filtro === "no-wa")
    where.enrollments = { some: { status: "ATTIVA", whatsappGroup: false, ...(corso ? { courseId: corso } : {}) } };

  const [allMembers, courses] = await Promise.all([
    prisma.member.findMany({
      where,
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      include: {
        certificates: { select: { expiryDate: true } },
        enrollments: {
          where: { status: "ATTIVA", ...(corso ? { courseId: corso } : {}) },
          include: { course: { select: { name: true } } },
          orderBy: { course: { name: "asc" } },
        },
      },
    }),
    prisma.course.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);

  // Conteggi per stato (prima del filtro per stato, per le "pillole" in alto)
  const counts = Object.fromEntries(Object.keys(CONTACT_STATUS).map((k) => [k, 0])) as Record<keyof typeof CONTACT_STATUS, number>;
  for (const m of allMembers) counts[m.contactStatus]++;
  const members = stato in CONTACT_STATUS ? allMembers.filter((m) => m.contactStatus === stato) : allMembers;

  const subStatuses = await loadSubscriptionStatuses(
    members.flatMap((m) => m.enrollments),
    today(),
  );
  const rows = members
    .map((m) => ({ ...m, cert: certificateStatus(m.certificates) }))
    .filter((m) => filtro !== "certificato" || m.cert.status !== "valido")
    .filter(
      (m) =>
        filtro !== "abbonamento" ||
        (m.contactStatus === "ISCRITTO" && m.enrollments.some((e) => needsRenewal(subStatuses.get(e.id)!.kind))),
    );
  const csenCount = rows.filter((m) => m.csenMember).length;

  const qs = (patch: Partial<Search>) => {
    const p = new URLSearchParams(Object.entries({ q, filtro, corso, stato, ...patch }).filter(([, v]) => v) as [string, string][]);
    const s = p.toString();
    return s ? `/admin/iscritti?${s}` : "/admin/iscritti";
  };

  return (
    <>
      <PageHeader
        title="Iscritti"
        subtitle={
          <>
            {rows.length} persone · <span className="font-semibold text-orange-700">{csenCount} tesserati CSEN</span>
          </>
        }
        actions={
          <Link href="/admin/iscritti/nuovo" className="btn-accent">
            + Nuovo iscritto
          </Link>
        }
      />

      {/* Pillole stato: un tocco per filtrare */}
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        <StatePill href={qs({ stato: "" })} active={!stato} label="Tutti" count={allMembers.length} />
        {(Object.keys(CONTACT_STATUS) as (keyof typeof CONTACT_STATUS)[])
          .slice()
          .reverse()
          .map((k) => (
            <StatePill key={k} href={qs({ stato: k })} active={stato === k} label={CONTACT_STATUS[k]} count={counts[k]} />
          ))}
      </div>

      <form className="card mb-3 grid gap-2 p-3 sm:flex sm:flex-wrap sm:items-end">
        <input type="hidden" name="stato" value={stato} />
        <input name="q" defaultValue={q} placeholder="Cerca nome, telefono, email, CF…" className="input sm:max-w-xs" />
        <select name="corso" defaultValue={corso} className="input sm:max-w-xs">
          <option value="">Tutti i corsi</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select name="filtro" defaultValue={filtro} className="input sm:max-w-xs">
          <option value="">Nessun altro filtro</option>
          {Object.entries(FILTERS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <button className="btn-primary flex-1">Filtra</button>
          {(q || filtro || corso || stato) && (
            <Link href="/admin/iscritti" className="btn-secondary">
              Azzera
            </Link>
          )}
        </div>
      </form>

      <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
        <span>Legenda:</span>
        <span className="inline-flex items-center gap-1">
          <CsenBadge /> tesserato CSEN
        </span>
        <span className="inline-flex items-center gap-1">
          <WhatsappDot on /> nel gruppo WhatsApp
        </span>
        <span className="inline-flex items-center gap-1">
          <WhatsappDot on={false} /> da aggiungere
        </span>
      </p>

      {rows.length === 0 ? (
        <EmptyState>Nessun iscritto trovato.</EmptyState>
      ) : (
        <>
          {/* Telefono: una scheda per persona */}
          <ul className="space-y-2 sm:hidden">
            {rows.map((m) => (
              <li key={m.id}>
                <Link
                  href={`/admin/iscritti/${m.id}`}
                  className={`block rounded-xl border p-3 shadow-sm ${
                    m.csenMember ? "border-orange-300 border-l-4 border-l-brand-orange bg-orange-50" : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {m.lastName} {m.firstName}
                    </span>
                    {m.csenMember && <CsenBadge />}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1 text-xs">
                    <Badge color={CONTACT_STATUS_COLORS[m.contactStatus]}>{CONTACT_STATUS[m.contactStatus]}</Badge>
                    {m.referent && <span className="text-slate-500">ref. {m.referent}</span>}
                    {m.incomplete && <Badge color="amber">Da completare</Badge>}
                    {m.phone && <span className="text-slate-500">· {m.phone}</span>}
                  </div>
                  {m.enrollments.length > 0 && (
                    <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
                      {m.enrollments.map((e) => (
                        <div key={e.id} className="flex flex-wrap items-center gap-1 text-sm">
                          <span className="mr-auto">{e.course.name}</span>
                          <WhatsappDot on={e.whatsappGroup} />
                          <SubBadge status={subStatuses.get(e.id)!} />
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="mt-2 flex items-center gap-1 text-xs text-slate-500">
                    Certificato: <CertBadge {...m.cert} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          {/* Computer/tablet: tabella */}
          <div className="card hidden overflow-x-auto p-0 sm:block">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Stato</th>
                  <th>Telefono</th>
                  <th>Corsi · WhatsApp · abbonamento</th>
                  <th>Certificato</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id} className={m.csenMember ? "bg-orange-50 shadow-[inset_4px_0_0_var(--color-brand-orange)]" : ""}>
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
                    <td className="whitespace-nowrap text-slate-600">{m.phone ?? "—"}</td>
                    <td className="text-slate-700">
                      {m.enrollments.length === 0
                        ? "—"
                        : m.enrollments.map((e) => (
                            <div key={e.id} className="flex flex-wrap items-center gap-1 py-0.5">
                              <span className="mr-1">{e.course.name}</span>
                              <WhatsappDot on={e.whatsappGroup} />
                              <SubBadge status={subStatuses.get(e.id)!} />
                            </div>
                          ))}
                    </td>
                    <td>
                      <CertBadge {...m.cert} />
                    </td>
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
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
        active ? "border-brand-green bg-brand-green text-white" : "border-slate-200 bg-white text-slate-600 hover:border-brand-green"
      }`}
    >
      {label}
      <span className={`rounded-full px-1.5 text-xs ${active ? "bg-white/20" : "bg-slate-100"}`}>{count}</span>
    </Link>
  );
}
