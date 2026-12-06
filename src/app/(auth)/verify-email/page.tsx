import type { Metadata } from "next";
import Link from "next/link";
import { verifyEmailAction } from "@/lib/actions/auth";
import { ButtonLink } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "Verify your email" };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const verified = token ? await verifyEmailAction(token) : false;

  return (
    <div className="text-center">
      <span
        className={`mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full ${
          verified
            ? "bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-500/25"
            : "bg-rose-500/10 text-rose-300 ring-1 ring-rose-500/25"
        }`}
      >
        <Icon name={verified ? "check" : "close"} size={22} />
      </span>
      <h1 className="mt-4 text-2xl font-semibold tracking-[-0.02em] text-white">
        {verified ? "Email verified" : "This link is invalid or expired"}
      </h1>
      <p className="mt-2 text-[13.5px] leading-relaxed text-mist-400">
        {verified
          ? "Your email is confirmed. Verified members carry a stronger trust signal and can publish opportunities."
          : "Verification links expire after 24 hours and can only be used once. Sign in and request a new link from Settings."}
      </p>
      <div className="mt-7 flex justify-center gap-3">
        <ButtonLink href="/app" size="md">
          Go to workspace
        </ButtonLink>
        <ButtonLink href="/login" size="md" variant="secondary">
          Sign in
        </ButtonLink>
      </div>
      <p className="mt-6 text-[12px] text-mist-500">
        Need help?{" "}
        <Link href="/contact" className="link">
          Contact the team
        </Link>
      </p>
    </div>
  );
}
