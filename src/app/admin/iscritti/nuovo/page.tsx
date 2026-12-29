import { ActionForm } from "@/components/ActionForm";
import { FormButtons } from "@/components/FormPage";
import { Field, PageHeader } from "@/components/ui";
import { prisma } from "@/lib/db";
import { createMember } from "../actions";
import { MemberFields } from "../MemberFields";
import { requireAdmin } from "@/lib/auth";

export default async function NewMemberPage({ searchParams }: { searchParams: Promise<{ corso?: string; tipo?: string }> }) {
  await requireAdmin();
  const { corso, tipo } = await searchParams;
  const isLead = tipo === "lead";
  const back = corso ? `/admin/corsi/${corso}` : isLead ? "/admin/leads" : "/admin/iscritti";
  const courses = await prisma.course.findMany({ where: { active: true }, orderBy: { name: "asc" } });

  return (
    <>
      <PageHeader
        title={isLead ? "Nuovo lead" : "Nuovo iscritto"}
        subtitle={
          isLead
            ? "Un contatto non ancora iscritto a un corso. Quando si iscrive, aggiungi il corso dalla sua scheda."
            : "Certificato medico e pagamenti si aggiungono dalla scheda dopo il salvataggio."
        }
      />
      <div className="card">
        <ActionForm action={createMember} className="space-y-4">
          <MemberFields defaultStatus={isLead ? "DA_CONTATTARE" : "ISCRITTO"} />
          <Field label={isLead ? "Iscrivi subito a un corso (diventa iscritto)" : "Iscrivi subito al corso"} className="max-w-sm">
            <select name="courseId" defaultValue={corso ?? ""} className="input">
              <option value="">— Nessuno —</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <FormButtons back={back} label={isLead ? "Salva lead" : "Salva iscritto"} />
        </ActionForm>
      </div>
    </>
  );
}
