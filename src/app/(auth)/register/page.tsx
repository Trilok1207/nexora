import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { RegisterForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Create your account" };

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect("/app");

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Create your identity</h1>
      <p className="mt-1.5 text-[13.5px] text-mist-400">
        Free to start. No credit card, no fake AI promises — just a graph you control.
      </p>
      <div className="mt-7">
        <RegisterForm />
      </div>
    </div>
  );
}
