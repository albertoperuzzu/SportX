import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { FormButtons, FormPage } from "@/components/FormPage";
import { SubmitButton } from "@/components/SubmitButton";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/dates";
import { CERTIFICATE_TYPES, ENROLLMENT_STATUS, formatEuro, PAYMENT_REASONS } from "@/lib/format";
import { SUBSCRIPTION_TYPES } from "@/lib/subscriptions";
import { setEnrollmentStatus } from "../../../corsi/actions";
import { deleteCertificate, deleteMember, deletePayment, deleteSubscription, updateMember } from "../../actions";
import { MemberFields } from "../../MemberFields";
import { requireAdmin } from "@/lib/auth";

function DeleteButton({ action, id, confirm }: { action: (form: FormData) => Promise<void>; id: string; confirm: string }) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <SubmitButton className="btn-danger min-h-11 min-w-11" confirm={confirm} title="Elimina">
        ✕
      </SubmitButton>
    </form>
  );
}

export default async function EditMemberPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const member = await prisma.member.findUnique({
    where: { id },
    include: {
      certificates: { orderBy: { expiryDate: "desc" } },
      enrollments: { include: { course: true, subscriptions: { orderBy: { startDate: "desc" } } }, orderBy: { enrolledAt: "desc" } },
      payments: { include: { course: true }, orderBy: { date: "desc" } },
    },
  });
  if (!member) notFound();
  const back = `/admin/iscritti/${member.id}`;
  const name = `${member.firstName} ${member.lastName}`;
  const subscriptions = member.enrollments.flatMap((e) => e.subscriptions.map((s) => ({ ...s, courseName: e.course.name })));
  const hasRecords = member.certificates.length + subscriptions.length + member.payments.length > 0;

  return (
    <FormPage title="Modifica" subtitle={name} back={back} backLabel="Scheda">
      <section className="card">
        <ActionForm action={updateMember} className="space-y-4">
          <input type="hidden" name="id" value={member.id} />
          <input type="hidden" name="redirectTo" value={back} />
          <MemberFields member={member} />
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" name="incomplete" defaultChecked={member.incomplete} className="h-5 w-5" />
            Anagrafica ancora da completare
          </label>
          <FormButtons back={back} />
        </ActionForm>
      </section>

      {member.enrollments.length > 0 && (
        <section className="card mt-4">
          <h2 className="mb-1 font-bold">Iscrizioni ai corsi</h2>
          <p className="mb-2 text-xs text-slate-500">Sospendi o termina l&apos;iscrizione quando la persona smette di frequentare.</p>
          <ul className="divide-y divide-slate-100">
            {member.enrollments.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="text-sm font-medium">{e.course.name}</span>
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
              </li>
            ))}
          </ul>
        </section>
      )}

      {hasRecords && (
        <section className="card mt-4">
          <h2 className="mb-1 font-bold">Correggi registrazioni</h2>
          <p className="mb-2 text-xs text-slate-500">Per correggere una voce sbagliata: eliminala e registrala di nuovo dalla scheda.</p>
          <ul className="divide-y divide-slate-100 text-sm">
            {member.certificates.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-1.5">
                <span>
                  Certificato {CERTIFICATE_TYPES[c.type].toLowerCase()} · scade {formatDate(c.expiryDate)}
                </span>
                <DeleteButton action={deleteCertificate} id={c.id} confirm="Eliminare questo certificato?" />
              </li>
            ))}
            {subscriptions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-1.5">
                <span>
                  {SUBSCRIPTION_TYPES[s.type]} {s.courseName} · {formatDate(s.startDate)} → {formatDate(s.endDate)}
                </span>
                <DeleteButton action={deleteSubscription} id={s.id} confirm="Eliminare questo abbonamento?" />
              </li>
            ))}
            {member.payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-1.5">
                <span>
                  Pagamento {formatEuro(p.amount)} · {formatDate(p.date)} · {p.course?.name ?? PAYMENT_REASONS[p.reason]}
                </span>
                <DeleteButton action={deletePayment} id={p.id} confirm="Eliminare questo pagamento?" />
              </li>
            ))}
          </ul>
        </section>
      )}

      <form action={deleteMember} className="mt-8 border-t border-slate-200 pt-4 text-right">
        <input type="hidden" name="id" value={member.id} />
        <SubmitButton
          className="btn-danger min-h-11 w-full sm:w-auto"
          confirm={`Eliminare definitivamente ${name} con certificati, pagamenti e presenze?`}
        >
          Elimina {name}
        </SubmitButton>
      </form>
    </FormPage>
  );
}
