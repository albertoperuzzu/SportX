import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { FormButtons, FormPage } from "@/components/FormPage";
import { SubmitButton } from "@/components/SubmitButton";
import { Field } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatLongDate, today, WEEKDAYS } from "@/lib/dates";
import { ENROLLMENT_STATUS } from "@/lib/format";
import {
  addExtraLesson,
  addSlot,
  deleteCourse,
  deleteEnrollment,
  deleteLesson,
  removeSlot,
  setEnrollmentStatus,
  toggleCourseActive,
  updateCourse,
} from "../../actions";
import { CourseFields } from "../../CourseFields";
import { requireAdmin } from "@/lib/auth";

export default async function EditCoursePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const course = await prisma.course.findUnique({
    where: { id },
    include: {
      slots: { orderBy: [{ weekday: "asc" }, { startTime: "asc" }] },
      enrollments: { include: { member: true }, orderBy: [{ member: { lastName: "asc" } }, { member: { firstName: "asc" } }] },
    },
  });
  if (!course) notFound();
  const [instructors, removableLessons, attendanceCount, paymentCount] = await Promise.all([
    prisma.user.findMany({ where: { active: true }, orderBy: { lastName: "asc" } }),
    prisma.lesson.findMany({
      where: { courseId: id, date: { gte: today() }, attendances: { none: {} } },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
      take: 8,
    }),
    prisma.attendance.count({ where: { lesson: { courseId: id } } }),
    prisma.payment.count({ where: { courseId: id } }),
  ]);
  const back = `/admin/corsi/${course.id}`;
  const deleteWarning = [
    `Eliminare definitivamente il corso "${course.name}"?`,
    "",
    "Verranno cancellati anche:",
    `- ${course.enrollments.length} iscrizioni con i relativi abbonamenti`,
    `- tutte le lezioni e ${attendanceCount} presenze registrate`,
    ...(paymentCount ? ["", `I ${paymentCount} pagamenti restano, ma senza corso collegato.`] : []),
    "",
    'Se vuoi solo nasconderlo, usa "Archivia corso".',
  ].join("\n");

  return (
    <FormPage title="Modifica corso" subtitle={course.name} back={back} backLabel="Scheda corso">
      <section className="card">
        <ActionForm action={updateCourse} className="space-y-4">
          <input type="hidden" name="id" value={course.id} />
          <input type="hidden" name="redirectTo" value={back} />
          <CourseFields course={course} instructors={instructors} />
          <FormButtons back={back} />
        </ActionForm>
      </section>

      <section className="card mt-4">
        <h2 className="mb-1 font-bold">Orari settimanali</h2>
        <p className="mb-2 text-xs text-slate-500">Le lezioni si creano da sole dagli orari, per tutto il periodo del corso.</p>
        {course.slots.length > 0 && (
          <ul className="mb-3 divide-y divide-slate-100">
            {course.slots.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
                <span>
                  <strong>{WEEKDAYS[s.weekday]}</strong> {s.startTime}–{s.endTime}
                </span>
                <form action={removeSlot}>
                  <input type="hidden" name="id" value={s.id} />
                  <SubmitButton
                    className="btn-danger min-h-11"
                    confirm="Rimuovere questo orario? Le lezioni future senza presenze verranno eliminate."
                  >
                    Rimuovi
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={addSlot} resetOnSuccess className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:items-end">
          <input type="hidden" name="courseId" value={course.id} />
          <Field label="Giorno" className="col-span-2 sm:col-span-1">
            <select name="weekday" className="input">
              {WEEKDAYS.slice(1).map((d, i) => (
                <option key={d} value={i + 1}>
                  {d}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Dalle">
            <input name="startTime" type="time" required className="input" />
          </Field>
          <Field label="Alle">
            <input name="endTime" type="time" required className="input" />
          </Field>
          <SubmitButton className="btn-secondary col-span-2 min-h-11 sm:col-span-1">+ Aggiungi orario</SubmitButton>
        </ActionForm>
      </section>

      <section className="card mt-4">
        <h2 className="mb-1 font-bold">Lezioni</h2>
        <p className="mb-2 text-xs text-slate-500">Aggiungi una lezione fuori orario o elimina una lezione futura senza presenze.</p>
        {removableLessons.length > 0 && (
          <ul className="mb-3 divide-y divide-slate-100">
            {removableLessons.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
                <span className="capitalize">
                  {formatLongDate(l.date)} · {l.startTime}
                </span>
                <form action={deleteLesson}>
                  <input type="hidden" name="id" value={l.id} />
                  <SubmitButton className="btn-danger min-h-11 min-w-11" confirm="Eliminare questa lezione?" title="Elimina lezione">
                    ✕
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={addExtraLesson} resetOnSuccess className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:items-end">
          <input type="hidden" name="courseId" value={course.id} />
          <Field label="Lezione extra il" className="col-span-2 sm:col-span-1">
            <input name="date" type="date" required className="input" />
          </Field>
          <Field label="Dalle">
            <input name="startTime" type="time" required className="input" />
          </Field>
          <Field label="Alle">
            <input name="endTime" type="time" required className="input" />
          </Field>
          <SubmitButton className="btn-secondary col-span-2 min-h-11 sm:col-span-1">+ Aggiungi lezione</SubmitButton>
        </ActionForm>
      </section>

      {course.enrollments.length > 0 && (
        <section className="card mt-4">
          <h2 className="mb-1 font-bold">Iscrizioni</h2>
          <p className="mb-2 text-xs text-slate-500">
            Sospendi o termina chi smette di frequentare; ✕ toglie l&apos;iscrizione (le presenze restano).
          </p>
          <ul className="divide-y divide-slate-100">
            {course.enrollments.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="basis-full text-sm font-medium sm:basis-auto">
                  {e.member.lastName} {e.member.firstName}
                </span>
                <span className="flex gap-2">
                  <form action={setEnrollmentStatus} className="flex gap-2">
                    <input type="hidden" name="id" value={e.id} />
                    <select name="status" defaultValue={e.status} className="input w-auto">
                      {Object.entries(ENROLLMENT_STATUS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <SubmitButton className="btn-secondary min-h-11">OK</SubmitButton>
                  </form>
                  <form action={deleteEnrollment}>
                    <input type="hidden" name="id" value={e.id} />
                    <SubmitButton
                      className="btn-danger min-h-11 min-w-11"
                      confirm={`Togliere ${e.member.firstName} ${e.member.lastName} dal corso? (lo storico presenze resta)`}
                      title="Togli dal corso"
                    >
                      ✕
                    </SubmitButton>
                  </form>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-8 flex flex-col gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
        <form action={toggleCourseActive}>
          <input type="hidden" name="id" value={course.id} />
          <SubmitButton className="btn-secondary min-h-11 w-full sm:w-auto">
            {course.active ? "Archivia corso" : "Riattiva corso"}
          </SubmitButton>
        </form>
        <form action={deleteCourse}>
          <input type="hidden" name="id" value={course.id} />
          <SubmitButton className="btn-danger min-h-11 w-full sm:w-auto" confirm={deleteWarning}>
            Elimina corso
          </SubmitButton>
        </form>
      </div>
    </FormPage>
  );
}
