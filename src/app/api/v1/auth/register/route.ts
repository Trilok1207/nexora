import { headers } from "next/headers";
import { audit, createSession, registerUser } from "@/lib/auth";
import { json, sameOrigin } from "@/lib/http";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";
import { fieldErrors, registerSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Cross-origin request rejected." }, 403);

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const limit = rateLimit(rateLimitKey("register-api", ip), 8, 10 * 60 * 1000);
  if (!limit.allowed) {
    return json({ error: "Too many sign-up attempts." }, 429, { "retry-after": String(limit.retryAfterSeconds) });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "Expected a JSON body." }, 400);
  }

  const parsed = registerSchema.safeParse({
    name: body.name,
    email: body.email,
    password: body.password,
    acceptTerms: body.acceptTerms ?? "on",
  });
  if (!parsed.success) {
    return json({ error: "Validation failed.", fieldErrors: fieldErrors(parsed.error) }, 422);
  }

  try {
    const user = await registerUser(parsed.data);
    await createSession(user.id, h.get("user-agent") ?? "");
    await audit(user.id, "auth.register", "user", user.id, { channel: "api" });
    return json(
      {
        user: {
          id: user.id,
          name: user.name,
          handle: user.handle,
          email: user.email,
          plan: user.plan,
        },
      },
      201,
    );
  } catch (error) {
    if ((error as Error).message.includes("already exists")) {
      return json({ error: "An account with this email already exists." }, 409);
    }
    return json({ error: "Registration failed." }, 500);
  }
}
