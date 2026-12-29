import { notFound, redirect } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { Field, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { certificateStatus } from "@/lib/certificates";
import { prisma } from "@/lib/db";
import { formatLongDate, toDayString } from "@/lib/dates";
import { quickAddPerson, saveAttendance, updateLessonInfo } from "../actions";
import { loadSubscriptionStatuses } from "@/lib/subscription-status";
import { needsRenewal, type SubStatusKind } from "@/lib/subscriptions";
import { AttendanceList } from "../AttendanceList";

const CERT_WARNINGS = { scaduto: "certificato scaduto", mancante: "certificato mancante" } as const;
// All'istruttore basta sapere che c'è un problema: niente date, tipi di abbonamento o ingressi rimasti.
const SUB_WARNINGS: Partial<Record<SubStatusKind, string>> = {
  scaduto: "abbonamento scaduto",
  esaurito: "carnet esaurito",
  nessuno: "nessun abbonamento",
};

// Solo i campi che servono a questa pagina: nome, stato contatto e scadenze dei certificati.
const memberSelect = {
  id: true,
  firstName: true,
  lastName: true,
  incomplete: true,
  contactStatus: true,
  certificates: { select: { expiryDate: true } },
} as const;

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const { id } = await params;
  const lesson = await prisma.lesson.findUnique({
    where: { id },
    include: {
      course: {
        select: {
          name: true,
          location: true,
          instructorId: true,
          enrollments: { select: { id: true, memberId: true, courseId: true, status: true, member: { select: memberSelect } } },
        },
      },
      attendances: { select: { memberId: true, present: true, member: { select: memberSelect } } },
    },
  });
  if (!lesson) notFound();
  if (!isAdmin && lesson.course.instructorId !== user.id) redirect("/oggi");

  const subStatuses = await loadSubscriptionStatuses(lesson.course.enrollments, lesson.date, lesson.id);
  const enrollmentByMember = new Map(lesson.course.enrollments.map((e) => [e.memberId, e]));

  // Iscritti attivi + chiunque abbia già una presenza registrata per questa lezione
  const byId = new Map(lesson.course.enrollments.filter((e) => e.status === "ATTIVA").map((e) => [e.member.id, e.member]));
  for (const a of lesson.attendances) byId.set(a.member.id, a.member);
  const attendance = new Map(lesson.attendances.map((a) => [a.memberId, a.present]));
  const people = [...byId.values()]
    .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName))
    .map((m) => {
      const cert = certificateStatus(m.certificates).status;
      const enrollment = enrollmentByMember.get(m.id);
      const sub = enrollment ? subStatuses.get(enrollment.id) : undefined;
      const inTrial = m.contactStatus === "PROVA";
      const warnings: string[] = [];
      if (cert === "scaduto" || cert === "mancante") warnings.push(CERT_WARNINGS[cert]);
      if (sub && sub.kind !== "attivo" && sub.kind !== "in_scadenza") {
        if (isAdmin) warnings.push(sub.label.toLowerCase());
        else if (!inTrial && SUB_WARNINGS[sub.kind]) warnings.push(SUB_WARNINGS[sub.kind]!);
      }
      // Dettagli dell'abbonamento (tipo, scadenza, ingressi) solo per gli admin
      const info = !isAdmin
        ? undefined
        : sub && !needsRenewal(sub.kind)
          ? sub.label
          : sub?.kind === "in_scadenza"
            ? `${sub.label} — da rinnovare`
            : undefined;
      return {
        id: m.id,
        name: `${m.lastName} ${m.firstName}`,
        present: attendance.get(m.id) ?? false,
        // "nuovo" (anagrafica da completare) interessa solo agli admin
        tag: inTrial ? "prova" : isAdmin && m.incomplete ? "nuovo" : undefined,
        warnings,
        info,
      };
    });

  return (
    <>
      <PageHeader
        title={lesson.course.name}
        subtitle={
          <span>
            <span className="capitalize">{formatLongDate(lesson.date)}</span> · {lesson.startTime}–{lesson.endTime}
            {lesson.course.location && ` · ${lesson.course.location}`}
          </span>
        }
        back={isAdmin ? { href: `/calendario?giorno=${toDayString(lesson.date)}`, label: "Calendario" } : { href: "/oggi", label: "Oggi" }}
      />

      {lesson.cancelled && (
        <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">Questa lezione è stata annullata.</p>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_360px] lg:gap-6">
        <section className="card">
          <h2 className="mb-3 font-bold">Presenze</h2>
          {people.length === 0 ? (
            <p className="text-sm text-slate-500">Nessun iscritto al corso. Aggiungi chi ha fatto la prova qui sotto.</p>
          ) : (
            <ActionForm action={saveAttendance}>
              <input type="hidden" name="lessonId" value={lesson.id} />
              <AttendanceList people={people} />
            </ActionForm>
          )}
        </section>

        <div className="space-y-4 lg:space-y-6">
          <section className="card">
            <h2 className="mb-1 font-bold">Aggiungi persona (prova)</h2>
            <p className="mb-3 text-xs text-slate-500">
              Chi ha fatto la prova: viene segnato presente. Gli altri dati li completa un admin.
            </p>
            <ActionForm action={quickAddPerson} resetOnSuccess className="space-y-3">
              <input type="hidden" name="lessonId" value={lesson.id} />
              <div className="grid grid-cols-2 gap-2">
                <Field label="Nome *">
                  <input name="firstName" required autoComplete="off" autoCapitalize="words" className="input" />
                </Field>
                <Field label="Cognome *">
                  <input name="lastName" required autoComplete="off" autoCapitalize="words" className="input" />
                </Field>
              </div>
              <Field label="Telefono">
                <input name="phone" type="tel" inputMode="tel" autoComplete="off" className="input" />
              </Field>
              <details className="text-sm">
                <summary className="flex min-h-11 cursor-pointer items-center font-medium text-slate-500">+ Email (facoltativa)</summary>
                <input name="email" type="email" inputMode="email" autoComplete="off" aria-label="Email" className="input" />
              </details>
              <SubmitButton className="btn-accent min-h-12 w-full">Aggiungi e segna presente</SubmitButton>
            </ActionForm>
          </section>

          <section className="card">
            <h2 className="mb-3 font-bold">Note lezione</h2>
            <ActionForm action={updateLessonInfo} className="space-y-3">
              <input type="hidden" name="lessonId" value={lesson.id} />
              <textarea
                name="notes"
                rows={3}
                defaultValue={lesson.notes ?? ""}
                className="input"
                placeholder="Es. lezione spostata in sala B"
              />
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" name="cancelled" defaultChecked={lesson.cancelled} className="h-5 w-5" />
                Lezione annullata
              </label>
              <SubmitButton className="btn-secondary min-h-11">Salva note</SubmitButton>
            </ActionForm>
          </section>
        </div>
      </div>
    </>
  );
}
