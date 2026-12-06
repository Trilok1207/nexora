"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, requireUser } from "@/lib/auth";
import { get, newId, nowIso, run } from "@/lib/db";
import { notify } from "@/lib/notify";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";
import type { FormState } from "@/lib/form-state";
import { fieldErrors, messageSchema } from "@/lib/validation";
import { z } from "zod";

export async function connectAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/discover");
  const targetId = String(formData.get("targetId") ?? "");
  if (!targetId || targetId === user.id) return;
  const target = await get<{ id: string; handle: string; name: string }>(
    "SELECT id, handle, name FROM users WHERE id = ?",
    targetId,
  );
  if (!target) return;

  const existing = await get<{ id: string; status: string; requester_id: string }>(
    `SELECT id, status, requester_id FROM connections
      WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)`,
    user.id,
    targetId,
    targetId,
    user.id,
  );

  if (existing) {
    if (existing.status === "accepted") return;
    if (existing.status === "pending" && existing.requester_id === targetId) {
      await run(
        "UPDATE connections SET status = 'accepted', updated_at = ? WHERE id = ?",
        nowIso(),
        existing.id,
      );
      notify({
        userId: targetId,
        kind: "connection",
        body: `${user.name} accepted your connection request.`,
        href: `/u/${user.handle}`,
      });
    }
    revalidatePath(`/u/${target.handle}`);
    revalidatePath("/app/discover");
    return;
  }

  await run(
    `INSERT INTO connections (id, requester_id, addressee_id, status, created_at, updated_at)
     VALUES (?, ?, ?, 'pending', ?, ?)`,
    newId("con"),
    user.id,
    targetId,
    nowIso(),
    nowIso(),
  );
  notify({
    userId: targetId,
    kind: "connection",
    body: `${user.name} would like to connect.`,
    href: `/u/${user.handle}`,
  });
  await audit(user.id, "connection.requested", "user", targetId);
  revalidatePath(`/u/${target.handle}`);
  revalidatePath("/app/discover");
}

export async function respondConnectionAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/notifications");
  const connectionId = String(formData.get("connectionId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const connection = await get<{ id: string; requester_id: string; addressee_id: string; status: string }>(
    "SELECT id, requester_id, addressee_id, status FROM connections WHERE id = ?",
    connectionId,
  );
  if (!connection || connection.addressee_id !== user.id || connection.status !== "pending") return;
  if (!["accepted", "declined"].includes(decision)) return;

  await run("UPDATE connections SET status = ?, updated_at = ? WHERE id = ?", decision, nowIso(), connectionId);
  notify({
    userId: connection.requester_id,
    kind: "connection",
    body:
      decision === "accepted"
        ? `${user.name} accepted your connection request.`
        : `${user.name} declined your connection request.`,
    href: `/u/${user.handle}`,
  });
  revalidatePath("/app/notifications");
  revalidatePath("/app");
}

export async function sendMessageAction(
  _prev: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app/messages");
  const limit = rateLimit(rateLimitKey("message", user.id), 60, 60 * 60 * 1000);
  if (!limit.allowed) return { error: "Too many messages in a short time. Slow down for a moment." };

  const parsed = messageSchema.safeParse({
    conversationId: formData.get("conversationId") ?? "",
    body: formData.get("body"),
  });
  if (!parsed.success) {
    return { error: "Write a message first.", fieldErrors: fieldErrors(parsed.error) };
  }
  const conversationId = parsed.data.conversationId || "";
  if (!conversationId) return { error: "Conversation not found." };

  const membership = await get<{ user_id: string }>(
    "SELECT user_id FROM conversation_members WHERE conversation_id = ? AND user_id = ?",
    conversationId,
    user.id,
  );
  if (!membership) return { error: "You are not part of this conversation." };

  await run(
    `INSERT INTO messages (id, conversation_id, sender_id, body, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    newId("msg"),
    conversationId,
    user.id,
    parsed.data.body,
    nowIso(),
  );
  await run(
    "UPDATE conversation_members SET last_read_at = ? WHERE conversation_id = ? AND user_id = ?",
    nowIso(),
    conversationId,
    user.id,
  );
  const others = await get<{ user_id: string }>(
    "SELECT user_id FROM conversation_members WHERE conversation_id = ? AND user_id <> ?",
    conversationId,
    user.id,
  );
  if (others) {
    notify({
      userId: others.user_id,
      kind: "message",
      body: `${user.name} sent you a message.`,
      href: `/app/messages/${conversationId}`,
    });
  }
  revalidatePath(`/app/messages/${conversationId}`);
  revalidatePath("/app/messages");
  return { ok: true, notice: "Message sent." };
}

const startSchema = z.object({
  handle: z.string().trim().min(1).max(40),
  body: z.string().trim().min(1, "Write a first message.").max(4000),
});

export async function startConversationAction(
  _prev: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app/messages");
  const parsed = startSchema.safeParse({
    handle: formData.get("handle"),
    body: formData.get("body"),
  });
  if (!parsed.success) return { error: "Write a first message.", fieldErrors: fieldErrors(parsed.error) };

  const recipient = await get<{ id: string; name: string; handle: string; visibility: string }>(
    "SELECT id, name, handle, visibility FROM users WHERE handle = ?",
    parsed.data.handle,
  );
  if (!recipient) return { error: "That member does not exist." };
  if (recipient.id === user.id) return { error: "You cannot message yourself." };
  if (recipient.visibility === "private") {
    return { error: "This member only accepts messages from connections." };
  }

  let conversation = await get<{ id: string }>(
    `SELECT c.id FROM conversations c
       JOIN conversation_members a ON a.conversation_id = c.id AND a.user_id = ?
       JOIN conversation_members b ON b.conversation_id = c.id AND b.user_id = ?
      WHERE c.kind = 'direct'
      LIMIT 1`,
    user.id,
    recipient.id,
  );

  let conversationId = conversation?.id;
  if (!conversationId) {
    conversationId = newId("cnv");
    await run(
      `INSERT INTO conversations (id, title, created_by, kind, created_at) VALUES (?, '', ?, 'direct', ?)`,
      conversationId,
      user.id,
      nowIso(),
    );
    await run(
      "INSERT INTO conversation_members (conversation_id, user_id) VALUES (?, ?), (?, ?)",
      conversationId,
      user.id,
      conversationId,
      recipient.id,
    );
  }

  await run(
    `INSERT INTO messages (id, conversation_id, sender_id, body, created_at) VALUES (?, ?, ?, ?, ?)`,
    newId("msg"),
    conversationId,
    user.id,
    parsed.data.body,
    nowIso(),
  );
  notify({
    userId: recipient.id,
    kind: "message",
    body: `${user.name} sent you a message.`,
    href: `/app/messages/${conversationId}`,
  });
  await audit(user.id, "message.started", "user", recipient.id);

  redirect(`/app/messages/${conversationId}`);
}

export async function markNotificationsReadAction(): Promise<void> {
  const user = await requireUser("/app/notifications");
  await run("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL", nowIso(), user.id);
  revalidatePath("/app/notifications");
  revalidatePath("/app");
}

export async function markConversationReadAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/messages");
  const conversationId = String(formData.get("conversationId") ?? "");
  if (!conversationId) return;
  await run(
    "UPDATE conversation_members SET last_read_at = ? WHERE conversation_id = ? AND user_id = ?",
    nowIso(),
    conversationId,
    user.id,
  );
  revalidatePath(`/app/messages/${conversationId}`);
}

export async function requestVerificationEmailAction(): Promise<void> {
  const user = await requireUser("/app/settings");
  if (user.email_verified_at) redirect("/app/settings?verified=already");
  const { randomBytes } = await import("node:crypto");
  const { sha256 } = await import("@/lib/auth");
  const { sendMail, absoluteUrl } = await import("@/lib/mailer");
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
    text: `Confirm your email address: ${absoluteUrl(`/verify-email?token=${token}`)}`,
  });
  if (!mail.delivered) {
    console.info(`[nexora] Verification link for ${user.email}: ${absoluteUrl(`/verify-email?token=${token}`)}`);
  }
  redirect(`/app/settings?verification=${mail.delivered ? "sent" : "logged"}`);
}

