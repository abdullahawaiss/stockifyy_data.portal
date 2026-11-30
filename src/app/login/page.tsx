import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { googleEnabled } from "@/lib/google";
import AuthPage from "@/components/auth-page";

export const metadata = { title: "Sign in" };
const ERRORS: Record<string, string> = {
  no_access: "This Google account does not have access. Ask your administrator to add it.",
  google_failed: "Google sign-in did not complete. Please try again.",
  google_off: "Google sign-in is not set up yet.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getSession()) redirect("/dashboard");
  const { error } = await searchParams;
  return <AuthPage google={googleEnabled} error={error ? ERRORS[error] ?? "" : ""} />;
}
