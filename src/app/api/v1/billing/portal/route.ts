import { redirect } from "next/navigation";
import { createPortalSession } from "@/lib/billing";
import { get } from "@/lib/db";
import { apiUser, json, sameOrigin } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Opens the Stripe customer portal. Card updates and cancellations happen at Stripe, never locally. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Cross-origin request rejected." }, 403);

  const wantsJson = (request.headers.get("content-type") ?? "").includes("application/json");
  const user = await apiUser();
  if (!user) {
    if (wantsJson) return json({ error: "Authentication required." }, 401);
    redirect("/login?next=%2Fapp%2Fbilling");
  }

  const subscription = await get<{ provider_customer: string; provider: string }>(
    "SELECT provider_customer, provider FROM subscriptions WHERE user_id = ?",
    user.id,
  );

  const result = await createPortalSession({
    customerId: subscription?.provider_customer ?? "",
  });

  if (!result.ok) {
    if (wantsJson) return json({ error: result.error }, result.status);
    redirect(`/app/billing?error=${encodeURIComponent(result.error)}`);
  }
  return Response.redirect(result.url, 303);
}

export async function GET() {
  return json({ error: "Use POST to open the billing portal." }, 405);
}
