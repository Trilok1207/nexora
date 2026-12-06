import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth-forms";
import { Alert } from "@/components/ui";
import Link from "next/link";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Invalid reset link</h1>
        <div className="mt-5">
          <Alert tone="error">
            This link is missing its token. Request a new one from the{" "}
            <Link href="/forgot-password" className="underline">
              forgot password
            </Link>{" "}
            page.
          </Alert>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Choose a new password</h1>
      <p className="mt-1.5 text-[13.5px] text-mist-400">
        For your security, every existing session will be signed out.
      </p>
      <div className="mt-7">
        <ResetPasswordForm token={token} />
      </div>
    </div>
  );
}
