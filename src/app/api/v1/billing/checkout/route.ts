import { redirect } from "next/navigation";
import { canPublishCheckout } from "@/lib/billing-guard";
import { createCheckout } from "@/lib/billing";
import { PLANS, type PlanId } from "@/lib/plans";
import { apiUser, json, sameOrigin } from "@/lib/http";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Cross-origin request rejected." }, 403);

  const user = await apiUser();
  if (!user) {
    if ((request.headers.get("content-type") ?? "").includes("application/json")) {
      return json({ error: "Authentication required." }, 401);
    }
    redirect("/login?next=%2Fapp%2Fbilling");
  }

  const limit = rateLimit(rateLimitKey("checkout", user.id), 6, 10 * 60 * 1000);
  if (!limit.allowed) {
    redirect("/app/billing?error=Too%20many%20checkout%20attempts.%20Try%20again%20shortly.");
  }

  const wantsJson = (request.headers.get("content-type") ?? "").includes("application/json");
  let plan = "";
  try {
    if (wantsJson) {
      const body = (await request.json()) as { plan?: string };
      plan = String(body.plan ?? "");
    } else {
      const form = await request.formData();
      plan = String(form.get("plan") ?? "");
    }
  } catch {
    return wantsJson ? json({ error: "Invalid request body." }, 400) : redirect("/app/billing");
  }

  if (!canPublishCheckout(plan)) {
    const message = "Choose a paid plan to continue.";
    return wantsJson ? json({ error: message }, 422) : redirect(`/app/billing?error=${encodeURIComponent(message)}`);
  }

  const result = await createCheckout({
    userId: user.id,
    email: user.email,
    plan: plan as PlanId,
  });

  if (!result.ok) {
    if (wantsJson) {
      return json({ error: result.error, setupRequired: result.setupRequired ?? false }, result.status);
    }
    redirect(`/app/billing?error=${encodeURIComponent(result.error)}`);
  }

  if (wantsJson) return json({ url: result.url, sessionId: result.id });
  return Response.redirect(result.url, 303);
}

export async function GET() {
  return json({ error: "Use POST to start checkout.", plans: Object.keys(PLANS) }, 405);
}
