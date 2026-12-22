import { MemberList, type MemberSearch } from "./MemberList";

export default async function MembersPage({ searchParams }: { searchParams: Promise<MemberSearch> }) {
  return <MemberList mode="iscritti" search={await searchParams} />;
}
