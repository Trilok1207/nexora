import { createHmac, timingSafeEqual } from "node:crypto";
import { get, newId, nowIso, run, tx } from "@/lib/db";
import { PLANS, type PlanId } from "@/lib/plans";
import { absoluteUrl } from "@/lib/mailer";

/**
 * Billing. Real Stripe Checkout sessions are created server-side when test or
 * live credentials exist. Without credentials the API returns 503 and the UI
 * states billing is not configured — payments are never simulated.
 */

export type CheckoutResult =
  | { ok: true; url: string; id: string }
  | { ok: false; status: number; error: string; setupRequired?: boolean };

export function billingStatus(): {
  configured: boolean;
  provider: string | null;
  webhookConfigured: boolean;
  missingPrices: PlanId[];
} {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  const prices: Record<string, PlanId> = {
    STRIPE_PRICE_PRO: "pro",
    STRIPE_PRICE_AI_PREMIUM: "ai_premium",
    STRIPE_PRICE_RECRUITER: "recruiter",
    STRIPE_PRICE_ENTERPRISE: "enterprise",
  };
  const missingPrices = Object.entries(prices)
    .filter(([env]) => !process.env[env]?.trim())
    .map(([, plan]) => plan);
  return {
    configured: Boolean(key),
    provider: key ? (key.startsWith("sk_live") ? "stripe-live" : "stripe-test") : null,
    webhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim()),
    missingPrices,
  };
}

function priceIdFor(plan: PlanId): string | null {
  const map: Partial<Record<PlanId, string | undefined>> = {
    pro: process.env.STRIPE_PRICE_PRO,
    ai_premium: process.env.STRIPE_PRICE_AI_PREMIUM,
    recruiter: process.env.STRIPE_PRICE_RECRUITER,
    enterprise: process.env.STRIPE_PRICE_ENTERPRISE,
  };
  return map[plan]?.trim() || null;
}

export async function createCheckout(input: {
  userId: string;
  email: string;
  plan: PlanId;
}): Promise<CheckoutResult> {
  const status = billingStatus();
  if (!status.configured) {
    return {
      ok: false,
      status: 503,
      error:
        "Billing is not configured on this deployment. Add Stripe API keys and price IDs to enable checkout.",
      setupRequired: true,
    };
  }
  const priceId = priceIdFor(input.plan);
  if (!priceId) {
    return {
      ok: false,
      status: 503,
      error: `No Stripe price ID is configured for the ${PLANS[input.plan].name} plan.`,
      setupRequired: true,
    };
  }

  const form = new URLSearchParams({
    mode: "subscription",
    "line_items[0][price]": priceId,
    "line_items[0][quantity]": "1",
    success_url: absoluteUrl("/app/billing?checkout=success"),
    cancel_url: absoluteUrl("/app/billing?checkout=cancelled"),
    client_reference_id: input.userId,
    customer_email: input.email,
    "metadata[plan]": input.plan,
    "metadata[user_id]": input.userId,
    "subscription_data[metadata][plan]": input.plan,
    "subscription_data[metadata][user_id]": input.userId,
    allow_promotion_codes: "true",
  });

  try {
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
      cache: "no-store",
    });
    const payload = (await response.json()) as { url?: string; id?: string; error?: { message?: string } };
    if (!response.ok || !payload.url || !payload.id) {
      return {
        ok: false,
        status: 502,
        error: payload.error?.message ?? `Stripe rejected the checkout request (${response.status}).`,
      };
    }
    return { ok: true, url: payload.url, id: payload.id };
  } catch (error) {
    return { ok: false, status: 502, error: `Stripe unreachable: ${(error as Error).message}` };
  }
}

export function verifyStripeSignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret || !header) return false;
  const parts = header.split(",").reduce<Record<string, string>>((acc, part) => {
    const [key, value] = part.split("=");
    if (key && value) acc[key.trim()] = value.trim();
    return acc;
  }, {});
  if (!parts.t || !parts.v1) return false;
  const timestamp = Number(parts.t);
  if (!Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > 300) return false;

  const expected = createHmac("sha256", secret).update(`${parts.t}.${rawBody}`).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(parts.v1, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

function subscriptionStatus(raw: string | undefined): "active" | "past_due" | "canceled" | "trialing" | "incomplete" {
  switch (raw) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
      return "past_due";
    case "canceled":
    case "unpaid":
    case "incomplete_expired":
      return "canceled";
    default:
      return "incomplete";
  }
}

type StripeEvent = {
  id: string;
  type: string;
  data: {
    object: {
      id?: string;
      customer?: string;
      subscription?: string;
      client_reference_id?: string;
      amount_total?: number;
      amount_paid?: number;
      currency?: string;
      metadata?: Record<string, string>;
      status?: string;
      current_period_end?: number;
      cancel_at_period_end?: boolean;
    };
  };
};

export async function applyStripeEvent(event: StripeEvent): Promise<{ handled: boolean; note: string }> {
  const object = event.data.object;
  const planFromMetadata = object.metadata?.plan as PlanId | undefined;

  if (event.type === "checkout.session.completed") {
    const userId = object.client_reference_id || object.metadata?.user_id;
    if (!userId || !planFromMetadata) return { handled: false, note: "Missing user or plan metadata." };
    await tx(async () => {
      await run("UPDATE users SET plan = ? WHERE id = ?", planFromMetadata, userId);
      const existing = await get<{ id: string }>("SELECT id FROM subscriptions WHERE user_id = ?", userId);
      if (existing) {
        await run(
          `UPDATE subscriptions SET plan = ?, status = 'active', provider = 'stripe',
             provider_customer = ?, provider_ref = ?, updated_at = ? WHERE user_id = ?`,
          planFromMetadata,
          object.customer ?? "",
          object.subscription ?? "",
          nowIso(),
          userId,
        );
      } else {
        await run(
          `INSERT INTO subscriptions (id, user_id, plan, status, provider, provider_customer, provider_ref)
           VALUES (?, ?, ?, 'active', 'stripe', ?, ?)`,
          newId("sub"),
          userId,
          planFromMetadata,
          object.customer ?? "",
          object.subscription ?? "",
        );
      }
      if (object.id && (object.amount_total ?? 0) > 0) {
        const exists = await get<{ id: string }>("SELECT id FROM payments WHERE provider_ref = ?", object.id);
        if (!exists) {
          await run(
            `INSERT INTO payments (id, user_id, provider, provider_ref, amount_cents, currency, status)
             VALUES (?, ?, 'stripe', ?, ?, ?, 'paid')`,
            newId("pay"),
            userId,
            object.id,
            object.amount_total ?? 0,
            object.currency ?? "usd",
          );
        }
      }
      await run(
        `INSERT INTO audit_logs (id, actor_id, action, target_type, target_id, meta)
         VALUES (?, ?, 'billing.checkout_completed', 'user', ?, ?)`,
        newId("audit"),
        userId,
        userId,
        JSON.stringify({ plan: planFromMetadata, event: event.id }),
      );
    });
    return { handled: true, note: "Subscription activated." };
  }

  if (event.type === "customer.subscription.deleted") {
    const sub = await get<{ user_id: string }>(
      "SELECT user_id FROM subscriptions WHERE provider_ref = ?",
      object.id ?? "",
    );
    if (!sub) return { handled: false, note: "Unknown subscription." };
    await tx(async () => {
      await run("UPDATE users SET plan = 'free' WHERE id = ?", sub.user_id);
      await run(
        `UPDATE subscriptions SET plan = 'free', status = 'canceled', updated_at = ? WHERE user_id = ?`,
        nowIso(),
        sub.user_id,
      );
    });
    return { handled: true, note: "Subscription cancelled, plan downgraded to Free." };
  }

  if (event.type === "invoice.paid") {
    const customer = object.customer ?? "";
    const subscription = await get<{ user_id: string }>(
      "SELECT user_id FROM subscriptions WHERE provider_customer = ?",
      customer,
    );
    if (!subscription) return { handled: false, note: "Unknown customer." };
    if ((object.amount_paid ?? 0) > 0 && object.id) {
      const exists = await get<{ id: string }>(
        "SELECT id FROM payments WHERE provider_ref = ?",
        object.id,
      );
      if (!exists) {
        await run(
          `INSERT INTO payments (id, user_id, provider, provider_ref, amount_cents, currency, status, created_at)
           VALUES (?, ?, 'stripe', ?, ?, ?, 'paid', ?)`,
          newId("pay"),
          subscription.user_id,
          object.id,
          object.amount_paid ?? 0,
          object.currency ?? "usd",
          nowIso(),
        );
      }
    }
    await run(
      "UPDATE subscriptions SET status = 'active', updated_at = ? WHERE user_id = ?",
      nowIso(),
      subscription.user_id,
    );
    return { handled: true, note: "Invoice recorded." };
  }

  if (
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated"
  ) {
    let userId = object.metadata?.user_id ?? null;
    if (!userId) {
      const row = await get<{ user_id: string }>(
        "SELECT user_id FROM subscriptions WHERE provider_ref = ? OR provider_customer = ?",
        object.id ?? "",
        object.customer ?? "",
      );
      userId = row?.user_id ?? null;
    }
    if (!userId) return { handled: false, note: "Unknown subscription." };

    const plan = object.metadata?.plan as PlanId | undefined;
    const status = subscriptionStatus(object.status);
    const periodEnd =
      typeof object.current_period_end === "number"
        ? new Date(object.current_period_end * 1000).toISOString()
        : null;

    await tx(async () => {
      await run(
        `UPDATE subscriptions
            SET plan = COALESCE(?, plan), status = ?, provider = 'stripe',
                provider_customer = ?, provider_ref = ?, current_period_end = ?,
                cancel_at_period_end = ?, updated_at = ?
          WHERE user_id = ?`,
        plan ?? null,
        status,
        object.customer ?? "",
        object.id ?? "",
        periodEnd,
        object.cancel_at_period_end ? 1 : 0,
        nowIso(),
        userId,
      );
      if (plan && (status === "active" || status === "trialing")) {
        await run("UPDATE users SET plan = ? WHERE id = ?", plan, userId);
      }
      if (status === "canceled") {
        await run("UPDATE users SET plan = 'free' WHERE id = ?", userId);
      }
    });
    return { handled: true, note: `Subscription ${status}.` };
  }

  if (event.type === "invoice.payment_failed") {
    const sub = await get<{ user_id: string }>(
      "SELECT user_id FROM subscriptions WHERE provider_customer = ?",
      object.customer ?? "",
    );
    if (!sub) return { handled: false, note: "Unknown customer." };
    await run(
      "UPDATE subscriptions SET status = 'past_due', updated_at = ? WHERE user_id = ?",
      nowIso(),
      sub.user_id,
    );
    return { handled: true, note: "Subscription marked past due." };
  }

  return { handled: false, note: `Ignored event type ${event.type}.` };
}

export function entitlementsFor(planId: string) {
  return PLANS[(planId as PlanId) in PLANS ? (planId as PlanId) : "free"].limits;
}

/** Opens the Stripe-hosted customer portal for invoices, cards and cancellation. */
export async function createPortalSession(input: { customerId: string }): Promise<
  { ok: true; url: string } | { ok: false; status: number; error: string }
> {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    return { ok: false, status: 503, error: "Billing is not configured on this deployment." };
  }
  if (!input.customerId) {
    return {
      ok: false,
      status: 409,
      error: "This account has no billing profile yet. Complete a checkout before managing a subscription.",
    };
  }
  const form = new URLSearchParams({
    customer: input.customerId,
    return_url: absoluteUrl("/app/billing"),
  });
  try {
    const response = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
      cache: "no-store",
    });
    const payload = (await response.json()) as { url?: string; error?: { message?: string } };
    if (!response.ok || !payload.url) {
      return {
        ok: false,
        status: 502,
        error: payload.error?.message ?? `Stripe rejected the portal request (${response.status}).`,
      };
    }
    return { ok: true, url: payload.url };
  } catch (error) {
    return { ok: false, status: 502, error: `Stripe unreachable: ${(error as Error).message}` };
  }
}
