import Link from "next/link";
import type { Member, User } from "@prisma/client";
import { Badge, CertBadge, EmptyState, PageHeader } from "@/components/ui";
import { certificateStatus } from "@/lib/certificates";
import { prisma } from "@/lib/db";
import { formatDate, formatLongDate, parseDay, today, todayString } from "@/lib/dates";
import { CONTACT_STATUS, formatEuro, PAYMENT_REASONS } from "@/lib/format";
import { SubBadge } from "@/components/SubBadge";
import { loadSubscriptionStatuses } from "@/lib/subscription-status";
import { needsRenewal } from "@/lib/subscriptions";
import { requireAdmin } from "@/lib/auth";

const LIST_LIMIT = 8;

/** Riga della lista "Da fare": tutta toccabile, conteggio rosso se c'è qualcosa da fare. */
function TodoRow({ label, count, href }: { label: string; count: number; href: string }) {
  return (
    <li>
      <Link href={href} className="flex min-h-12 items-center justify-between gap-3 py-1 active:bg-slate-50">
        <span className={count ? "font-medium" : "text-slate-500"}>{label}</span>
        <span className="flex items-center gap-2">
          {count ? (
            <span className="min-w-8 rounded-full bg-red-100 px-2 py-0.5 text-center font-bold text-red-700">{count}</span>
          ) : (
            <span className="font-bold text-emerald-600">✓</span>
          )}
          <span className="text-slate-300">›</span>
        </span>
      </Link>
    </li>
  );
}

function IncompleteList({ members, className = "" }: { members: (Member & { createdBy: User | null })[]; className?: string }) {
  return (
    <ul className={`divide-y divide-slate-100 ${className}`}>
      {members.map((m) => (
        <li key={m.id} className="flex items-center justify-between gap-2 py-2 text-sm">
          <Link href={`/admin/iscritti/${m.id}`} className="link">
            {m.lastName} {m.firstName}
          </Link>
          <span className="text-xs text-slate-500">
            {m.createdBy ? `da ${m.createdBy.firstName}` : ""} il {formatDate(m.createdAt)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function MoreLink({ href, total }: { href: string; total: number }) {
  if (total <= LIST_LIMIT) return null;
  return (
    <Link href={href} className="link mt-2 inline-flex min-h-11 items-center text-sm">
      Vedi tutti ({total}) →
    </Link>
  );
}

export default async function AdminDashboard() {
  await requireAdmin();
  const monthStart = parseDay(`${todayString().slice(0, 7)}-01`);

  const [activeEnrollments, contactCounts, activeMembers, activeCourses, incomplete, monthPayments, recentPayments, todayLessons] =
    await Promise.all([
      prisma.enrollment.findMany({
        where: { status: "ATTIVA", course: { active: true } },
        include: { member: true, course: true },
        orderBy: [{ member: { lastName: "asc" } }, { member: { firstName: "asc" } }],
      }),
      prisma.member.groupBy({ by: ["contactStatus"], where: { enrollments: { none: { status: "ATTIVA" } } }, _count: true }),
      prisma.member.findMany({
        where: { enrollments: { some: { status: "ATTIVA" } } },
        include: { certificates: { select: { expiryDate: true } } },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      }),
      prisma.course.count({ where: { active: true } }),
      prisma.member.findMany({ where: { incomplete: true }, include: { createdBy: true }, orderBy: { createdAt: "desc" } }),
      prisma.payment.aggregate({ where: { date: { gte: monthStart } }, _sum: { amount: true } }),
      prisma.payment.findMany({ include: { member: true }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 5 }),
      prisma.lesson.findMany({
        where: { date: today() },
        include: { course: { include: { instructor: true } }, attendances: { where: { present: true }, select: { id: true } } },
        orderBy: { startTime: "asc" },
      }),
    ]);

  const subStatuses = await loadSubscriptionStatuses(activeEnrollments, today());
  const renewals = activeEnrollments
    .map((e) => ({ ...e, sub: subStatuses.get(e.id)! }))
    .filter((e) => e.member.contactStatus === "ISCRITTO" && needsRenewal(e.sub.kind));
  const countOf = (s: keyof typeof CONTACT_STATUS) => contactCounts.find((c) => c.contactStatus === s)?._count ?? 0;

  const certIssues = activeMembers
    .map((m) => ({ ...m, cert: certificateStatus(m.certificates) }))
    .filter((m) => m.cert.status !== "valido")
    .sort((a, b) => (a.cert.expiry?.getTime() ?? 0) - (b.cert.expiry?.getTime() ?? 0));

  return (
    <>
      <PageHeader title="Oggi" subtitle={<span className="capitalize">{formatLongDate(today())}</span>} />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-1 font-bold">Lezioni di oggi</h2>
          {todayLessons.length === 0 ? (
            <p className="text-sm text-slate-500">
              Nessuna lezione oggi.{" "}
              <Link href="/calendario" className="link">
                Apri il calendario
              </Link>
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {todayLessons.map((l) => (
                <li key={l.id}>
                  <Link href={`/calendario/${l.id}`} className="flex min-h-12 items-center justify-between gap-3 py-1 active:bg-slate-50">
                    <span>
                      <strong>{l.startTime}</strong> <span className="text-brand-green">{l.course.name}</span>
                      {l.course.instructor && <span className="block text-xs text-slate-500">{l.course.instructor.firstName}</span>}
                    </span>
                    {l.cancelled ? (
                      <Badge color="red">Annullata</Badge>
                    ) : (
                      <span className="text-sm text-slate-500">
                        {l.attendances.length} presenti <span className="text-slate-300">›</span>
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <h2 className="mb-1 font-bold">Da fare</h2>
          <ul className="divide-y divide-slate-100">
            <TodoRow label="Abbonamenti da rinnovare" count={renewals.length} href="/admin/iscritti?filtro=abbonamento" />
            <TodoRow label="Certificati da sistemare" count={certIssues.length} href="/admin/iscritti?filtro=certificato" />
            <TodoRow label="Anagrafiche da completare" count={incomplete.length} href="#anagrafiche" />
            <TodoRow label="Leads da contattare" count={countOf("DA_CONTATTARE")} href="/admin/leads?stato=DA_CONTATTARE" />
          </ul>
        </section>
      </div>

      <div className="my-4 grid grid-cols-3 gap-2 sm:gap-4">
        {[
          { label: "Iscritti", value: activeMembers.length, href: "/admin/iscritti" },
          { label: "Corsi", value: activeCourses, href: "/admin/corsi" },
          { label: "Incassi mese", value: formatEuro(monthPayments._sum.amount ?? 0), href: "/admin/pagamenti" },
        ].map((k) => (
          <Link key={k.label} href={k.href} className="card px-3 py-2 text-center sm:p-4">
            <div className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{k.label}</div>
            <div className="font-display text-lg text-slate-800 sm:text-2xl">{k.value}</div>
          </Link>
        ))}
      </div>

      <section className="card mb-4">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 className="font-bold">Leads</h2>
          <Link href="/admin/leads" className="link text-sm">
            Vedi tutti →
          </Link>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {(Object.keys(CONTACT_STATUS) as (keyof typeof CONTACT_STATUS)[]).map((s) => (
            <Link
              key={s}
              href={`/admin/leads?stato=${s}`}
              className="rounded-lg border border-slate-200 px-1 py-2 text-center transition hover:border-brand-purple"
            >
              <div className="font-display text-xl text-brand-green">{countOf(s)}</div>
              <div className="text-[11px] leading-tight text-slate-500">{CONTACT_STATUS[s]}</div>
            </Link>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-2 font-bold">Abbonamenti da rinnovare</h2>
          {renewals.length === 0 ? (
            <EmptyState>Tutti gli iscritti attivi hanno un abbonamento valido 🎉</EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {renewals.slice(0, LIST_LIMIT).map((e) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 py-2 text-sm">
                  <span>
                    <Link href={`/admin/iscritti/${e.memberId}`} className="link">
                      {e.member.lastName} {e.member.firstName}
                    </Link>{" "}
                    <span className="text-xs text-slate-500">· {e.course.name}</span>
                  </span>
                  <SubBadge status={e.sub} />
                </li>
              ))}
            </ul>
          )}
          <MoreLink href="/admin/iscritti?filtro=abbonamento" total={renewals.length} />
        </section>

        <section className="card">
          <h2 className="mb-2 font-bold">Certificati da sistemare</h2>
          {certIssues.length === 0 ? (
            <EmptyState>Tutti i certificati degli iscritti attivi sono in regola 🎉</EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {certIssues.slice(0, LIST_LIMIT).map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <Link href={`/admin/iscritti/${m.id}`} className="link">
                    {m.lastName} {m.firstName}
                  </Link>
                  <CertBadge {...m.cert} />
                </li>
              ))}
            </ul>
          )}
          <MoreLink href="/admin/iscritti?filtro=certificato" total={certIssues.length} />
        </section>

        <section className="card scroll-mt-24" id="anagrafiche">
          <h2 className="mb-2 font-bold">Anagrafiche da completare</h2>
          {incomplete.length === 0 ? (
            <EmptyState>Nessuna anagrafica in sospeso.</EmptyState>
          ) : (
            <>
              <IncompleteList members={incomplete.slice(0, LIST_LIMIT)} />
              {incomplete.length > LIST_LIMIT && (
                <details className="group">
                  <summary className="link inline-flex min-h-11 cursor-pointer list-none items-center text-sm group-open:hidden">
                    Mostra altre {incomplete.length - LIST_LIMIT} →
                  </summary>
                  <IncompleteList members={incomplete.slice(LIST_LIMIT)} className="border-t border-slate-100" />
                </details>
              )}
            </>
          )}
        </section>

        <section className="card">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h2 className="font-bold">Ultimi pagamenti</h2>
            <Link href="/admin/pagamenti" className="link text-sm">
              Registro →
            </Link>
          </div>
          {recentPayments.length === 0 ? (
            <EmptyState>Nessun pagamento registrato.</EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentPayments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span>
                    <Link href={`/admin/iscritti/${p.memberId}`} className="link">
                      {p.member.lastName} {p.member.firstName}
                    </Link>
                    <span className="block text-xs text-slate-500">
                      {formatDate(p.date)} · {PAYMENT_REASONS[p.reason]}
                    </span>
                  </span>
                  <strong>{formatEuro(p.amount)}</strong>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
