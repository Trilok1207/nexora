import { headers } from "next/headers";
import { audit, createSession, verifyPassword } from "@/lib/auth";
import { get } from "@/lib/db";
import { json, sameOrigin } from "@/lib/http";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";
import { fieldErrors, loginSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Cross-origin request rejected." }, 403);

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const limit = rateLimit(rateLimitKey("login-api", ip), 10, 10 * 60 * 1000);
  if (!limit.allowed) {
    return json({ error: "Too many attempts." }, 429, { "retry-after": String(limit.retryAfterSeconds) });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "Expected a JSON body." }, 400);
  }

  const parsed = loginSchema.safeParse({ email: body.email, password: body.password });
  if (!parsed.success) {
    return json({ error: "Validation failed.", fieldErrors: fieldErrors(parsed.error) }, 422);
  }

  const user = await get<{
    id: string;
    name: string;
    handle: string;
    email: string;
    password_hash: string;
    plan: string;
  }>("SELECT id, name, handle, email, password_hash, plan FROM users WHERE email = ?", parsed.data.email);

  if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
    await audit(user?.id ?? null, "auth.login_failed", "user", user?.id ?? "", { channel: "api" });
    return json({ error: "Email or password is incorrect." }, 401);
  }

  await createSession(user.id, h.get("user-agent") ?? "");
  await audit(user.id, "auth.login", "user", user.id, { channel: "api" });
  return json({
    user: { id: user.id, name: user.name, handle: user.handle, email: user.email, plan: user.plan },
  });
}
