import { newId, nowIso, run } from "@/lib/db";

/** Create an in-app notification. Never sends email or messages by itself. */
export async function notify(input: {
  userId: string;
  kind: string;
  body: string;
  href?: string;
}): Promise<void> {
  await run(
    `INSERT INTO notifications (id, user_id, kind, body, href, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    newId("ntf"),
    input.userId,
    input.kind,
    input.body.slice(0, 300),
    input.href ?? "",
    nowIso(),
  );
}
