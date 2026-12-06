import { applyStripeEvent, verifyStripeSignature } from "@/lib/billing";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

/**
 * Stripe webhook. The signature is verified against the raw body before any
 * state changes. Without a webhook secret every event is rejected.
 */
export async function POST(request: Request) {
  const secret = request.headers.get("stripe-signature");
  const raw = await request.text();

  if (!verifyStripeSignature(raw, secret)) {
    return json({ error: "Invalid or missing webhook signature." }, 400);
  }

  let event: { id?: string; type?: string; data?: { object?: Record<string, unknown> } };
  try {
    event = JSON.parse(raw);
  } catch {
    return json({ error: "Invalid JSON payload." }, 400);
  }
  if (!event.id || !event.type || !event.data?.object) {
    return json({ error: "Unsupported event shape." }, 400);
  }

  try {
    const result = await applyStripeEvent({
      id: event.id,
      type: event.type,
      data: { object: event.data.object as never },
    });
    return json({ received: true, handled: result.handled, note: result.note });
  } catch (error) {
    console.error("[nexora:billing] webhook failed", (error as Error).message);
    return json({ error: "Webhook processing failed." }, 500);
  }
}
