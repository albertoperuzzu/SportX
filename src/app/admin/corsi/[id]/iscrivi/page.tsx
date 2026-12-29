import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { FormButtons, FormPage } from "@/components/FormPage";
import { Field } from "@/components/ui";
import { prisma } from "@/lib/db";
import { enrollMember } from "../../actions";
import { requireAdmin } from "@/lib/auth";

export default async function EnrollInCoursePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [course, members] = await Promise.all([
    prisma.course.findUnique({ where: { id } }),
    prisma.member.findMany({
      where: { enrollments: { none: { courseId: id, status: "ATTIVA" } } },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    }),
  ]);
  if (!course) notFound();
  const back = `/admin/corsi/${course.id}`;

  return (
    <FormPage title="Iscrivi persona" subtitle={course.name} back={back} backLabel="Scheda corso">
      <ActionForm action={enrollMember} className="card space-y-3">
        <input type="hidden" name="courseId" value={course.id} />
        <input type="hidden" name="redirectTo" value={back} />
        <Field label="Persona già in archivio">
          <select name="memberId" required defaultValue="" className="input">
            <option value="" disabled>
              Seleziona…
            </option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.lastName} {m.firstName}
              </option>
            ))}
          </select>
        </Field>
        <FormButtons back={back} label="Iscrivi" />
        <p className="border-t border-slate-100 pt-3 text-sm text-slate-600">
          Non c&apos;è in elenco?{" "}
          <Link href={`/admin/iscritti/nuovo?corso=${course.id}`} className="link">
            + Nuovo iscritto
          </Link>
        </p>
      </ActionForm>
    </FormPage>
  );
}
