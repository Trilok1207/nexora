import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all } from "@/lib/db";
import { recommendOpportunities, recommendPeople } from "@/lib/intelligence";
import { PeopleCard, type PersonCardData } from "@/components/people-card";
import { Badge, Card, EmptyState, SectionHeading } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata = { title: "Discover" };

type SearchPerson = PersonCardData;

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; skill?: string }>;
}) {
  const user = await requireUser("/app/discover");
  const { q, skill } = await searchParams;
  const query = (q ?? "").trim();
  const skillFilter = (skill ?? "").trim();

  let results: SearchPerson[] = [];
  if (query || skillFilter) {
    const like = `%${query.toLowerCase()}%`;
    const skillLike = `%${(skillFilter || query).toLowerCase()}%`;
    const rows = await all<SearchPerson & { skills_json: string | null }>(
      `SELECT u.id, u.name, u.handle, u.headline, u.location, u.avatar_hue,
              (SELECT status FROM connections c
                WHERE (c.requester_id = u.id AND c.addressee_id = ?)
                   OR (c.addressee_id = u.id AND c.requester_id = ?) LIMIT 1) AS connection_status,
              EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ? AND f.following_id = u.id) AS is_following,
              (SELECT string_agg(s.slug, ',') FROM user_skills us JOIN skills s ON s.id = us.skill_id
                WHERE us.user_id = u.id) AS skills_json
         FROM users u
        WHERE u.id <> ? AND u.visibility = 'public'
          AND (
            u.name LIKE ? OR u.handle LIKE ? OR u.headline LIKE ? OR u.bio LIKE ?
            OR EXISTS (
              SELECT 1 FROM user_skills us JOIN skills s ON s.id = us.skill_id
               WHERE us.user_id = u.id AND (s.name LIKE ? OR s.slug LIKE ?)
            )
          )
        ORDER BY u.name
        LIMIT 24`,
      user.id,
      user.id,
      user.id,
      user.id,
      like,
      like,
      like,
      like,
      skillLike,
      skillLike,
    );
    results = rows.map((row) => ({
      ...row,
      skills: row.skills_json ? row.skills_json.split(",") : [],
    }));
  }

  const recommended = await recommendPeople(user.id, 6);
  const opportunities = await recommendOpportunities(user.id, 3);

  const communities = await all<{
    id: string;
    slug: string;
    name: string;
    tagline: string;
    member_count: number;
    joined: number;
  }>(
    `SELECT c.id, c.slug, c.name, c.tagline,
            (SELECT COUNT(*) FROM community_members cm WHERE cm.community_id = c.id) AS member_count,
            EXISTS (SELECT 1 FROM community_members cm WHERE cm.community_id = c.id AND cm.user_id = ?) AS joined
       FROM communities c
      WHERE c.visibility = 'public'
      ORDER BY member_count DESC LIMIT 4`,
    user.id,
  );

  const skills = await all<{ slug: string; name: string; n: number }>(
    `SELECT s.slug, s.name, COUNT(us.user_id) AS n
       FROM skills s JOIN user_skills us ON us.skill_id = s.id
      GROUP BY s.id ORDER BY n DESC LIMIT 12`,
  );

  return (
    <div className="space-y-7">
      <header>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Discover</h1>
        <p className="mt-1 text-[13.5px] text-mist-400">
          Search the capability graph. Matches are computed from skills, projects and communities — never
          from protected attributes.
        </p>
      </header>

      <form action="/app/discover" className="panel flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-[200px] flex-1">
          <label htmlFor="discover-q" className="label">
            Name, headline or skill
          </label>
          <input
            id="discover-q"
            name="q"
            defaultValue={query}
            placeholder="e.g. retrieval, design systems, Priya"
            className="input"
          />
        </div>
        <div className="min-w-[160px]">
          <label htmlFor="discover-skill" className="label">
            Skill slug
          </label>
          <input
            id="discover-skill"
            name="skill"
            defaultValue={skillFilter}
            placeholder="python"
            className="input"
          />
        </div>
        <button
          type="submit"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-electric-500 px-4 text-sm font-medium text-white"
        >
          <Icon name="search" size={15} />
          Search
        </button>
        {query || skillFilter ? (
          <Link href="/app/discover" className="text-[12px] text-mist-400 hover:text-white">
            Clear
          </Link>
        ) : null}
      </form>

      {query || skillFilter ? (
        <section>
          <SectionHeading
            title={`${results.length} result${results.length === 1 ? "" : "s"}`}
            subtitle={skillFilter ? `Filtered by skill: ${skillFilter}` : `Matching “${query}”`}
          />
          {results.length === 0 ? (
            <EmptyState
              icon="compass"
              title="No members matched"
              description="Try a broader term, a skill slug, or clear the filters to browse recommendations."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {results.map((person) => (
                <PeopleCard key={person.id} person={person} isSelf={person.id === user.id} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          <section>
            <SectionHeading
              title="Matched to your graph"
              subtitle="Shared skills first, complementary capability second, shared context third."
            />
            {recommended.length === 0 ? (
              <EmptyState
                icon="compass"
                title="Your graph needs a little more signal"
                description="Add at least two skills with evidence and join a community to unlock meaningful matches."
                action={
                  <Link href="/app/settings" className="text-[13px] font-medium text-violet-300 hover:text-violet-200">
                    Complete your profile →
                  </Link>
                }
              />
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {recommended.map((person) => (
                  <PeopleCard
                    key={person.id}
                    isSelf={false}
                    person={{
                      id: person.id,
                      name: person.name,
                      handle: person.handle,
                      headline: person.headline,
                      location: person.location,
                      avatar_hue: person.avatar_hue,
                      skills: person.skills.map((entry) => entry.slug),
                      score: person.score,
                      reasons: person.reasons,
                    }}
                  />
                ))}
              </div>
            )}
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <section>
              <SectionHeading title="Opportunity signal" subtitle="Roles where your evidenced skills cover the requirements." />
              <div className="space-y-3">
                {opportunities.length === 0 ? (
                  <Card className="text-sm text-mist-400">No open opportunities yet.</Card>
                ) : (
                  opportunities.map((opportunity) => (
                    <Link
                      key={opportunity.id}
                      href={`/app/opportunities/${opportunity.id}`}
                      className="panel panel-hover block p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[13.5px] font-medium text-white">{opportunity.title}</p>
                        <Badge tone="violet">{opportunity.score}% fit</Badge>
                      </div>
                      <p className="mt-0.5 text-[12px] text-mist-400">
                        {opportunity.organization ?? "Independent"} · {opportunity.location}
                      </p>
                      <p className="mt-2 text-[11.5px] text-mist-500">{opportunity.reasons.join(" · ")}</p>
                      {opportunity.missing.length > 0 ? (
                        <p className="mt-1.5 text-[11.5px] text-amber-300/80">
                          Gap: {opportunity.missing.join(", ")}
                        </p>
                      ) : null}
                    </Link>
                  ))
                )}
              </div>
            </section>

            <section>
              <SectionHeading title="Communities to join" subtitle="Context is where complementary people meet." />
              <div className="space-y-3">
                {communities.map((community) => (
                  <Link
                    key={community.id}
                    href={`/app/communities/${community.slug}`}
                    className="panel panel-hover flex items-start gap-3 p-4"
                  >
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-500/20">
                      <Icon name="users" size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-medium text-white">{community.name}</p>
                      <p className="mt-0.5 text-[12px] text-mist-400">{community.tagline}</p>
                      <p className="mt-1 text-[11px] text-mist-500">{community.member_count} members</p>
                    </div>
                    {community.joined ? <Badge tone="green">Joined</Badge> : null}
                  </Link>
                ))}
              </div>
            </section>
          </div>

          <section>
            <SectionHeading title="Skills in the network" subtitle="Select a skill to find members who can prove it." />
            <ul className="flex flex-wrap gap-2">
              {skills.map((entry) => (
                <li key={entry.slug}>
                  <Link
                    href={`/app/discover?q=${encodeURIComponent(entry.slug)}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[12px] text-mist-300 transition hover:border-violet-500/30 hover:text-white"
                  >
                    {entry.name}
                    <span className="tabular-nums text-[10px] text-mist-500">{entry.n}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
