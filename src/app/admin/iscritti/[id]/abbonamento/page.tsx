import Link from "next/link";
import { notFound } from "next/navigation";
import { FormPage } from "@/components/FormPage";
import { prisma } from "@/lib/db";
import { addSubscription } from "../../actions";
import { PRICE_FIELDS } from "../../../corsi/CourseFields";
import { SubscriptionForm } from "../../SubscriptionForm";
import { requireAdmin } from "@/lib/auth";

export default async function NewSubscriptionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ iscrizione?: string }>;
}) {
  await requireAdmin();
  const [{ id }, { iscrizione }] = await Promise.all([params, searchParams]);
  const member = await prisma.member.findUnique({
    where: { id },
    include: { enrollments: { include: { course: true }, orderBy: { enrolledAt: "desc" } } },
  });
  if (!member) notFound();
  const back = `/admin/iscritti/${member.id}`;
  const enrollments = member.enrollments.map((e) => ({
    id: e.id,
    courseName: e.course.name,
    prices: Object.fromEntries(PRICE_FIELDS.map(([name, type]) => [type, e.course[name]?.toString() ?? ""])),
  }));

  return (
    <FormPage title="Nuovo abbonamento" subtitle={`${member.firstName} ${member.lastName}`} back={back} backLabel="Scheda">
      {enrollments.length === 0 ? (
        <div className="card text-sm text-slate-600">
          Iscrivi prima la persona a un corso.{" "}
          <Link href={`${back}/corso`} className="link">
            Iscrivi a un corso
          </Link>
        </div>
      ) : (
        <SubscriptionForm enrollments={enrollments} action={addSubscription} defaultEnrollmentId={iscrizione} back={back} />
      )}
    </FormPage>
  );
}
