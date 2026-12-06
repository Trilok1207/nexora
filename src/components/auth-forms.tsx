"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  loginAction,
  registerAction,
  requestPasswordResetAction,
  resetPasswordAction,
  type AuthState,
} from "@/lib/actions/auth";
import { contactAction, type ContactState } from "@/lib/actions/public";
import { Alert, Button, Field, Input } from "@/components/ui";
import { Icon } from "@/components/icons";

function Submit({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? pendingLabel : label}
      {pending ? null : <Icon name="arrowRight" size={16} />}
    </Button>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction] = useActionState<AuthState | null, FormData>(loginAction, null);
  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state?.notice ? <Alert tone="success">{state.notice}</Alert> : null}
      <input type="hidden" name="next" value={next ?? "/app"} />
      <Field label="Email" htmlFor="email" error={state?.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required placeholder="you@domain.com" />
      </Field>
      <Field label="Password" htmlFor="password" error={state?.fieldErrors?.password}>
        <Input id="password" name="password" type="password" autoComplete="current-password" required placeholder="••••••••••" />
      </Field>
      <div className="flex items-center justify-between text-[12.5px]">
        <Link href="/forgot-password" className="link">
          Forgot password?
        </Link>
        <Link href="/register" className="text-mist-400 hover:text-white">
          Create an account
        </Link>
      </div>
      <Submit label="Sign in" pendingLabel="Signing in…" />
    </form>
  );
}

export function RegisterForm() {
  const [state, formAction] = useActionState<AuthState | null, FormData>(registerAction, null);
  const errors = state?.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
      <Field label="Full name" htmlFor="name" error={errors.name}>
        <Input id="name" name="name" autoComplete="name" required placeholder="Aarav Mehta" />
      </Field>
      <Field label="Work email" htmlFor="email" error={errors.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required placeholder="you@domain.com" />
      </Field>
      <Field
        label="Password"
        htmlFor="password"
        error={errors.password}
        hint="At least 10 characters with a letter and a number."
      >
        <Input id="password" name="password" type="password" autoComplete="new-password" required placeholder="••••••••••" />
      </Field>
      <label className="flex items-start gap-2.5 text-[12.5px] leading-relaxed text-mist-400">
        <input type="checkbox" name="acceptTerms" className="mt-0.5 h-4 w-4 rounded border-white/20" required />
        <span>
          I agree to the{" "}
          <Link href="/about#terms" className="link">
            terms of use
          </Link>{" "}
          and{" "}
          <Link href="/about#privacy" className="link">
            privacy policy
          </Link>
          . I can export or delete my data at any time.
        </span>
      </label>
      {errors.acceptTerms ? <p className="text-xs text-rose-400">{errors.acceptTerms}</p> : null}
      <Submit label="Create account" pendingLabel="Creating account…" />
      <p className="text-center text-[12px] text-mist-500">
        Already a member?{" "}
        <Link href="/login" className="text-violet-300 hover:text-violet-200">
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, formAction] = useActionState<AuthState | null, FormData>(
    requestPasswordResetAction,
    null,
  );
  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state?.notice ? <Alert tone="success">{state.notice}</Alert> : null}
      <Field label="Email" htmlFor="email" error={state?.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required placeholder="you@domain.com" />
      </Field>
      <Submit label="Send reset link" pendingLabel="Sending…" />
      <p className="text-center text-[12px] text-mist-500">
        <Link href="/login" className="text-violet-300 hover:text-violet-200">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction] = useActionState<AuthState | null, FormData>(resetPasswordAction, null);
  if (state?.notice) {
    return (
      <div className="space-y-4">
        <Alert tone="success">{state.notice}</Alert>
        <Link href="/login" className="inline-flex text-[13px] font-medium text-violet-300 hover:text-violet-200">
          Go to sign in →
        </Link>
      </div>
    );
  }
  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
      <input type="hidden" name="token" value={token} />
      <Field
        label="New password"
        htmlFor="password"
        error={state?.fieldErrors?.password}
        hint="At least 10 characters with a letter and a number."
      >
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
      </Field>
      <Submit label="Update password" pendingLabel="Updating…" />
    </form>
  );
}

export function ContactForm() {
  const [state, formAction] = useActionState<ContactState | null, FormData>(contactAction, null);
  if (state?.notice) {
    return <Alert tone="success" title="Message recorded">{state.notice}</Alert>;
  }
  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="name" error={state?.fieldErrors?.name}>
          <Input id="name" name="name" required placeholder="Your name" />
        </Field>
        <Field label="Email" htmlFor="contact-email" error={state?.fieldErrors?.email}>
          <Input id="contact-email" name="email" type="email" required placeholder="you@domain.com" />
        </Field>
      </div>
      <Field label="How can we help?" htmlFor="message" error={state?.fieldErrors?.message}>
        <textarea
          id="message"
          name="message"
          required
          minLength={10}
          className="input min-h-[120px]"
          placeholder="Tell us about your team, your organisation or the problem you want to solve."
        />
      </Field>
      <Submit label="Send message" pendingLabel="Sending…" />
    </form>
  );
}
