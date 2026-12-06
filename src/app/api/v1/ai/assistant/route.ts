import { all, get, newId, nowIso, run } from "@/lib/db";
import { apiUser, json, sameOrigin } from "@/lib/http";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";
import { assistantSchema, fieldErrors } from "@/lib/validation";
import { AGENTS } from "@/lib/ai/agents";
import { gatewayStatus } from "@/lib/ai/gateway";
import { aiUsage, runAgent } from "@/lib/ai/runtime";
import { planFor } from "@/lib/plans";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await apiUser();
  if (!user) return json({ error: "Authentication required." }, 401);
  return json({
    agents: AGENTS.map((agent) => ({
      slug: agent.slug,
      name: agent.name,
      description: agent.description,
      requiresApproval: agent.requiresApproval,
    })),
    gateway: gatewayStatus(),
    usage: await aiUsage(user.id),
    plan: planFor(user.plan).name,
  });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Cross-origin request rejected." }, 403);
  const user = await apiUser();
  if (!user) return json({ error: "Authentication required." }, 401);

  const limit = rateLimit(rateLimitKey("ai-api", user.id), 20, 60 * 1000);
  if (!limit.allowed) {
    return json(
      { error: `Too many agent requests. Retry in ${limit.retryAfterSeconds}s.` },
      429,
      { "retry-after": String(limit.retryAfterSeconds) },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Expected a JSON body." }, 400);
  }

  const parsed = assistantSchema.safeParse({
    agent: (body as { agent?: unknown })?.agent,
    message: (body as { message?: unknown })?.message,
  });
  if (!parsed.success) {
    return json({ error: "Invalid request.", fieldErrors: fieldErrors(parsed.error) }, 422);
  }

  const result = await runAgent({
    user,
    agentSlug: parsed.data.agent,
    message: parsed.data.message,
  });

  if (!result.ok) {
    return json(
      { error: result.error, setupRequired: result.setupRequired ?? false },
      result.status,
    );
  }

  const conversation = (
    await all<{ role: "user" | "assistant"; content: string }>(
      `SELECT role, content FROM assistant_messages WHERE user_id = ? AND agent_slug = ?
        ORDER BY created_at DESC LIMIT 18`,
      user.id,
      parsed.data.agent,
    )
  ).reverse();

  await run(
    `INSERT INTO assistant_messages (id, user_id, agent_slug, role, content, created_at)
     VALUES (?, ?, ?, 'user', ?, ?)`,
    newId("am"),
    user.id,
    parsed.data.agent,
    parsed.data.message,
    nowIso(),
  );
  await run(
    `INSERT INTO assistant_messages (id, user_id, agent_slug, role, content, created_at)
     VALUES (?, ?, ?, 'assistant', ?, ?)`,
    newId("am"),
    user.id,
    parsed.data.agent,
    result.reply,
    nowIso(),
  );

  // Controlled memory: keep the latest 40 turns per member and agent.
  const stale = await get<{ id: string }>(
    `SELECT id FROM assistant_messages WHERE user_id = ? AND agent_slug = ?
      ORDER BY created_at DESC LIMIT 1 OFFSET 40`,
    user.id,
    parsed.data.agent,
  );
  if (stale) {
    await run(
      `DELETE FROM assistant_messages WHERE user_id = ? AND agent_slug = ? AND created_at <=
         (SELECT created_at FROM assistant_messages WHERE id = ?)`,
      user.id,
      parsed.data.agent,
      stale.id,
    );
  }

  return json({
    reply: result.reply,
    model: result.model,
    provider: result.provider,
    remaining: result.remaining,
    runId: result.runId,
    historyLength: conversation.length + 2,
  });
}
