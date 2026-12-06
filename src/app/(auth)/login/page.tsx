import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "@/components/auth-forms";
import { Alert } from "@/components/ui";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/app");
  const params = await searchParams;

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Welcome back</h1>
      <p className="mt-1.5 text-[13.5px] text-mist-400">
        Sign in to your identity, graph and agent workspace.
      </p>
      {params.error === "session" ? (
        <div className="mt-5">
          <Alert tone="warning">Your session expired. Sign in again to continue.</Alert>
        </div>
      ) : null}
      <div className="mt-7">
        <LoginForm next={params.next} />
      </div>
    </div>
  );
}
