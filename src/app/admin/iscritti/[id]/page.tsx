import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, CertBadge, PageHeader } from "@/components/ui";
import { certificateStatus } from "@/lib/certificates";
import { prisma } from "@/lib/db";
import { formatDate, today } from "@/lib/dates";
import {
  CERTIFICATE_TYPES,
  CONTACT_STATUS,
  CONTACT_STATUS_COLORS,
  ENROLLMENT_STATUS,
  formatEuro,
  PAYMENT_METHODS,
  PAYMENT_REASONS,
} from "@/lib/format";
import { SubBadge } from "@/components/SubBadge";
import { BottomBar, BottomBarMore } from "@/components/BottomBar";
import { ContactButtons, CsenBadge, WhatsappToggle } from "@/components/Flags";
import { loadSubscriptionStatuses } from "@/lib/subscription-status";
import { CARNET_ENTRIES, SUBSCRIPTION_TYPES } from "@/lib/subscriptions";
import { requireAdmin } from "@/lib/auth";

export default async function MemberDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const member = await prisma.member.findUnique({
    where: { id },
    include: {
      createdBy: true,
      certificates: { orderBy: { expiryDate: "desc" } },
      enrollments: {
        include: { course: true, subscriptions: { orderBy: { startDate: "desc" } } },
        orderBy: { enrolledAt: "desc" },
      },
      payments: { include: { course: true }, orderBy: { date: "desc" } },
      attendances: {
        include: { lesson: { include: { course: true } } },
        orderBy: { lesson: { date: "desc" } },
        take: 30,
      },
    },
  });
  if (!member) notFound();

  const subStatuses = await loadSubscriptionStatuses(member.enrollments, today());
  const cert = certificateStatus(member.certificates);
  const isEnrolled = member.enrollments.some((e) => e.status === "ATTIVA");
  const presentCount = member.attendances.filter((a) => a.present).length;
  const paidTotal = member.payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const base = `/admin/iscritti/${member.id}`;

  const fields: [label: string, value: string | null][] = [
    ["Telefono", member.phone],
    ["Email", member.email],
    ["Codice fiscale", member.fiscalCode],
    ["Data di nascita", member.birthDate ? formatDate(member.birthDate) : null],
    ["Luogo di nascita", member.birthPlace],
    ["Indirizzo", member.address],
    ["Città", member.city],
    ["CAP", member.zip],
    ["N. tessera", member.cardNumber],
    ["Referente", member.referent],
    ["Modulo di tesseramento", member.membershipForm ? "Firmato" : null],
  ];
  const filled = fields.filter(([, v]) => v);
  const missing = fields.filter(([, v]) => !v).map(([label]) => label.toLowerCase());

  return (
    <>
      <PageHeader
        title={`${member.firstName} ${member.lastName}`}
        subtitle={
          <span className="mt-1 inline-flex flex-wrap items-center gap-2">
            <Badge color={CONTACT_STATUS_COLORS[member.contactStatus]}>{CONTACT_STATUS[member.contactStatus]}</Badge>
            {member.csenMember ? <CsenBadge /> : <Badge color="slate">Non tesserato CSEN</Badge>}
            <span className="inline-flex items-center gap-1">
              Certificato <CertBadge {...cert} />
            </span>
            {member.incomplete && <Badge color="amber">Anagrafica da completare</Badge>}
          </span>
        }
        back={isEnrolled ? { href: "/admin/iscritti", label: "Iscritti" } : { href: "/admin/leads", label: "Leads" }}
      />

      <div className="mb-4 space-y-3">
        <ContactButtons phone={member.phone} email={member.email} />
        <nav className="hidden flex-wrap gap-2 sm:flex">
          <Link href={`${base}/modifica`} className="btn-primary min-h-11">
            ✎ Modifica
          </Link>
          <Link href={`${base}/pagamento`} className="btn-accent min-h-11">
            + Pagamento
          </Link>
          {member.enrollments.length > 0 && (
            <Link href={`${base}/abbonamento`} className="btn-secondary min-h-11">
              + Abbonamento
            </Link>
          )}
          <Link href={`${base}/certificato`} className="btn-secondary min-h-11">
            + Certificato
          </Link>
          <Link href={`${base}/corso`} className="btn-secondary min-h-11">
            Iscrivi a un corso
          </Link>
        </nav>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-2 font-bold">Dati</h2>
          {filled.length > 0 && (
            <dl className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-1.5 text-sm sm:grid-cols-[10rem_1fr]">
              {filled.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-slate-500">{label}</dt>
                  <dd className="min-w-0 font-medium break-words">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {missing.length > 0 && (
            <p className="mt-3 text-sm text-slate-500">
              <span className="font-semibold text-amber-700">Mancano:</span> {missing.join(", ")}.
            </p>
          )}
          {member.notes && <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm whitespace-pre-line">{member.notes}</p>}
          {member.createdBy && (
            <p className="mt-3 text-xs text-slate-400">
              Inserito da {member.createdBy.firstName} {member.createdBy.lastName} il {formatDate(member.createdAt)}
            </p>
          )}
        </section>

        <section className="card">
          <h2 className="mb-1 font-bold">Corsi e abbonamenti</h2>
          {member.enrollments.length === 0 ? (
            <p className="text-sm text-slate-500">Nessun corso.</p>
          ) : (
            <>
              <p className="mb-2 text-xs text-slate-500">Tocca WA quando il numero è stato aggiunto al gruppo del corso.</p>
              <ul className="divide-y divide-slate-100">
                {member.enrollments.map((e) => {
                  const status = subStatuses.get(e.id)!;
                  return (
                    <li key={e.id} className="py-3 first:pt-1 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0">
                          <Link href={`/admin/corsi/${e.courseId}`} className="link">
                            {e.course.name}
                          </Link>
                          <span className="block text-xs text-slate-500">
                            dal {formatDate(e.enrolledAt)}
                            {e.status !== "ATTIVA" && <> · iscrizione {ENROLLMENT_STATUS[e.status].toLowerCase()}</>}
                          </span>
                        </span>
                        <WhatsappToggle enrollmentId={e.id} on={e.whatsappGroup} compact />
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <SubBadge status={status} />
                        {status.uncovered > 0 && <span className="text-xs text-red-600">{status.uncovered} presenze non coperte</span>}
                      </div>
                      {e.subscriptions.length > 0 && (
                        <ul className="mt-1.5 space-y-0.5 text-sm text-slate-600">
                          {e.subscriptions.map((sub) => (
                            <li key={sub.id}>
                              <strong className="text-slate-800">{SUBSCRIPTION_TYPES[sub.type]}</strong> {formatDate(sub.startDate)} →{" "}
                              {formatDate(sub.endDate)}
                              {sub.type === "CARNET" && (
                                <>
                                  {" "}
                                  · {status.carnetUsage.get(sub.id) ?? 0}/{sub.entries ?? CARNET_ENTRIES} ingressi
                                </>
                              )}
                              {sub.price && <> · {formatEuro(sub.price)}</>}
                              {sub.notes && <span className="block text-xs text-slate-500">{sub.notes}</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>

        <section className="card">
          <h2 className="mb-2 font-bold">Certificati medici</h2>
          {member.certificates.length === 0 ? (
            <p className="text-sm text-slate-500">Nessun certificato registrato.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {member.certificates.map((c) => (
                <li key={c.id} className="py-1.5">
                  <strong>Scade {formatDate(c.expiryDate)}</strong>
                  <span className="text-slate-600">
                    {" "}
                    · {CERTIFICATE_TYPES[c.type]}
                    {c.issueDate && <> · rilasciato {formatDate(c.issueDate)}</>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <h2 className="mb-2 font-bold">
            Pagamenti{" "}
            {member.payments.length > 0 && <span className="text-sm font-normal text-slate-500">· totale {formatEuro(paidTotal)}</span>}
          </h2>
          {member.payments.length === 0 ? (
            <p className="text-sm text-slate-500">Nessun pagamento registrato.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {member.payments.map((p) => (
                <li key={p.id} className="flex items-baseline justify-between gap-3 py-1.5">
                  <span className="min-w-0">
                    {PAYMENT_REASONS[p.reason]}
                    {(p.course || p.period) && (
                      <span className="text-slate-600"> · {[p.course?.name, p.period].filter(Boolean).join(" · ")}</span>
                    )}
                    <span className="block text-xs text-slate-500">
                      {formatDate(p.date)} · {PAYMENT_METHODS[p.method]}
                      {p.notes && <> · {p.notes}</>}
                    </span>
                  </span>
                  <strong className="shrink-0">{formatEuro(p.amount)}</strong>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card lg:col-span-2">
          <h2 className="mb-2 font-bold">
            Presenze recenti{" "}
            {member.attendances.length > 0 && (
              <span className="text-sm font-normal text-slate-500">
                · {presentCount}/{member.attendances.length} presente
              </span>
            )}
          </h2>
          {member.attendances.length === 0 ? (
            <p className="text-sm text-slate-500">Nessuna presenza registrata.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {member.attendances.map((a) => (
                <Link key={a.id} href={`/calendario/${a.lessonId}`}>
                  <Badge color={a.present ? "green" : "red"}>
                    {formatDate(a.lesson.date)} · {a.lesson.course.name}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <BottomBar>
        <Link href={`${base}/modifica`} className="btn-primary">
          ✎ Modifica
        </Link>
        <Link href={`${base}/pagamento`} className="btn-accent">
          + Pagamento
        </Link>
        <BottomBarMore>
          {member.enrollments.length > 0 && <Link href={`${base}/abbonamento`}>+ Abbonamento</Link>}
          <Link href={`${base}/certificato`}>+ Certificato</Link>
          <Link href={`${base}/corso`}>Iscrivi a un corso</Link>
        </BottomBarMore>
      </BottomBar>
    </>
  );
}
