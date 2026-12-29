import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { FormButtons, FormPage } from "@/components/FormPage";
import { Field } from "@/components/ui";
import { prisma } from "@/lib/db";
import { enrollMember } from "../../../corsi/actions";
import { requireAdmin } from "@/lib/auth";

export default async function EnrollPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [member, courses] = await Promise.all([
    prisma.member.findUnique({ where: { id }, include: { enrollments: true } }),
    prisma.course.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  if (!member) notFound();
  const back = `/admin/iscritti/${member.id}`;
  const available = courses.filter((c) => !member.enrollments.some((e) => e.courseId === c.id && e.status === "ATTIVA"));

  return (
    <FormPage title="Iscrivi a un corso" subtitle={`${member.firstName} ${member.lastName}`} back={back} backLabel="Scheda">
      {available.length === 0 ? (
        <div className="card text-sm text-slate-600">
          È già iscritto/a a tutti i corsi attivi.{" "}
          <Link href={back} className="link">
            Torna alla scheda
          </Link>
        </div>
      ) : (
        <ActionForm action={enrollMember} className="card space-y-3">
          <input type="hidden" name="memberId" value={member.id} />
          <input type="hidden" name="redirectTo" value={back} />
          <Field label="Corso">
            <select name="courseId" className="input">
              {available.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <p className="text-xs text-slate-500">Dopo l&apos;iscrizione aggiungi l&apos;abbonamento dalla scheda.</p>
          <FormButtons back={back} label="Iscrivi" />
        </ActionForm>
      )}
    </FormPage>
  );
}
