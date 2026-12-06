"use server";

import { z } from "zod";
import { audit, requireUser } from "@/lib/auth";
import { newId, nowIso, run } from "@/lib/db";
import { sendMail } from "@/lib/mailer";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";
import { fieldErrors } from "@/lib/validation";
import type { FormState } from "@/lib/form-state";

/**
 * Sales-assisted plans. Nothing is charged here: the request is stored for the
 * admin console and, when transactional email is configured, forwarded to the
 * sales inbox. A plan only changes after the normal billing flow confirms it.
 */

const schema = z.object({
  plan: z.enum(["pro", "ai_premium", "recruiter", "enterprise"]),
  organisation: z.string().trim().max(120).default(""),
  seats: z.coerce.number().int().min(1).max(500).default(1),
  message: z.string().trim().max(1000).default(""),
});

export async function requestPlanAction(
  _prev: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app/billing");
  const limit = rateLimit(rateLimitKey("plan-request", user.id), 2, 24 * 60 * 60 * 1000);
  if (!limit.allowed) {
    return { error: "You already requested a plan change today. The team has your request." };
  }

  const parsed = schema.safeParse({
    plan: formData.get("plan"),
    organisation: formData.get("organisation") ?? "",
    seats: formData.get("seats") ?? 1,
    message: formData.get("message") ?? "",
  });
  if (!parsed.success) {
    return { error: "Check the request details.", fieldErrors: fieldErrors(parsed.error) };
  }

  const requestId = newId("req");
  await run(
    `INSERT INTO plan_requests (id, user_id, email, plan, organisation, seats, message, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
    requestId,
    user.id,
    user.email,
    parsed.data.plan,
    parsed.data.organisation,
    parsed.data.seats,
    parsed.data.message,
    nowIso(),
  );
  await audit(user.id, "billing.plan_requested", "plan_request", requestId, {
    plan: parsed.data.plan,
    seats: parsed.data.seats,
  });

  const mail = await sendMail({
    to: process.env.SALES_INBOX?.trim() || "sales@nexora.app",
    subject: `NEXORA plan request — ${parsed.data.plan} (${parsed.data.seats} seats)`,
    text: [
      `Member: ${user.name} <${user.email}> (@${user.handle})`,
      `Plan: ${parsed.data.plan}`,
      `Organisation: ${parsed.data.organisation || "not specified"}`,
      `Seats: ${parsed.data.seats}`,
      "",
      parsed.data.message || "No additional notes.",
    ].join("\n"),
  });

  return {
    ok: true,
    notice: mail.delivered
      ? "Request received and sent to the sales team. You will get a reply by email."
      : "Request recorded in the admin console. Email delivery is not configured on this deployment, so the team will not receive an automatic notification.",
  };
}
