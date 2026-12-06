"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { randomBytes } from "node:crypto";
import { get, newId, nowIso, run } from "@/lib/db";
import {
  audit,
  createSession,
  destroySession,
  getCurrentUser,
  hashPassword,
  registerUser,
  sha256,
  verifyPassword,
} from "@/lib/auth";
import { absoluteUrl, sendMail } from "@/lib/mailer";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";
import {
  emailSchema,
  fieldErrors,
  loginSchema,
  passwordSchema,
  registerSchema,
  type FieldErrors,
} from "@/lib/validation";

export type AuthState = { error?: string; fieldErrors?: FieldErrors; notice?: string };

async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "local").split(",")[0].trim();
}

function safeNext(value: unknown): string {
  if (typeof value !== "string") return "/app";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/login")) return "/app";
  return value;
}

export async function registerAction(
  _prev: AuthState | null,
  formData: FormData,
): Promise<AuthState> {
  const ip = await clientIp();
  const limit = rateLimit(rateLimitKey("register", ip), 8, 10 * 60 * 1000);
  if (!limit.allowed) {
    return { error: "Too many sign-up attempts. Try again in a few minutes." };
  }

  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    acceptTerms: formData.get("acceptTerms"),
  });
  if (!parsed.success) {
    return { error: "Check the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  }

  try {
    const user = await registerUser(parsed.data);
    await createSession(user.id, (await headers()).get("user-agent") ?? "");

    const token = randomBytes(32).toString("base64url");
    await run(
      `INSERT INTO account_tokens (id, user_id, kind, token_hash, expires_at)
       VALUES (?, ?, 'verify_email', ?, ?)`,
      newId("tok"),
      user.id,
      sha256(token),
      new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    );
    const mail = await sendMail({
      to: user.email,
      subject: "Verify your NEXORA email",
      text: `Welcome to NEXORA, ${user.name}.\n\nConfirm your email address:\n${absoluteUrl(`/verify-email?token=${token}`)}\n\nThis link expires in 24 hours.`,
    });
    if (!mail.delivered) {
      console.info(
        `[nexora] Verification link for ${user.email}: ${absoluteUrl(`/verify-email?token=${token}`)}`,
      );
    }
    await audit(user.id, "auth.register", "user", user.id, { mailDelivered: mail.delivered });
    redirect("/app?welcome=1");
  } catch (error) {
    if (error instanceof Error && error.message.includes("already exists")) {
      return { fieldErrors: { email: "An account with this email already exists." } };
    }
    return { error: "We could not create your account. Please try again." };
  }
}

export async function loginAction(
  _prev: AuthState | null,
  formData: FormData,
): Promise<AuthState> {
  const ip = await clientIp();
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) {
    return { error: "Enter your email and password.", fieldErrors: fieldErrors(parsed.error) };
  }

  const limit = rateLimit(rateLimitKey("login", `${ip}:${parsed.data.email}`), 8, 10 * 60 * 1000);
  if (!limit.allowed) {
    return { error: `Too many attempts. Try again in ${limit.retryAfterSeconds} seconds.` };
  }

  const user = await get<{
    id: string;
    password_hash: string;
    email_verified_at: string | null;
    name: string;
  }>("SELECT id, password_hash, email_verified_at, name FROM users WHERE email = ?", parsed.data.email);

  if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
    await audit(user?.id ?? null, "auth.login_failed", "user", user?.id ?? "");
    return { error: "Email or password is incorrect." };
  }

  await createSession(user.id, (await headers()).get("user-agent") ?? "");
  await run("DELETE FROM sessions WHERE expires_at < ?", nowIso());
  await audit(user.id, "auth.login", "user", user.id);
  redirect(safeNext(parsed.data.next));
}

export async function logoutAction(): Promise<void> {
  const user = await getCurrentUser();
  await destroySession();
  if (user) await audit(user.id, "auth.logout", "user", user.id);
  redirect("/");
}

export async function requestPasswordResetAction(
  _prev: AuthState | null,
  formData: FormData,
): Promise<AuthState> {
  const ip = await clientIp();
  const limit = rateLimit(rateLimitKey("reset", ip), 5, 15 * 60 * 1000);
  if (!limit.allowed) {
    return { error: "Too many reset requests. Try again later." };
  }
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) {
    return { fieldErrors: { email: "Enter the email address on your account." } };
  }

  const user = await get<{ id: string; email: string; name: string }>(
    "SELECT id, email, name FROM users WHERE email = ?",
    parsed.data,
  );

  if (user) {
    const token = randomBytes(32).toString("base64url");
    await run(
      `INSERT INTO account_tokens (id, user_id, kind, token_hash, expires_at)
       VALUES (?, ?, 'reset_password', ?, ?)`,
      newId("tok"),
      user.id,
      sha256(token),
      new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    );
    const mail = await sendMail({
      to: user.email,
      subject: "Reset your NEXORA password",
      text: `Hi ${user.name},\n\nReset your password:\n${absoluteUrl(`/reset-password?token=${token}`)}\n\nThis link expires in one hour. If you did not request it, ignore this email.`,
    });
    if (!mail.delivered) {
      console.info(
        `[nexora] Password reset link for ${user.email}: ${absoluteUrl(`/reset-password?token=${token}`)}`,
      );
    }
    await audit(user.id, "auth.password_reset_requested", "user", user.id);
  }

  return {
    notice:
      "If an account exists for that address, a reset link is on its way. Check your inbox and spam folder.",
  };
}

export async function resetPasswordAction(
  _prev: AuthState | null,
  formData: FormData,
): Promise<AuthState> {
  const token = String(formData.get("token") ?? "");
  const password = passwordSchema.safeParse(formData.get("password"));
  if (!token) return { error: "This reset link is invalid." };
  if (!password.success) {
    return { fieldErrors: { password: password.error.issues[0]?.message ?? "Invalid password." } };
  }

  const record = await get<{ id: string; user_id: string }>(
    `SELECT id, user_id FROM account_tokens
      WHERE token_hash = ? AND kind = 'reset_password' AND used_at IS NULL AND expires_at > ?`,
    sha256(token),
    nowIso(),
  );
  if (!record) return { error: "This reset link has expired or was already used." };

  await run("UPDATE users SET password_hash = ? WHERE id = ?", hashPassword(password.data), record.user_id);
  await run("UPDATE account_tokens SET used_at = ? WHERE id = ?", nowIso(), record.id);
  await run("DELETE FROM sessions WHERE user_id = ?", record.user_id);
  await audit(record.user_id, "auth.password_reset", "user", record.user_id);
  return { notice: "Password updated. You can sign in with your new password." };
}

export async function verifyEmailAction(token: string): Promise<boolean> {
  const record = await get<{ id: string; user_id: string }>(
    `SELECT id, user_id FROM account_tokens
      WHERE token_hash = ? AND kind = 'verify_email' AND used_at IS NULL AND expires_at > ?`,
    sha256(token),
    nowIso(),
  );
  if (!record) return false;
  await run("UPDATE users SET email_verified_at = ? WHERE id = ?", nowIso(), record.user_id);
  await run("UPDATE account_tokens SET used_at = ? WHERE id = ?", nowIso(), record.id);
  await audit(record.user_id, "auth.email_verified", "user", record.user_id);
  return true;
}
