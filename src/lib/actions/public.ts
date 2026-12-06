"use server";

import { z } from "zod";
import { audit } from "@/lib/auth";
import { sendMail } from "@/lib/mailer";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";
import { fieldErrors, type FieldErrors } from "@/lib/validation";
import { headers } from "next/headers";

export type ContactState = { error?: string; fieldErrors?: FieldErrors; notice?: string };

const contactSchema = z.object({
  name: z.string().trim().min(2, "Tell us your name.").max(80),
  email: z.string().trim().email("Enter a valid email address.").max(200),
  message: z.string().trim().min(10, "Add a little more detail.").max(4000),
});

export async function contactAction(
  _prev: ContactState | null,
  formData: FormData,
): Promise<ContactState> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const limit = rateLimit(rateLimitKey("contact", ip), 3, 15 * 60 * 1000);
  if (!limit.allowed) {
    return { error: "Too many messages from this connection. Try again later." };
  }

  const parsed = contactSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    message: formData.get("message"),
  });
  if (!parsed.success) {
    return { error: "Check the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  }

  await audit(null, "contact.message", "contact", "", {
    name: parsed.data.name,
    email: parsed.data.email,
    message: parsed.data.message.slice(0, 2000),
  });

  const mail = await sendMail({
    to: process.env.CONTACT_INBOX || "hello@nexora.app",
    subject: `NEXORA contact — ${parsed.data.name}`,
    text: `${parsed.data.name} <${parsed.data.email}>\n\n${parsed.data.message}`,
  });

  return {
    notice: mail.delivered
      ? "Thanks — your message is on its way. We usually reply within two business days."
      : "Your message was recorded for the team. Email delivery is not configured on this deployment, so no automatic confirmation was sent.",
  };
}
