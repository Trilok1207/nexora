import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all, get } from "@/lib/db";
import { recommendOpportunities } from "@/lib/intelligence";
import { canPublish } from "@/lib/permissions";
import { Badge, ButtonLink, EmptyState, Pagination, SectionHeading } from "@/components/ui";
import { Icon } from "@/components/icons";
import { parseList, timeAgo } from "@/lib/utils";

export const metadata = { title: "Opportunities" };

const TYPES = [
  ["", "All"],
  ["job", "Jobs"],
  ["internship", "Internships"],
  ["freelance", "Freelance"],
  ["research", "Research"],
  ["mentorship", "Mentorship"],
  ["startup", "Startups"],
  ["hackathon", "Hackathons"],
] as const;

export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; remote?: string; page?: string }>;
}) {
  const user = await requireUser("/app/opportunities");
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const type = (params.type ?? "").trim();
  const remoteOnly = params.remote === "1";
  const page = Number(params.page ?? "1") || 1;
  const pageSize = 8;

  const filters: string[] = ["o.status = 'open'"];
  const sqlParams: (string | number)[] = [];
  if (q) {
    filters.push("(o.title LIKE ? OR o.description LIKE ? OR o.location LIKE ?)");
    const like = `%${q.toLowerCase()}%`;
    sqlParams.push(like, like, like);
  }
  if (type) {
    filters.push("o.type = ?");
    sqlParams.push(type);
  }
  if (remoteOnly) filters.push("o.remote = 1");

  const where = `WHERE ${filters.join(" AND ")}`;
  const total = Number(
    (await get<{ n: number }>(`SELECT COUNT(*) AS n FROM opportunities o ${where}`, ...sqlParams))?.n ?? 0,
  );

  const rows = await all<{
    id: string;
    title: string;
    type: string;
    location: string;
    remote: number;
    compensation: string;
    created_at: string;
    org_name: string | null;
    org_slug: string | null;
  }>(
    `SELECT o.id, o.title, o.type, o.location, o.remote, o.compensation, o.created_at,
            org.name AS org_name, org.slug AS org_slug
       FROM opportunities o LEFT JOIN organizations org ON org.id = o.organization_id
       ${where}
      ORDER BY o.created_at DESC LIMIT ? OFFSET ?`,
    ...sqlParams,
    pageSize,
    (page - 1) * pageSize,
  );

  const matches = await recommendOpportunities(user.id, 100);
  const matchMap = new Map(matches.map((match) => [match.id, match]));
  const publisher = canPublish(user);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Opportunities</h1>
          <p className="mt-1 text-[13.5px] text-mist-400">
            {total} open {total === 1 ? "opportunity" : "opportunities"} · match scores compare requirements
            with your evidenced skills.
          </p>
        </div>
        {publisher ? (
          <ButtonLink href="/app/opportunities/new" size="sm">
            <Icon name="plus" size={14} />
            Publish
          </ButtonLink>
        ) : (
          <Link
            href="/app/organisations"
            className="text-[12px] font-medium text-violet-300 hover:text-violet-200"
          >
            Want to publish? Join an organisation →
          </Link>
        )}
      </header>

      <form action="/app/opportunities" className="panel flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-[220px] flex-1">
          <label htmlFor="opp-q" className="label">
            Search
          </label>
          <input id="opp-q" name="q" defaultValue={q} placeholder="Role, skill or location" className="input" />
        </div>
        <div>
          <label htmlFor="opp-type" className="label">
            Type
          </label>
          <select id="opp-type" name="type" defaultValue={type} className="input w-[150px]">
            {TYPES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <label className="flex h-10 items-center gap-2 text-[13px] text-mist-300">
          <input type="checkbox" name="remote" value="1" defaultChecked={remoteOnly} className="h-4 w-4" />
          Remote only
        </label>
        <button
          type="submit"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-4 text-sm font-medium text-white hover:bg-white/[0.1]"
        >
          <Icon name="filter" size={14} />
          Filter
        </button>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon="briefcase"
          title="No opportunities match those filters"
          description="Clear the filters or check back soon. Recruiters publish structured roles with required skills."
        />
      ) : (
        <div className="space-y-3">
          {rows.map((row) => {
            const match = matchMap.get(row.id);
            return (
              <Link
                key={row.id}
                href={`/app/opportunities/${row.id}`}
                className="panel panel-hover block p-4 md:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[15px] font-semibold text-white">{row.title}</h2>
                      <Badge tone="blue">{row.type}</Badge>
                      {row.remote ? <Badge tone="green">Remote</Badge> : null}
                    </div>
                    <p className="mt-1 text-[12.5px] text-mist-400">
                      {row.org_name ?? "Independent"} · {row.location || "Location flexible"}
                      {row.compensation ? ` · ${row.compensation}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    {match ? (
                      <>
                        <p className="text-lg font-semibold tabular-nums text-violet-300">{match.score}%</p>
                        <p className="text-[10px] uppercase tracking-[0.12em] text-mist-500">skill fit</p>
                      </>
                    ) : (
                      <p className="text-[11px] text-mist-500">Add skills to see fit</p>
                    )}
                  </div>
                </div>
                <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-mist-400">
                  {row.created_at ? timeAgo(row.created_at) : ""} · posted
                </p>
                {match ? (
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {match.reasons.slice(0, 2).map((reason) => (
                      <li key={reason} className="chip">
                        {reason}
                      </li>
                    ))}
                    {match.missing.slice(0, 2).map((gap) => (
                      <li
                        key={gap}
                        className="inline-flex items-center gap-1 rounded-full border border-amber-500/20 bg-amber-500/[0.06] px-2.5 py-1 text-[11px] text-amber-200/90"
                      >
                        Gap: {gap}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </Link>
            );
          })}
        </div>
      )}

      <Pagination
        page={page}
        pageCount={Math.max(1, Math.ceil(total / pageSize))}
        basePath="/app/opportunities"
        query={{ q: q || undefined, type: type || undefined, remote: remoteOnly ? "1" : undefined }}
      />

      <section>
        <SectionHeading title="How matching works" subtitle="No black box, no universal score." />
        <div className="panel p-5 text-[13px] leading-relaxed text-mist-400">
          A role&apos;s required skills are compared with the skills recorded on your profile: 60% skill
          coverage, 25% location or remote fit, 15% freshness. The score is a fit signal for one role — never
          a judgement about a person, and protected attributes are not inputs.
        </div>
      </section>
    </div>
  );
}
