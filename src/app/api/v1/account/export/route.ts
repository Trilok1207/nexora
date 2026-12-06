import { all, get } from "@/lib/db";
import { apiUser, json } from "@/lib/http";

export const dynamic = "force-dynamic";

/** GDPR/DPDP data export: everything the platform stores about the member. */
export async function GET() {
  const user = await apiUser();
  if (!user) return json({ error: "Authentication required." }, 401);

  const skills = await all(
    `SELECT s.name, s.category, us.level, us.evidence_url, us.evidence_note, us.verified_at
       FROM user_skills us JOIN skills s ON s.id = us.skill_id WHERE us.user_id = ?`,
    user.id,
  );
  const exportPayload = {
    generatedAt: new Date().toISOString(),
    account: {
      id: user.id,
      email: user.email,
      name: user.name,
      handle: user.handle,
      role: user.role,
      plan: user.plan,
      headline: user.headline,
      bio: user.bio,
      location: user.location,
      website: user.website,
      visibility: user.visibility,
      openTo: user.open_to,
      emailVerifiedAt: user.email_verified_at,
      createdAt: user.created_at,
    },
    skills,
    experiences: await all("SELECT * FROM experiences WHERE user_id = ?", user.id),
    educations: await all("SELECT * FROM educations WHERE user_id = ?", user.id),
    posts: await all("SELECT id, kind, title, body, link_url, created_at FROM posts WHERE author_id = ?", user.id),
    comments: await all("SELECT id, post_id, body, created_at FROM comments WHERE author_id = ?", user.id),
    projects: await all("SELECT * FROM projects WHERE owner_id = ?", user.id),
    projectMemberships: await all("SELECT * FROM project_members WHERE user_id = ?", user.id),
    connections: await all(
      "SELECT requester_id, addressee_id, status, created_at FROM connections WHERE requester_id = ? OR addressee_id = ?",
      user.id,
      user.id,
    ),
    applications: await all("SELECT * FROM applications WHERE user_id = ?", user.id),
    messages: await all("SELECT conversation_id, body, created_at FROM messages WHERE sender_id = ?", user.id),
    notifications: await all("SELECT kind, body, created_at FROM notifications WHERE user_id = ?", user.id),
    consents: await all("SELECT kind, granted, updated_at FROM consents WHERE user_id = ?", user.id),
    subscriptions: await all("SELECT plan, status, provider, created_at FROM subscriptions WHERE user_id = ?", user.id),
    payments: await all("SELECT provider, amount_cents, currency, status, created_at FROM payments WHERE user_id = ?", user.id),
    agentRuns: await all(
      "SELECT agent_slug, model, status, prompt_tokens, completion_tokens, cost_micros, created_at FROM agent_runs WHERE user_id = ?",
      user.id,
    ),
    assistantConversations: await all(
      "SELECT agent_slug, role, content, created_at FROM assistant_messages WHERE user_id = ?",
      user.id,
    ),
    sessions: await all("SELECT user_agent, created_at, expires_at FROM sessions WHERE user_id = ?", user.id),
  };

  const auditCount = Number(
    (await get<{ n: number }>("SELECT COUNT(*) AS n FROM audit_logs WHERE actor_id = ?", user.id))?.n ?? 0,
  );

  return new Response(JSON.stringify({ ...exportPayload, auditEventsRecorded: auditCount }, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="nexora-export-${user.handle}.json"`,
      "cache-control": "no-store",
    },
  });
}
