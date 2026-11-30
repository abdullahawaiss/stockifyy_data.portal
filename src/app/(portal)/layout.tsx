import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import Shell from "@/components/shell";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  return <Shell email={session.user.email}>{children}</Shell>;
}
