import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, CertBadge, EmptyState, PageHeader } from "@/components/ui";
import { certificateStatus } from "@/lib/certificates";
import { prisma } from "@/lib/db";
import { formatDate, formatLongDate, today, WEEKDAYS } from "@/lib/dates";
import { ENROLLMENT_STATUS, formatEuro } from "@/lib/format";
import { loadSubscriptionStatuses } from "@/lib/subscription-status";
import { SUBSCRIPTION_TYPES } from "@/lib/subscriptions";
import { PRICE_FIELDS } from "../CourseFields";
import { SubBadge } from "@/components/SubBadge";
import { BottomBar } from "@/components/BottomBar";
import { CsenBadge, WhatsappToggle } from "@/components/Flags";
import { requireAdmin } from "@/lib/auth";

export default async function CourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const course = await prisma.course.findUnique({
    where: { id },
    include: {
      instructor: true,
      slots: { orderBy: [{ weekday: "asc" }, { startTime: "asc" }] },
      enrollments: {
        include: { member: { include: { certificates: true } } },
        orderBy: [{ member: { lastName: "asc" } }, { member: { firstName: "asc" } }],
      },
    },
  });
  if (!course) notFound();
  const active = course.enrollments.filter((e) => e.status === "ATTIVA");
  const inactive = course.enrollments.filter((e) => e.status !== "ATTIVA");
  const waCount = active.filter((e) => e.whatsappGroup).length;
  const csenCount = active.filter((e) => e.member.csenMember).length;

  const [subStatuses, upcoming, past] = await Promise.all([
    loadSubscriptionStatuses(active, today()),
    prisma.lesson.findMany({
      where: { courseId: id, date: { gte: today() } },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
      take: 8,
    }),
    prisma.lesson.findMany({
      where: { courseId: id, date: { lt: today() } },
      orderBy: [{ date: "desc" }, { startTime: "desc" }],
      take: 8,
      include: { attendances: { where: { present: true }, select: { id: true } } },
    }),
  ]);
  const base = `/admin/corsi/${course.id}`;
  const prices = PRICE_FIELDS.filter(([name]) => course[name] !== null);

  return (
    <>
      <PageHeader
        title={course.name}
        back={{ href: "/admin/corsi", label: "Corsi" }}
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-2">
            {course.instructor ? `${course.instructor.firstName} ${course.instructor.lastName}` : "Nessun istruttore"}
            {!course.active && <Badge color="slate">Archiviato</Badge>}
          </span>
        }
      />

      <nav className="mb-4 hidden flex-wrap gap-2 sm:flex">
        <Link href={`${base}/modifica`} className="btn-primary min-h-11">
          ✎ Modifica
        </Link>
        <Link href={`${base}/iscrivi`} className="btn-accent min-h-11">
          + Iscrivi persona
        </Link>
      </nav>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-2 font-bold">Informazioni</h2>
          <dl className="grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1.5 text-sm sm:grid-cols-[8rem_1fr]">
            <dt className="text-slate-500">Orari</dt>
            <dd className="font-medium">
              {course.slots.length === 0 ? (
                <span className="font-normal text-amber-700">nessun orario</span>
              ) : (
                course.slots.map((s) => (
                  <span key={s.id} className="block">
                    {WEEKDAYS[s.weekday]} {s.startTime}–{s.endTime}
                  </span>
                ))
              )}
            </dd>
            <dt className="text-slate-500">Istruttore</dt>
            <dd className="font-medium">
              {course.instructor ? (
                `${course.instructor.firstName} ${course.instructor.lastName}`
              ) : (
                <span className="font-normal text-amber-700">da assegnare</span>
              )}
            </dd>
            <dt className="text-slate-500">Periodo</dt>
            <dd className="font-medium">
              {formatDate(course.startDate)} → {formatDate(course.endDate)}
            </dd>
            {course.location && (
              <>
                <dt className="text-slate-500">Luogo</dt>
                <dd className="font-medium">{course.location}</dd>
              </>
            )}
          </dl>
          {prices.length > 0 ? (
            <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {prices.map(([name, type]) => (
                <div key={name} className="rounded-lg bg-slate-50 p-2 text-center">
                  <dt className="text-xs text-slate-500">{SUBSCRIPTION_TYPES[type]}</dt>
                  <dd className="font-semibold">{formatEuro(course[name])}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-3 text-sm text-amber-700">Listino prezzi da compilare.</p>
          )}
          {course.description && <p className="mt-3 text-sm whitespace-pre-line text-slate-600">{course.description}</p>}
        </section>

        <section className="card lg:row-span-2">
          <h2 className="font-bold">Iscritti · {active.length}</h2>
          {active.length > 0 && (
            <p className="mb-2 text-sm text-slate-600">
              Gruppo WhatsApp{" "}
              <strong className={waCount === active.length ? "text-[#128C7E]" : "text-amber-700"}>
                {waCount}/{active.length}
              </strong>
              {" · "}
              <span className="font-semibold text-orange-700">{csenCount} CSEN</span>
            </p>
          )}
          {active.length === 0 ? (
            <div className="mt-2">
              <EmptyState>Nessun iscritto attivo.</EmptyState>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {active.map((e) => (
                <li
                  key={e.id}
                  className={`-mx-2 flex items-center justify-between gap-2 px-2 py-2.5 ${
                    e.member.csenMember ? "bg-orange-50 shadow-[inset_3px_0_0_var(--color-brand-orange)]" : ""
                  }`}
                >
                  <span className="min-w-0">
                    <Link href={`/admin/iscritti/${e.member.id}`} className="link">
                      {e.member.lastName} {e.member.firstName}
                    </Link>
                    {e.member.csenMember && (
                      <span className="ml-1.5">
                        <CsenBadge />
                      </span>
                    )}
                    <span className="mt-1 flex flex-wrap gap-1">
                      <SubBadge status={subStatuses.get(e.id)!} />
                      <CertBadge {...certificateStatus(e.member.certificates)} />
                    </span>
                  </span>
                  <WhatsappToggle enrollmentId={e.id} on={e.whatsappGroup} compact />
                </li>
              ))}
            </ul>
          )}
          {inactive.length > 0 && (
            <p className="mt-3 text-xs text-slate-500">
              Non attivi:{" "}
              {inactive.map((e, i) => (
                <span key={e.id}>
                  {i > 0 && ", "}
                  <Link href={`/admin/iscritti/${e.member.id}`} className="hover:underline">
                    {e.member.lastName} {e.member.firstName}
                  </Link>{" "}
                  ({ENROLLMENT_STATUS[e.status].toLowerCase()})
                </span>
              ))}
            </p>
          )}
        </section>

        <section className="card">
          <h2 className="mb-2 font-bold">Lezioni</h2>
          {upcoming.length === 0 && past.length === 0 ? (
            <p className="text-sm text-slate-500">Nessuna lezione: aggiungi un orario da Modifica.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {upcoming.map((l) => (
                <li key={l.id}>
                  <Link href={`/calendario/${l.id}`} className="flex min-h-11 items-center justify-between gap-2 py-1">
                    <span className="link capitalize">
                      {formatLongDate(l.date)} · {l.startTime}
                    </span>
                    {l.cancelled && <Badge color="red">Annullata</Badge>}
                  </Link>
                </li>
              ))}
              {past.length > 0 && <li className="pt-3 pb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">Passate</li>}
              {past.map((l) => (
                <li key={l.id}>
                  <Link href={`/calendario/${l.id}`} className="flex min-h-11 items-center justify-between gap-2 py-1">
                    <span className="text-slate-600 capitalize">
                      {formatLongDate(l.date)} · {l.startTime}
                    </span>
                    {l.cancelled ? <Badge color="red">Annullata</Badge> : <Badge color="green">{l.attendances.length} presenti</Badge>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <BottomBar>
        <Link href={`${base}/modifica`} className="btn-primary">
          ✎ Modifica
        </Link>
        <Link href={`${base}/iscrivi`} className="btn-accent">
          + Iscrivi persona
        </Link>
      </BottomBar>
    </>
  );
}
