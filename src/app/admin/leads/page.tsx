import { MemberList, type MemberSearch } from "../iscritti/MemberList";
import { requireAdmin } from "@/lib/auth";

export default async function LeadsPage({ searchParams }: { searchParams: Promise<MemberSearch> }) {
  await requireAdmin();
  return <MemberList mode="leads" search={await searchParams} />;
}
