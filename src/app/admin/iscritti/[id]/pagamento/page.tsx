import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { FormButtons, FormPage } from "@/components/FormPage";
import { Field } from "@/components/ui";
import { prisma } from "@/lib/db";
import { todayString } from "@/lib/dates";
import { PAYMENT_METHODS, PAYMENT_REASONS } from "@/lib/format";
import { addPayment } from "../../actions";
import { requireAdmin } from "@/lib/auth";

export default async function NewPaymentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ corso?: string }>;
}) {
  await requireAdmin();
  const [{ id }, { corso }] = await Promise.all([params, searchParams]);
  const member = await prisma.member.findUnique({
    where: { id },
    include: { enrollments: { include: { course: true }, orderBy: { enrolledAt: "desc" } } },
  });
  if (!member) notFound();
  const back = `/admin/iscritti/${member.id}`;
  const activeCourses = member.enrollments.filter((e) => e.status === "ATTIVA");
  const defaultCourse = corso ?? (activeCourses.length === 1 ? activeCourses[0].courseId : "");

  return (
    <FormPage title="Nuovo pagamento" subtitle={`${member.firstName} ${member.lastName}`} back={back} backLabel="Scheda">
      <ActionForm action={addPayment} className="card space-y-3">
        <input type="hidden" name="memberId" value={member.id} />
        <input type="hidden" name="redirectTo" value={back} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Importo € *">
            <input name="amount" inputMode="decimal" required autoFocus className="input" />
          </Field>
          <Field label="Data *">
            <input name="date" type="date" required defaultValue={todayString()} className="input" />
          </Field>
          <Field label="Causale">
            <select name="reason" defaultValue={defaultCourse ? "CORSO" : "QUOTA_ASSOCIATIVA"} className="input">
              {Object.entries(PAYMENT_REASONS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Corso">
            <select name="courseId" defaultValue={defaultCourse} className="input">
              <option value="">—</option>
              {member.enrollments.map((e) => (
                <option key={e.courseId} value={e.courseId}>
                  {e.course.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Periodo">
            <input name="period" placeholder="Es. Ottobre 2026" className="input" />
          </Field>
          <Field label="Metodo">
            <select name="method" className="input">
              {Object.entries(PAYMENT_METHODS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Note">
          <input name="notes" className="input" />
        </Field>
        <FormButtons back={back} label="Registra pagamento" />
      </ActionForm>
    </FormPage>
  );
}
