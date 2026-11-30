import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import AuthPage from "@/components/auth-page";

export const metadata = { title: "Sign in" };
export default async function Page() {
  if (await getSession()) redirect("/dashboard");
  return <AuthPage mode="login" />;
}
