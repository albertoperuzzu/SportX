import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { addDays, formatLongDate, formatShortDate, parseDay, startOfWeek, today, toDayString, WEEKDAYS_SHORT } from "@/lib/dates";

type Search = { settimana?: string; corso?: string; giorno?: string };

const isDay = (v?: string): v is string => Boolean(v && /^\d{4}-\d{2}-\d{2}$/.test(v));

export default async function CalendarPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const isAdmin = user.role === "ADMIN";

  const weekStart = startOfWeek(isDay(sp.settimana) ? parseDay(sp.settimana) : isDay(sp.giorno) ? parseDay(sp.giorno) : today());
  const weekEnd = addDays(weekStart, 6);

  const courseWhere: Prisma.CourseWhereInput = isAdmin ? {} : { instructorId: user.id };
  if (sp.corso) courseWhere.id = sp.corso;

  const [lessons, courses] = await Promise.all([
    prisma.lesson.findMany({
      where: { date: { gte: weekStart, lte: weekEnd }, course: courseWhere },
      include: {
        course: { include: { instructor: true } },
        attendances: { where: { present: true }, select: { id: true } },
      },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    }),
    prisma.course.findMany({ where: isAdmin ? { active: true } : { instructorId: user.id, active: true }, orderBy: { name: "asc" } }),
  ]);

  const days = Array.from({ length: 7 }, (_, i) => toDayString(addDays(weekStart, i)));
  const todayStr = toDayString(today());
  const lessonsOf = (day: string) => lessons.filter((l) => toDayString(l.date) === day);
  // Giorno mostrato su telefono: quello scelto, altrimenti oggi, altrimenti il primo giorno con lezioni
  const selected =
    (isDay(sp.giorno) && days.includes(sp.giorno) && sp.giorno) ||
    (days.includes(todayStr) && todayStr) ||
    days.find((d) => lessonsOf(d).length > 0) ||
    days[0];
  const corsoQs = sp.corso ? `&corso=${sp.corso}` : "";
  const weekHref = (week: Date) => `?settimana=${toDayString(week)}${corsoQs}`;

  type CalendarLesson = (typeof lessons)[number];
  const lessonCard = (l: CalendarLesson, big = false) => (
    <Link
      key={l.id}
      href={`/calendario/${l.id}`}
      className={`block rounded-lg border-l-4 bg-white shadow-sm transition hover:shadow-md active:bg-slate-50 ${big ? "p-3" : "p-2 text-sm"} ${
        l.cancelled ? "border-l-red-400 opacity-60" : "border-l-brand-orange"
      }`}
    >
      <div className={big ? "flex items-center justify-between gap-3" : ""}>
        <div>
          <div className="font-semibold">
            {l.startTime}–{l.endTime}
          </div>
          <div className={`text-brand-green ${big ? "text-lg font-semibold" : ""}`}>{l.course.name}</div>
          {isAdmin && l.course.instructor && <div className="text-xs text-slate-500">{l.course.instructor.firstName}</div>}
        </div>
        <div className={big ? "shrink-0 text-right" : "mt-1"}>
          {l.cancelled ? (
            <Badge color="red">Annullata</Badge>
          ) : l.attendances.length > 0 ? (
            <Badge color="green">{l.attendances.length} presenti</Badge>
          ) : big ? (
            <span className="text-sm font-semibold text-brand-purple-dark">Presenze ›</span>
          ) : null}
        </div>
      </div>
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Calendario"
        subtitle={`Settimana ${formatShortDate(weekStart)} – ${formatShortDate(weekEnd)}`}
        actions={
          <>
            <Link href={weekHref(addDays(weekStart, -7))} className="btn-secondary min-h-11 min-w-11" aria-label="Settimana precedente">
              ←
            </Link>
            <Link href={`/calendario${sp.corso ? `?corso=${sp.corso}` : ""}`} className="btn-secondary min-h-11">
              Oggi
            </Link>
            <Link href={weekHref(addDays(weekStart, 7))} className="btn-secondary min-h-11 min-w-11" aria-label="Settimana successiva">
              →
            </Link>
          </>
        }
      />

      {courses.length > 1 && (
        <div className="-mx-3 mb-4 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          <Link
            href={`?settimana=${toDayString(weekStart)}`}
            className={`shrink-0 ${!sp.corso ? "btn-primary btn-sm" : "btn-secondary btn-sm"} min-h-9`}
          >
            Tutti i corsi
          </Link>
          {courses.map((c) => (
            <Link
              key={c.id}
              href={`?settimana=${toDayString(weekStart)}&corso=${c.id}`}
              className={`shrink-0 ${sp.corso === c.id ? "btn-primary btn-sm" : "btn-secondary btn-sm"} min-h-9`}
            >
              {c.name}
            </Link>
          ))}
        </div>
      )}

      {!isAdmin && courses.length === 0 && <EmptyState>Non hai ancora corsi assegnati. Chiedi a un admin di assegnarteli.</EmptyState>}

      {/* Telefono: striscia dei giorni + lezioni del giorno scelto */}
      <div className="md:hidden">
        <nav className="mb-3 grid grid-cols-7 gap-1">
          {days.map((d) => {
            const date = parseDay(d);
            const count = lessonsOf(d).length;
            const isSel = d === selected;
            return (
              <Link
                key={d}
                href={`?giorno=${d}${corsoQs}`}
                aria-current={isSel ? "date" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center rounded-xl text-xs font-semibold ${
                  isSel
                    ? "bg-brand-green text-white"
                    : d === todayStr
                      ? "bg-violet-50 text-brand-purple-dark ring-2 ring-brand-purple"
                      : "bg-white text-slate-600"
                }`}
              >
                <span className="uppercase">{WEEKDAYS_SHORT[date.getUTCDay() || 7]}</span>
                <span className="text-base">{date.getUTCDate()}</span>
                <span
                  className={`mt-0.5 h-1.5 w-1.5 rounded-full ${count ? (isSel ? "bg-white" : "bg-brand-orange") : "bg-transparent"}`}
                />
              </Link>
            );
          })}
        </nav>
        <h2 className={`mb-2 text-sm font-bold capitalize ${selected === todayStr ? "text-brand-purple-dark" : "text-slate-600"}`}>
          {selected === todayStr ? "Oggi, " : ""}
          {formatLongDate(parseDay(selected))}
        </h2>
        {lessonsOf(selected).length === 0 ? (
          <EmptyState>Nessuna lezione.</EmptyState>
        ) : (
          <div className="space-y-2">{lessonsOf(selected).map((l) => lessonCard(l, true))}</div>
        )}
      </div>

      {/* Tablet/computer: settimana a 7 colonne */}
      <div className="hidden gap-3 md:grid md:grid-cols-7">
        {days.map((d) => {
          const dayLessons = lessonsOf(d);
          const isToday = d === todayStr;
          return (
            <div key={d} className={`rounded-xl p-2 ${isToday ? "bg-violet-50 ring-2 ring-brand-purple" : "bg-white/60"}`}>
              <div className={`mb-2 text-xs font-bold uppercase ${isToday ? "text-brand-purple-dark" : "text-slate-500"}`}>
                {formatLongDate(parseDay(d))}
              </div>
              {dayLessons.length === 0 ? (
                <div className="text-xs text-slate-400">—</div>
              ) : (
                <div className="space-y-2">{dayLessons.map((l) => lessonCard(l))}</div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
