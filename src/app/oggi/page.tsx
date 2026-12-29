import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatLongDate, today, toDayString } from "@/lib/dates";

// Home dell'istruttore: la lezione di oggi (o le lezioni) a un tocco da "Segna presenze";
// se oggi non ce ne sono, l'ultima già fatta e la prossima in programma.
export default async function TodayPage() {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const course: Prisma.CourseWhereInput = isAdmin ? {} : { instructorId: user.id };
  const day = today();

  const include = {
    course: { include: { _count: { select: { enrollments: { where: { status: "ATTIVA" } } } } } },
    _count: { select: { attendances: { where: { present: true } } } },
  } satisfies Prisma.LessonInclude;

  const [todayLessons, courseCount] = await Promise.all([
    prisma.lesson.findMany({ where: { date: day, course }, include, orderBy: { startTime: "asc" } }),
    prisma.course.count({ where: { ...course, active: true } }),
  ]);
  const [last, next] =
    todayLessons.length > 0
      ? [null, null]
      : await Promise.all([
          prisma.lesson.findFirst({
            where: { date: { lt: day }, cancelled: false, course },
            include,
            orderBy: [{ date: "desc" }, { startTime: "desc" }],
          }),
          prisma.lesson.findFirst({
            where: { date: { gt: day }, cancelled: false, course },
            include,
            orderBy: [{ date: "asc" }, { startTime: "asc" }],
          }),
        ]);

  type TodayLesson = (typeof todayLessons)[number];
  const lessonCard = (l: TodayLesson, opts: { label?: string; showDate?: boolean; button?: boolean } = {}) => {
    const enrolled = l.course._count.enrollments;
    const present = l._count.attendances;
    return (
      <section key={l.id} className={`card border-l-4 ${l.cancelled ? "border-l-red-400" : "border-l-brand-orange"}`}>
        {opts.label && <div className="mb-1 text-xs font-bold tracking-wide text-slate-500 uppercase">{opts.label}</div>}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl leading-tight text-brand-green">{l.course.name}</h2>
            <div className="mt-1 text-slate-700">
              {opts.showDate && <div className="capitalize">{formatLongDate(l.date)}</div>}
              <strong>
                {l.startTime}–{l.endTime}
              </strong>
              {l.course.location && <span className="text-slate-500"> · {l.course.location}</span>}
            </div>
          </div>
          {l.cancelled && <Badge color="red">Annullata</Badge>}
        </div>
        <p className="mt-1 text-sm text-slate-500">
          {enrolled === 1 ? "1 iscritto" : `${enrolled} iscritti`}
          {present > 0 && <strong className="text-emerald-700"> · {present} presenti</strong>}
          {l.notes && <span> · {l.notes}</span>}
        </p>
        {opts.button !== false && (
          <Link href={`/calendario/${l.id}`} className={`${l.cancelled ? "btn-secondary" : "btn-primary"} mt-3 min-h-14 w-full text-lg`}>
            {l.cancelled ? "Apri lezione" : present > 0 ? "Rivedi presenze" : "Segna presenze"}
          </Link>
        )}
      </section>
    );
  };

  return (
    <>
      <PageHeader
        title={todayLessons.length > 1 ? "Lezioni di oggi" : todayLessons.length === 1 ? "Lezione di oggi" : "Nessuna lezione oggi"}
        subtitle={<span className="capitalize">{formatLongDate(day)}</span>}
      />

      {!isAdmin && courseCount === 0 ? (
        <EmptyState>Non hai ancora corsi assegnati. Chiedi a un admin di assegnarteli.</EmptyState>
      ) : todayLessons.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2">{todayLessons.map((l) => lessonCard(l))}</div>
      ) : (
        <div className="space-y-3">
          {last && lessonCard(last, { label: "Ultima lezione", showDate: true })}
          {next ? (
            <Link href={`/calendario/${next.id}`} className="block rounded-xl bg-white/70 px-4 py-3 active:bg-white">
              <div className="text-xs font-bold tracking-wide text-slate-500 uppercase">Prossima lezione</div>
              <div className="mt-0.5">
                <span className="font-semibold text-brand-green">{next.course.name}</span>
                <span className="text-slate-600">
                  {" "}
                  · <span className="capitalize">{formatLongDate(next.date)}</span> · {next.startTime}
                </span>
              </div>
            </Link>
          ) : (
            !last && <EmptyState>Nessuna lezione in programma.</EmptyState>
          )}
        </div>
      )}

      <Link
        href={`/calendario?giorno=${toDayString(day)}`}
        className="mt-6 flex min-h-12 items-center justify-center text-sm font-medium text-slate-500 hover:text-slate-800"
      >
        📅 Calendario della settimana ›
      </Link>
    </>
  );
}
