import { ActionForm } from "@/components/ActionForm";
import { FormButtons } from "@/components/FormPage";
import { PageHeader } from "@/components/ui";
import { prisma } from "@/lib/db";
import { createCourse } from "../actions";
import { CourseFields } from "../CourseFields";
import { requireAdmin } from "@/lib/auth";

export default async function NewCoursePage() {
  await requireAdmin();
  const instructors = await prisma.user.findMany({ where: { active: true }, orderBy: { lastName: "asc" } });
  return (
    <>
      <PageHeader title="Nuovo corso" subtitle="Dopo averlo creato potrai aggiungere gli orari settimanali e gli iscritti." />
      <div className="card max-w-2xl">
        <ActionForm action={createCourse} className="space-y-4">
          <CourseFields instructors={instructors} />
          <FormButtons back="/admin/corsi" label="Crea corso" />
        </ActionForm>
      </div>
    </>
  );
}
