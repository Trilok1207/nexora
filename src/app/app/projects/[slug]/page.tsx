import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { all, get } from "@/lib/db";
import { projectCapabilityMap, suggestTeammates } from "@/lib/intelligence";
import {
  addTaskAction,
  cycleTaskStatusAction,
  inviteTeammateAction,
  respondProjectInviteAction,
} from "@/lib/actions/work";
import { resolveProjectAccess } from "@/lib/project-access";
import { Avatar, Badge, Button, Card } from "@/components/ui";
import { Icon } from "@/components/icons";
import { skillNames } from "@/lib/skills";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Project" };

const STATUS_LABEL: Record<string, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser("/app/projects");
  const { slug } = await params;

  const project = await get<{
    id: string;
    slug: string;
    name: string;
    summary: string;
    description: string;
    visibility: string;
    status: string;
    stage: string;
    created_at: string;
    updated_at: string;
    owner_id: string;
    owner_name: string;
    owner_handle: string;
    owner_hue: number;
  }>(
    `SELECT p.*, u.name AS owner_name, u.handle AS owner_handle, u.avatar_hue AS owner_hue
       FROM projects p JOIN users u ON u.id = p.owner_id WHERE p.slug = ?`,
    slug,
  );
  if (!project) notFound();

  const access = await resolveProjectAccess(project.id, user.id, project.owner_id, project.visibility);
  if (!access) notFound();

  const members = await all<{
    user_id: string;
    role: string;
    name: string;
    handle: string;
    headline: string;
    avatar_hue: number;
  }>(
    `SELECT pm.user_id, pm.role, u.name, u.handle, u.headline, u.avatar_hue
       FROM project_members pm JOIN users u ON u.id = pm.user_id
      WHERE pm.project_id = ? AND pm.status = 'accepted'
      ORDER BY CASE pm.role WHEN 'owner' THEN 0 WHEN 'advisor' THEN 1 ELSE 2 END, u.name`,
    project.id,
  );

  const tasks = await all<{
    id: string;
    title: string;
    status: string;
    assignee_name: string | null;
    assignee_handle: string | null;
  }>(
    `SELECT t.id, t.title, t.status, u.name AS assignee_name, u.handle AS assignee_handle
       FROM project_tasks t LEFT JOIN users u ON u.id = t.assignee_id
      WHERE t.project_id = ? ORDER BY t.position ASC, t.created_at ASC`,
    project.id,
  );

  const capability = await projectCapabilityMap(project.id);
  const coveredNames = await skillNames(capability.covered);
  const teammates =
    access === "member" || access === "owner" ? await suggestTeammates(project.id, 4) : [];
  const canEdit = access === "owner" || access === "member";
  const isOwner = access === "owner";
  const progress = tasks.length ? Math.round((tasks.filter((task) => task.status === "done").length / tasks.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <nav className="flex items-center gap-2 text-[12px] text-mist-500">
        <Link href="/app/projects" className="hover:text-white">
          Projects
        </Link>
        <span>/</span>
        <span className="truncate text-mist-400">{project.name}</span>
      </nav>

      {access === "invited" ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-violet-500/25 bg-violet-500/[0.07] px-4 py-3">
          <Icon name="sparkles" size={16} className="text-violet-300" />
          <p className="flex-1 text-[13px] text-violet-100">
            {project.owner_name} invited you to collaborate on this project.
          </p>
          <form action={respondProjectInviteAction} className="flex gap-2">
            <input type="hidden" name="projectId" value={project.id} />
            <button
              type="submit"
              name="decision"
              value="accepted"
              className="rounded-lg bg-violet-500/25 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-violet-500/35"
            >
              Accept
            </button>
            <button
              type="submit"
              name="decision"
              value="declined"
              className="rounded-lg border border-white/15 px-3 py-1.5 text-[12px] text-mist-300 hover:bg-white/[0.06]"
            >
              Decline
            </button>
          </form>
        </div>
      ) : null}

      <header className="panel p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-[-0.01em] text-white md:text-2xl">{project.name}</h1>
              <Badge tone={project.visibility === "public" ? "blue" : "amber"}>{project.visibility}</Badge>
              <Badge tone="neutral">{project.status}</Badge>
              <Badge tone="violet">stage: {project.stage}</Badge>
            </div>
            <p className="mt-1.5 max-w-2xl text-[13.5px] text-mist-300">{project.summary}</p>
          </div>
          <div className="flex items-center gap-2">
            <Avatar name={project.owner_name} hue={project.owner_hue} size={32} />
            <div>
              <p className="text-[12px] text-mist-400">Owner</p>
              <Link href={`/u/${project.owner_handle}`} className="text-[12.5px] font-medium text-white hover:text-violet-200">
                {project.owner_name}
              </Link>
            </div>
          </div>
        </div>

        {project.description ? (
          <p className="mt-4 whitespace-pre-wrap text-[13.5px] leading-relaxed text-mist-300">
            {project.description}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-white/[0.06] pt-3 text-[11.5px] text-mist-500">
          <span className="inline-flex items-center gap-1">
            <Icon name="users" size={12} /> {members.length} members
          </span>
          <span className="inline-flex items-center gap-1">
            <Icon name="check" size={12} /> {progress}% complete
          </span>
          <span className="inline-flex items-center gap-1">
            <Icon name="clock" size={12} /> updated {timeAgo(project.updated_at)}
          </span>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="h3">Tasks & milestones</h2>
              <span className="text-[11px] text-mist-500">
                {tasks.filter((task) => task.status === "done").length}/{tasks.length} done
              </span>
            </div>

            {tasks.length === 0 ? (
              <p className="mt-3 text-[13px] text-mist-400">
                No tasks yet. Break the next milestone into something a teammate could pick up.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {tasks.map((task) => (
                  <li key={task.id} className="flex items-center gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
                    <form action={cycleTaskStatusAction}>
                      <input type="hidden" name="taskId" value={task.id} />
                      <button
                        type="submit"
                        disabled={!canEdit}
                        aria-label={`Change status of ${task.title}`}
                        className={`inline-flex h-5 w-5 items-center justify-center rounded-full border transition ${
                          task.status === "done"
                            ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-300"
                            : task.status === "in_progress"
                              ? "border-amber-500/50 bg-amber-500/20 text-amber-300"
                              : "border-white/20 text-transparent hover:border-violet-400/60"
                        }`}
                      >
                        <Icon name="check" size={11} />
                      </button>
                    </form>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-[13px] ${task.status === "done" ? "text-mist-500 line-through" : "text-mist-100"}`}>
                        {task.title}
                      </p>
                      <p className="text-[11px] text-mist-500">
                        {STATUS_LABEL[task.status]}
                        {task.assignee_name ? ` · ${task.assignee_name}` : " · unassigned"}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {canEdit ? (
              <form action={addTaskAction} className="mt-3 flex gap-2">
                <input type="hidden" name="projectId" value={project.id} />
                <input
                  name="title"
                  required
                  maxLength={200}
                  placeholder="Add a task…"
                  aria-label="New task"
                  className="input h-9 text-[13px]"
                />
                <Button type="submit" size="sm" className="h-9 shrink-0">
                  <Icon name="plus" size={14} />
                </Button>
              </form>
            ) : null}
          </Card>

          <Card>
            <h2 className="h3">Team</h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {members.map((member) => (
                <li key={member.user_id} className="flex items-center gap-2.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                  <Avatar name={member.name} hue={member.avatar_hue} size={30} />
                  <div className="min-w-0">
                    <Link href={`/u/${member.handle}`} className="block truncate text-[12.5px] font-medium text-white hover:text-violet-200">
                      {member.name}
                    </Link>
                    <p className="truncate text-[11px] text-mist-500">{member.role}</p>
                  </div>
                </li>
              ))}
            </ul>

            {isOwner ? (
              <form action={inviteTeammateAction} className="mt-4 border-t border-white/[0.06] pt-3">
                <label htmlFor="invite-handle" className="label">
                  Invite by handle
                </label>
                <div className="flex gap-2">
                  <input type="hidden" name="projectId" value={project.id} />
                  <input id="invite-handle" name="handle" required placeholder="diego" className="input h-9 text-[13px]" />
                  <Button type="submit" size="sm" variant="secondary" className="h-9 shrink-0">
                    Invite
                  </Button>
                </div>
                <p className="mt-1.5 text-[11px] text-mist-500">
                  Invitations notify the member. Nothing is added without their acceptance.
                </p>
              </form>
            ) : null}
          </Card>
        </div>

        <aside className="space-y-4">
          <Card>
            <h2 className="h3">Capability coverage</h2>
            <p className="mt-1 text-[12px] text-mist-400">
              {capability.covered.length} distinct skills across {capability.members} members.
            </p>
            {capability.covered.length > 0 ? (
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {coveredNames.slice(0, 14).map((skill) => (
                  <li key={skill} className="chip">
                    {skill}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[12px] text-mist-500">
                Members have not recorded skills yet, so gaps cannot be computed.
              </p>
            )}
          </Card>

          {isOwner || access === "member" ? (
            <Card>
              <h2 className="h3">Suggested teammates</h2>
              <p className="mt-1 text-[12px] text-mist-400">
                People whose skills fill coverage the team does not have.
              </p>
              {teammates.length === 0 ? (
                <p className="mt-3 text-[12px] text-mist-500">No complementary candidates found yet.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {teammates.map((person) => (
                    <li key={person.id} className="flex items-start gap-2.5">
                      <Avatar name={person.name} hue={person.avatar_hue} size={30} />
                      <div className="min-w-0 flex-1">
                        <Link href={`/u/${person.handle}`} className="block truncate text-[12.5px] font-medium text-white hover:text-violet-200">
                          {person.name}
                        </Link>
                        <p className="text-[11px] text-mist-500">{person.complementary.join(", ")}</p>
                      </div>
                      {isOwner ? (
                        <form action={inviteTeammateAction}>
                          <input type="hidden" name="projectId" value={project.id} />
                          <input type="hidden" name="handle" value={person.handle} />
                          <button
                            type="submit"
                            className="rounded-lg border border-violet-500/40 bg-violet-500/10 px-2 py-1 text-[11px] text-violet-200 hover:bg-violet-500/20"
                          >
                            Invite
                          </button>
                        </form>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}

          <Card>
            <h2 className="h3">Working agreement</h2>
            <ul className="mt-2 space-y-2 text-[12px] text-mist-400">
              <li className="flex gap-2">
                <Icon name="shield" size={13} className="mt-0.5 shrink-0 text-violet-400" />
                Private projects and tasks are visible only to accepted members.
              </li>
              <li className="flex gap-2">
                <Icon name="check" size={13} className="mt-0.5 shrink-0 text-violet-400" />
                Task status is a signal, not a performance score.
              </li>
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}
