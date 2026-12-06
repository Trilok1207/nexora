import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all } from "@/lib/db";
import { Badge, ButtonLink, EmptyState } from "@/components/ui";
import { Icon } from "@/components/icons";
import { timeAgo } from "@/lib/utils";

export const metadata = { title: "Projects" };

export default async function ProjectsPage() {
  const user = await requireUser("/app/projects");

  const projects = await all<{
    id: string;
    slug: string;
    name: string;
    summary: string;
    stage: string;
    status: string;
    visibility: string;
    updated_at: string;
    owner_name: string;
    member_count: number;
    task_count: number;
    done_count: number;
    my_role: string;
  }>(
    `SELECT p.id, p.slug, p.name, p.summary, p.stage, p.status, p.visibility, p.updated_at,
            u.name AS owner_name,
            (SELECT COUNT(*) FROM project_members pm WHERE pm.project_id = p.id AND pm.status = 'accepted') AS member_count,
            (SELECT COUNT(*) FROM project_tasks t WHERE t.project_id = p.id) AS task_count,
            (SELECT COUNT(*) FROM project_tasks t WHERE t.project_id = p.id AND t.status = 'done') AS done_count,
            pm.role AS my_role
       FROM projects p
       JOIN users u ON u.id = p.owner_id
       JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ? AND pm.status = 'accepted'
      WHERE p.visibility = 'public' OR p.owner_id = ? OR pm.user_id = ?
      ORDER BY p.updated_at DESC`,
    user.id,
    user.id,
    user.id,
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Projects</h1>
          <p className="mt-1 text-[13.5px] text-mist-400">
            Workspaces where intent becomes milestones. Team suggestions come from complementary skills.
          </p>
        </div>
        <ButtonLink href="/app/projects/new" size="sm">
          <Icon name="plus" size={14} />
          New project
        </ButtonLink>
      </header>

      {projects.length === 0 ? (
        <EmptyState
          icon="layers"
          title="No projects yet"
          description="Create a project to turn an idea into tasks, milestones and a team with complementary capability."
          action={
            <Link href="/app/projects/new" className="text-[13px] font-medium text-violet-300 hover:text-violet-200">
              Create your first project →
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {projects.map((project) => {
            const progress = project.task_count ? Math.round((project.done_count / project.task_count) * 100) : 0;
            return (
              <Link key={project.id} href={`/app/projects/${project.slug}`} className="panel panel-hover block p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-[15px] font-semibold text-white">{project.name}</h2>
                      <Badge tone={project.status === "active" ? "green" : "neutral"}>{project.status}</Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-mist-400">
                      {project.summary}
                    </p>
                  </div>
                  {project.my_role === "owner" ? <Badge tone="violet">Owner</Badge> : null}
                </div>
                <div className="mt-4 flex items-center gap-4 text-[11.5px] text-mist-500">
                  <span className="inline-flex items-center gap-1">
                    <Icon name="users" size={12} />
                    {project.member_count} members
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Icon name="chart" size={12} />
                    {progress}% tasks done
                  </span>
                  <span className="ml-auto">Updated {timeAgo(project.updated_at)}</span>
                </div>
                <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-white/[0.07]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-electric-500"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
