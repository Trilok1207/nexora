import { all } from "@/lib/db";
import { apiUser, json } from "@/lib/http";
import { recommendPeople } from "@/lib/intelligence";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await apiUser();
  if (!user) return json({ error: "Authentication required." }, 401);

  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim();

  if (!query) {
    const matches = await recommendPeople(user.id, 10);
    return json({
      mode: "recommendations",
      results: matches.map((match) => ({
        id: match.id,
        name: match.name,
        handle: match.handle,
        headline: match.headline,
        location: match.location,
        score: match.score,
        reasons: match.reasons,
        skills: match.skills.map((skill) => skill.name),
      })),
    });
  }

  const like = `%${query.toLowerCase()}%`;
  const rows = await all<{
    id: string;
    name: string;
    handle: string;
    headline: string;
    location: string;
    skills: string | null;
  }>(
    `SELECT u.id, u.name, u.handle, u.headline, u.location,
            (SELECT string_agg(s.name, ', ') FROM user_skills us
               JOIN skills s ON s.id = us.skill_id WHERE us.user_id = u.id) AS skills
       FROM users u
      WHERE u.visibility = 'public' AND u.id <> ?
        AND (u.name LIKE ? OR u.handle LIKE ? OR u.headline LIKE ? OR u.bio LIKE ?
             OR EXISTS (SELECT 1 FROM user_skills us JOIN skills s ON s.id = us.skill_id
                         WHERE us.user_id = u.id AND (s.name LIKE ? OR s.slug LIKE ?)))
      ORDER BY u.name LIMIT 30`,
    user.id,
    like,
    like,
    like,
    like,
    like,
    like,
  );

  return json({
    mode: "search",
    query,
    results: rows.map((row) => ({
      id: row.id,
      name: row.name,
      handle: row.handle,
      headline: row.headline,
      location: row.location,
      skills: row.skills ? row.skills.split(", ") : [],
    })),
  });
}
