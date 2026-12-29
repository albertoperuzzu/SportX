import { MemberList, type MemberSearch } from "./MemberList";
import { requireAdmin } from "@/lib/auth";

export default async function MembersPage({ searchParams }: { searchParams: Promise<MemberSearch> }) {
  await requireAdmin();
  return <MemberList mode="iscritti" search={await searchParams} />;
}
