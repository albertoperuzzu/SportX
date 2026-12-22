import { MemberList, type MemberSearch } from "../iscritti/MemberList";

export default async function LeadsPage({ searchParams }: { searchParams: Promise<MemberSearch> }) {
  return <MemberList mode="leads" search={await searchParams} />;
}
