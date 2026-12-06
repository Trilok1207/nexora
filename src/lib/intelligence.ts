import { all, get, scalar } from "@/lib/db";
import { parseList } from "@/lib/utils";

/**
 * Human Capability Graph — deterministic, explainable matching.
 *
 * Every score is derived from persisted, user-provided evidence: skills,
 * projects, interests and organisation context. There is no universal
 * "human worth" score and protected attributes are never used. Each match
 * carries the reasons behind it so the member can audit the recommendation.
 */

export type SkillRef = { slug: string; name: string; level: number };

export type PersonMatch = {
  id: string;
  name: string;
  handle: string;
  headline: string;
  location: string;
  avatar_hue: number;
  skills: SkillRef[];
  score: number;
  reasons: string[];
  complementary: string[];
};

export type OpportunityMatch = {
  id: string;
  title: string;
  type: string;
  organization: string | null;
  location: string;
  remote: number;
  skills_required: string;
  created_at: string;
  score: number;
  reasons: string[];
  missing: string[];
};

export type ProjectMatch = {
  id: string;
  slug: string;
  name: string;
  summary: string;
  stage: string;
  owner_name: string;
  score: number;
  reasons: string[];
  open_roles: string[];
};

async function skillsFor(userId: string): Promise<SkillRef[]> {
  return await all<SkillRef>(
    `SELECT s.slug, s.name, us.level
       FROM user_skills us JOIN skills s ON s.id = us.skill_id
      WHERE us.user_id = ?
      ORDER BY us.level DESC, s.name ASC`,
    userId,
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const value of a) if (b.has(value)) intersection += 1;
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * People discovery. Ranking blends:
 *  - shared skills (45%)
 *  - complementary skills the viewer lacks (25%)
 *  - shared community / project context (20%)
 *  - profile completeness signal (10%)
 */
export async function recommendPeople(userId: string, limit = 6): Promise<PersonMatch[]> {
  const mine = await skillsFor(userId);
  const mySlugs = new Set(mine.map((s) => s.slug));
  const me = await get<{ location: string }>("SELECT location FROM users WHERE id = ?", userId);

  const candidates = await all<{
    id: string;
    name: string;
    handle: string;
    headline: string;
    location: string;
    avatar_hue: number;
    community_overlap: number;
  }>(
    `SELECT u.id, u.name, u.handle, u.headline, u.location, u.avatar_hue,
            (SELECT COUNT(*) FROM community_members cm1
               JOIN community_members cm2 ON cm2.community_id = cm1.community_id
              WHERE cm1.user_id = u.id AND cm2.user_id = ?) AS community_overlap
       FROM users u
      WHERE u.id <> ?
        AND u.visibility <> 'private'
        AND u.id NOT IN (
          SELECT CASE WHEN requester_id = ? THEN addressee_id ELSE requester_id END
            FROM connections WHERE status IN ('accepted', 'pending') AND (requester_id = ? OR addressee_id = ?)
        )
      LIMIT 200`,
    userId,
    userId,
    userId,
    userId,
    userId,
  );

  const scored = await Promise.all(
    candidates.map(async (candidate) => {
      const theirSkills = await skillsFor(candidate.id);
      const theirSlugs = new Set(theirSkills.map((s) => s.slug));
      const shared = theirSkills.filter((s) => mySlugs.has(s.slug));
      const complementary = theirSkills.filter((s) => !mySlugs.has(s.slug)).slice(0, 3);

      const skillScore = jaccard(mySlugs, theirSlugs);
      const complementScore =
        theirSkills.length === 0 ? 0 : Math.min(1, complementary.length / 3) * 0.6;
      const contextScore = Math.min(1, candidate.community_overlap / 2);
      const completeness = Math.min(1, theirSkills.length / 6) * 0.5;

      const score =
        skillScore * 0.45 + complementScore * 0.25 + contextScore * 0.2 + completeness * 0.1;

      const reasons: string[] = [];
      if (shared.length > 0) {
        reasons.push(`Shared skills: ${shared.slice(0, 3).map((s) => s.name).join(", ")}`);
      }
      if (complementary.length > 0) {
        reasons.push(
          `Adds capability you do not list: ${complementary.map((s) => s.name).join(", ")}`,
        );
      }
      if (candidate.community_overlap > 0) {
        reasons.push(
          `${candidate.community_overlap} shared communit${candidate.community_overlap === 1 ? "y" : "ies"}`,
        );
      }
      if (me?.location && candidate.location && me.location === candidate.location) {
        reasons.push(`Based in ${candidate.location}`);
      }
      if (reasons.length === 0) reasons.push("New profile in your discovery pool");

      return {
        id: candidate.id,
        name: candidate.name,
        handle: candidate.handle,
        headline: candidate.headline,
        location: candidate.location,
        avatar_hue: candidate.avatar_hue,
        skills: theirSkills.slice(0, 6),
        score: Math.round(score * 100),
        reasons,
        complementary: complementary.map((s) => s.name),
      };
    }),
  );

  return scored
    .filter((candidate) => candidate.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** Opportunity matching against required skills, location and recency. */
export async function recommendOpportunities(userId: string, limit = 6): Promise<OpportunityMatch[]> {
  const mySlugs = new Set((await skillsFor(userId)).map((s) => s.slug));
  const me = await get<{ location: string; open_to: string }>(
    "SELECT location, open_to FROM users WHERE id = ?",
    userId,
  );

  const rows = await all<{
    id: string;
    title: string;
    type: string;
    organization: string | null;
    location: string;
    remote: number;
    skills_required: string;
    created_at: string;
    org_name: string | null;
  }>(
    `SELECT o.id, o.title, o.type, o.organization_id AS organization, o.location, o.remote,
            o.skills_required, o.created_at, org.name AS org_name
       FROM opportunities o
       LEFT JOIN organizations org ON org.id = o.organization_id
      WHERE o.status = 'open'
      ORDER BY o.created_at DESC
      LIMIT 200`,
  );

  return rows
    .map((row) => {
      const required = parseList(row.skills_required);
      const matched: string[] = [];
      const missing: string[] = [];
      for (const skill of required) {
        if (mySlugs.has(skill.toLowerCase())) matched.push(skill);
        else missing.push(skill);
      }
      const coverage = required.length === 0 ? 0.4 : matched.length / required.length;
      const locationFit =
        row.remote === 1 || (me?.location && row.location.toLowerCase() === me.location.toLowerCase())
          ? 1
          : 0.3;
      const recencyDays = (Date.now() - new Date(row.created_at).getTime()) / 86_400_000;
      const freshness = Math.max(0, 1 - recencyDays / 45);
      const score = coverage * 0.6 + locationFit * 0.25 + freshness * 0.15;

      const reasons: string[] = [];
      if (matched.length > 0) reasons.push(`Matches ${matched.slice(0, 3).join(", ")}`);
      if (row.remote === 1) reasons.push("Remote-friendly");
      else if (locationFit === 1) reasons.push(`Located in ${row.location}`);
      if (freshness > 0.6) reasons.push("Posted recently");
      if (reasons.length === 0) reasons.push("Open opportunity in your field");

      return {
        id: row.id,
        title: row.title,
        type: row.type,
        organization: row.org_name,
        location: row.location,
        remote: row.remote,
        skills_required: row.skills_required,
        created_at: row.created_at,
        score: Math.round(Math.min(1, score) * 100),
        reasons,
        missing: missing.slice(0, 3),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/**
 * Complementary team formation: find candidates whose verified skills fill the
 * gaps in a project's current member skill set.
 */
export async function suggestTeammates(projectId: string, limit = 5): Promise<PersonMatch[]> {
  const members = await all<{ user_id: string }>(
    "SELECT user_id FROM project_members WHERE project_id = ?",
    projectId,
  );
  const memberIds = members.map((m) => m.user_id);
  if (memberIds.length === 0) return [];

  const covered = new Set<string>();
  for (const memberId of memberIds) {
    for (const skill of await skillsFor(memberId)) covered.add(skill.slug);
  }

  const candidates = await all<{
    id: string;
    name: string;
    handle: string;
    headline: string;
    location: string;
    avatar_hue: number;
  }>(
    `SELECT id, name, handle, headline, location, avatar_hue
       FROM users
      WHERE visibility <> 'private'
        AND id NOT IN (${memberIds.map(() => "?").join(",")})
      LIMIT 200`,
    ...memberIds,
  );

  const suggested = await Promise.all(
    candidates.map(async (candidate) => {
      const theirSkills = await skillsFor(candidate.id);
      const newSkills = theirSkills.filter((s) => !covered.has(s.slug));
      if (newSkills.length === 0) return null;
      const score = Math.min(100, Math.round(55 + newSkills.length * 8));
      return {
        id: candidate.id,
        name: candidate.name,
        handle: candidate.handle,
        headline: candidate.headline,
        location: candidate.location,
        avatar_hue: candidate.avatar_hue,
        skills: theirSkills,
        score,
        reasons: [`Fills ${newSkills.length} uncovered area${newSkills.length === 1 ? "" : "s"}`],
        complementary: newSkills.slice(0, 4).map((s) => s.name),
      } satisfies PersonMatch;
    }),
  );

  return suggested
    .filter((value): value is PersonMatch => value !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** Skill coverage per project, used for the project "capability gaps" card. */
export async function projectCapabilityMap(
  projectId: string,
): Promise<{ covered: string[]; members: number }> {
  const rows = await all<{ slug: string }>(
    `SELECT DISTINCT s.slug
       FROM project_members pm
       JOIN user_skills us ON us.user_id = pm.user_id
       JOIN skills s ON s.id = us.skill_id
      WHERE pm.project_id = ?`,
    projectId,
  );
  const members = await scalar<number>(
    "SELECT COUNT(*) FROM project_members WHERE project_id = ?",
    projectId,
  );
  return { covered: rows.map((r) => r.slug), members: Number(members ?? 0) };
}

export type GraphStats = {
  people: number;
  skills: number;
  projects: number;
  opportunities: number;
  communities: number;
  knowledge: number;
  organizations: number;
  links: number;
};

export async function graphStats(): Promise<GraphStats> {
  const count = async (table: string, where = ""): Promise<number> =>
    Number((await scalar<number>(`SELECT COUNT(*) FROM ${table} ${where}`)) ?? 0);
  const links = (await all<{ skill_id: string }>("SELECT skill_id FROM user_skills")).length;
  return {
    people: await count("users"),
    skills: await count("skills"),
    projects: await count("projects"),
    opportunities: await count("opportunities", "WHERE status = 'open'"),
    communities: await count("communities"),
    knowledge: await count("posts", "WHERE kind IN ('insight','question')"),
    organizations: await count("organizations"),
    links,
  };
}
