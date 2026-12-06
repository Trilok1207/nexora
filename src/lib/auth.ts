import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { all, get, newId, nowIso, run, tx } from "@/lib/db";

export const SESSION_COOKIE = "nexora_session";
const SESSION_DAYS = 30;

export type Role = "member" | "recruiter" | "org_admin" | "admin";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  handle: string;
  role: Role;
  plan: "free" | "pro" | "ai_premium" | "recruiter" | "enterprise";
  email_verified_at: string | null;
  headline: string;
  bio: string;
  location: string;
  website: string;
  avatar_hue: number;
  visibility: "public" | "connections" | "private";
  open_to: string;
  created_at: string;
};

/* ------------------------------------------------------------------ */
/* Password hashing                                                    */
/* ------------------------------------------------------------------ */

const SCRYPT_N = 16384;
const SCRYPT_r = 8;
const SCRYPT_p = 1;
const KEYLEN = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, KEYLEN, { N: SCRYPT_N, r: SCRYPT_r, p: SCRYPT_p });
  return [
    "scrypt",
    SCRYPT_N,
    SCRYPT_r,
    SCRYPT_p,
    salt.toString("base64url"),
    derived.toString("base64url"),
  ].join("$");
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [scheme, n, r, p, saltPart, hashPart] = stored.split("$");
    if (scheme !== "scrypt" || !saltPart || !hashPart) return false;
    const salt = Buffer.from(saltPart, "base64url");
    const expected = Buffer.from(hashPart, "base64url");
    const derived = scryptSync(password, salt, expected.length, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
    });
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/* ------------------------------------------------------------------ */
/* Sessions                                                            */
/* ------------------------------------------------------------------ */

export async function createSession(userId: string, userAgent = ""): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await run(
    `INSERT INTO sessions (id, user_id, token_hash, user_agent, expires_at)
     VALUES (?, ?, ?, ?, ?)`,
    newId("sess"),
    userId,
    sha256(token),
    userAgent.slice(0, 300),
    expires.toISOString(),
  );
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
  return token;
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await run("DELETE FROM sessions WHERE token_hash = ?", sha256(token));
  store.delete(SESSION_COOKIE);
}

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = await get<SessionUser & { expires_at: string }>(
    `SELECT u.*, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?`,
    sha256(token),
  );
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await run("DELETE FROM sessions WHERE token_hash = ?", sha256(token));
    return null;
  }
  return row;
});

export async function requireUser(next?: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  }
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser("/admin");
  if (user.role !== "admin") redirect("/app?error=forbidden");
  return user;
}

export function isAdmin(user: SessionUser): boolean {
  return user.role === "admin";
}

/* ------------------------------------------------------------------ */
/* Audit log                                                           */
/* ------------------------------------------------------------------ */

export async function audit(
  actorId: string | null,
  action: string,
  targetType = "",
  targetId = "",
  meta: Record<string, unknown> = {},
): Promise<void> {
  let ip = "";
  try {
    const h = await headers();
    ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim().slice(0, 64);
  } catch {
    ip = "";
  }
  await run(
    `INSERT INTO audit_logs (id, actor_id, action, target_type, target_id, meta, ip)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    newId("audit"),
    actorId,
    action,
    targetType,
    targetId,
    JSON.stringify(meta),
    ip,
  );
}

/* ------------------------------------------------------------------ */
/* Profile helpers                                                     */
/* ------------------------------------------------------------------ */

export async function skillSlugsFor(userId: string): Promise<string[]> {
  const rows = await all<{ slug: string }>(
    `SELECT s.slug FROM user_skills us JOIN skills s ON s.id = us.skill_id
      WHERE us.user_id = ?`,
    userId,
  );
  return rows.map((r) => r.slug);
}

export function handleFrom(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 20);
  return base || "member";
}

export async function uniqueHandle(name: string): Promise<string> {
  const base = handleFrom(name);
  let candidate = base;
  let attempt = 0;
  while (await get<{ id: string }>("SELECT id FROM users WHERE handle = ?", candidate)) {
    attempt += 1;
    candidate = `${base}${attempt}`;
  }
  return candidate;
}

export async function registerUser(input: {
  email: string;
  password: string;
  name: string;
}): Promise<SessionUser> {
  const existing = await get<{ id: string }>("SELECT id FROM users WHERE email = ?", input.email);
  if (existing) throw new Error("An account with this email already exists.");

  const id = newId("usr");
  const handle = await uniqueHandle(input.name);
  const hue = Math.floor(Math.random() * 360);
  await tx(async () => {
    await run(
      `INSERT INTO users (id, email, password_hash, name, handle, avatar_hue, headline, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      input.email.toLowerCase(),
      hashPassword(input.password),
      input.name,
      handle,
      hue,
      "New on NEXORA",
      nowIso(),
    );
    await run(
      `INSERT INTO consents (user_id, kind, granted) VALUES (?, 'terms', 1), (?, 'analytics', 0)`,
      id,
      id,
    );
    await run(
      `INSERT INTO subscriptions (id, user_id, plan, status, provider) VALUES (?, ?, 'free', 'active', 'none')`,
      newId("sub"),
      id,
    );
  });
  const user = await get<SessionUser>("SELECT * FROM users WHERE id = ?", id);
  if (!user) throw new Error("Account creation failed.");
  return user;
}
