import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { FormButtons, FormPage } from "@/components/FormPage";
import { Field } from "@/components/ui";
import { prisma } from "@/lib/db";
import { CERTIFICATE_TYPES } from "@/lib/format";
import { addCertificate } from "../../actions";
import { requireAdmin } from "@/lib/auth";

export default async function NewCertificatePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const member = await prisma.member.findUnique({ where: { id } });
  if (!member) notFound();
  const back = `/admin/iscritti/${member.id}`;

  return (
    <FormPage title="Nuovo certificato" subtitle={`${member.firstName} ${member.lastName}`} back={back} backLabel="Scheda">
      <ActionForm action={addCertificate} className="card space-y-3">
        <input type="hidden" name="memberId" value={member.id} />
        <input type="hidden" name="redirectTo" value={back} />
        <Field label="Tipo">
          <select name="type" className="input">
            {Object.entries(CERTIFICATE_TYPES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Rilasciato il">
            <input name="issueDate" type="date" className="input" />
          </Field>
          <Field label="Scadenza *">
            <input name="expiryDate" type="date" required className="input" />
          </Field>
        </div>
        <FormButtons back={back} label="Salva certificato" />
      </ActionForm>
    </FormPage>
  );
}
