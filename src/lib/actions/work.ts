"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, requireUser, type SessionUser } from "@/lib/auth";
import { get, newId, nowIso, run, scalar, tx } from "@/lib/db";
import { notify } from "@/lib/notify";
import { planFor } from "@/lib/plans";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";
import { parseList, slugify } from "@/lib/utils";
import type { FormState } from "@/lib/form-state";
import {
  applicationSchema,
  communitySchema,
  fieldErrors,
  opportunitySchema,
  projectSchema,
} from "@/lib/validation";

async function canPublishForOrganization(user: SessionUser, organizationId: string | null): Promise<boolean> {
  if (!organizationId) return ["recruiter", "org_admin", "admin"].includes(user.role);
  const membership = await get<{ role: string }>(
    "SELECT role FROM organization_members WHERE organization_id = ? AND user_id = ? AND status = 'active'",
    organizationId,
    user.id,
  );
  return Boolean(membership && ["owner", "admin", "recruiter"].includes(membership.role));
}

async function projectAccess(projectId: string, userId: string): Promise<"owner" | "member" | "invited" | null> {
  const project = await get<{ owner_id: string }>("SELECT owner_id FROM projects WHERE id = ?", projectId);
  if (!project) return null;
  if (project.owner_id === userId) return "owner";
  const membership = await get<{ status: string }>(
    "SELECT status FROM project_members WHERE project_id = ? AND user_id = ?",
    projectId,
    userId,
  );
  if (!membership) return null;
  if (membership.status === "invited") return "invited";
  return membership.status === "accepted" ? "member" : null;
}

/* ------------------------------- Projects -------------------------------- */

export async function createProjectAction(
  _prev: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app/projects");
  const limit = rateLimit(rateLimitKey("project", user.id), 6, 24 * 60 * 60 * 1000);
  if (!limit.allowed) return { error: "You created several projects recently. Try again tomorrow." };

  const parsed = projectSchema.safeParse({
    name: formData.get("name"),
    summary: formData.get("summary"),
    description: formData.get("description") ?? "",
    visibility: formData.get("visibility") ?? "public",
    stage: formData.get("stage") ?? "idea",
  });
  if (!parsed.success) {
    return { error: "Check the project details.", fieldErrors: fieldErrors(parsed.error) };
  }

  const owned = Number(await scalar<number>("SELECT COUNT(*) FROM projects WHERE owner_id = ?", user.id) ?? 0);
  const plan = planFor(user.plan);
  if (owned >= plan.limits.projects) {
    return { error: `The ${plan.name} plan allows ${plan.limits.projects} projects. Upgrade to create more.` };
  }

  let slug = slugify(parsed.data.name);
  let attempt = 0;
  while (await get<{ id: string }>("SELECT id FROM projects WHERE slug = ?", slug)) {
    slug = `${slugify(parsed.data.name)}-${++attempt}`;
  }

  const projectId = newId("prj");
  await tx(async () => {
    await run(
      `INSERT INTO projects (id, slug, owner_id, name, summary, description, visibility, status, stage, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'forming', ?, ?, ?)`,
      projectId,
      slug,
      user.id,
      parsed.data.name,
      parsed.data.summary,
      parsed.data.description,
      parsed.data.visibility,
      parsed.data.stage,
      nowIso(),
      nowIso(),
    );
    await run(
      `INSERT INTO project_members (project_id, user_id, role, status, created_at)
       VALUES (?, ?, 'owner', 'accepted', ?)`,
      projectId,
      user.id,
      nowIso(),
    );
  });
  await audit(user.id, "project.created", "project", projectId);
  revalidatePath("/app/projects");
  redirect(`/app/projects/${slug}`);
}

export async function addTaskAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/projects");
  const projectId = String(formData.get("projectId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const access = await projectAccess(projectId, user.id);
  if (!access || access === "invited" || !title) return;
  await run(
    `INSERT INTO project_tasks (id, project_id, title, status, position, created_at)
     VALUES (?, ?, ?, 'todo', ?, ?)`,
    newId("tsk"),
    projectId,
    title.slice(0, 200),
    Number(await scalar<number>("SELECT COALESCE(MAX(position),0) + 1 FROM project_tasks WHERE project_id = ?", projectId) ?? 0),
    nowIso(),
  );
  const project = await get<{ slug: string }>("SELECT slug FROM projects WHERE id = ?", projectId);
  if (project) revalidatePath(`/app/projects/${project.slug}`);
}

export async function cycleTaskStatusAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/projects");
  const taskId = String(formData.get("taskId") ?? "");
  const task = await get<{ id: string; project_id: string; status: string }>(
    "SELECT id, project_id, status FROM project_tasks WHERE id = ?",
    taskId,
  );
  if (!task) return;
  const access = await projectAccess(task.project_id, user.id);
  if (!access || access === "invited") return;
  const next = task.status === "todo" ? "in_progress" : task.status === "in_progress" ? "done" : "todo";
  await run("UPDATE project_tasks SET status = ? WHERE id = ?", next, taskId);
  const project = await get<{ slug: string }>("SELECT slug FROM projects WHERE id = ?", task.project_id);
  if (project) revalidatePath(`/app/projects/${project.slug}`);
}

export async function inviteTeammateAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/projects");
  const projectId = String(formData.get("projectId") ?? "");
  const handle = String(formData.get("handle") ?? "").replace(/^@/, "").trim();
  const access = await projectAccess(projectId, user.id);
  if (access !== "owner" || !handle) return;
  const teammate = await get<{ id: string; name: string }>("SELECT id, name FROM users WHERE handle = ?", handle);
  if (!teammate || teammate.id === user.id) return;
  const project = await get<{ name: string; slug: string }>("SELECT name, slug FROM projects WHERE id = ?", projectId);
  if (!project) return;
  const existing = await get<{ status: string }>(
    "SELECT status FROM project_members WHERE project_id = ? AND user_id = ?",
    projectId,
    teammate.id,
  );
  if (existing?.status === "accepted") return;
  await run(
    `INSERT INTO project_members (project_id, user_id, role, status, created_at)
     VALUES (?, ?, 'contributor', 'invited', ?)
     ON CONFLICT(project_id, user_id) DO UPDATE SET status = 'invited'`,
    projectId,
    teammate.id,
    nowIso(),
  );
  await notify({
    userId: teammate.id,
    kind: "project_invite",
    body: `${user.name} invited you to collaborate on ${project.name}.`,
    href: `/app/projects/${project.slug}`,
  });
  revalidatePath(`/app/projects/${project.slug}`);
}

export async function respondProjectInviteAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/projects");
  const projectId = String(formData.get("projectId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  if (!["accepted", "declined"].includes(decision)) return;
  const invite = await get<{ status: string }>(
    "SELECT status FROM project_members WHERE project_id = ? AND user_id = ?",
    projectId,
    user.id,
  );
  if (!invite || invite.status !== "invited") return;
  await run(
    "UPDATE project_members SET status = ? WHERE project_id = ? AND user_id = ?",
    decision,
    projectId,
    user.id,
  );
  const project = await get<{ slug: string; owner_id: string; name: string }>(
    "SELECT slug, owner_id, name FROM projects WHERE id = ?",
    projectId,
  );
  if (project) {
    await notify({
      userId: project.owner_id,
      kind: "project_invite",
      body: `${user.name} ${decision} your invitation to ${project.name}.`,
      href: `/app/projects/${project.slug}`,
    });
    revalidatePath(`/app/projects/${project.slug}`);
  }
}

/* ----------------------------- Opportunities ------------------------------ */

export async function createOpportunityAction(
  _prev: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app/opportunities");
  const limit = rateLimit(rateLimitKey("opportunity", user.id), 10, 24 * 60 * 60 * 1000);
  if (!limit.allowed) return { error: "You published several opportunities recently." };

  const parsed = opportunitySchema.safeParse({
    title: formData.get("title"),
    type: formData.get("type"),
    description: formData.get("description"),
    location: formData.get("location") ?? "",
    remote: formData.get("remote") === "on",
    compensation: formData.get("compensation") ?? "",
    skills: formData.get("skills") ?? "",
    deadline: formData.get("deadline") ?? "",
    organizationId: formData.get("organizationId") ?? "",
  });
  if (!parsed.success) {
    return { error: "Check the opportunity details.", fieldErrors: fieldErrors(parsed.error) };
  }

  const organizationId = parsed.data.organizationId || null;
  if (!(await canPublishForOrganization(user, organizationId))) {
    return {
      error:
        "You need a recruiter or organisation-admin role to publish opportunities. Apply for organisation access from the organisations page.",
    };
  }

  const skillSlugs = parseList(parsed.data.skills)
    .map((skill) => slugify(skill).replace(/-/g, ""))
    .filter(Boolean)
    .slice(0, 10);

  const opportunityId = newId("opp");
  await run(
    `INSERT INTO opportunities (id, organization_id, posted_by, title, type, description, location,
       remote, compensation, skills_required, status, deadline, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
    opportunityId,
    organizationId,
    user.id,
    parsed.data.title,
    parsed.data.type,
    parsed.data.description,
    parsed.data.location,
    parsed.data.remote ? 1 : 0,
    parsed.data.compensation,
    JSON.stringify(skillSlugs),
    parsed.data.deadline,
    nowIso(),
  );
  await audit(user.id, "opportunity.created", "opportunity", opportunityId, {
    organizationId: organizationId ?? "",
  });
  revalidatePath("/app/opportunities");
  redirect(`/app/opportunities/${opportunityId}`);
}

export async function applyToOpportunityAction(
  _prev: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app/opportunities");
  const parsed = applicationSchema.safeParse({
    opportunityId: formData.get("opportunityId"),
    coverNote: formData.get("coverNote") ?? "",
  });
  if (!parsed.success) {
    return { error: "Check the application.", fieldErrors: fieldErrors(parsed.error) };
  }

  const opportunity = await get<{ id: string; posted_by: string; status: string; title: string }>(
    "SELECT id, posted_by, status, title FROM opportunities WHERE id = ?",
    parsed.data.opportunityId,
  );
  if (!opportunity || opportunity.status !== "open") {
    return { error: "This opportunity is no longer open." };
  }
  if (opportunity.posted_by === user.id) {
    return { error: "You cannot apply to your own opportunity." };
  }
  const existing = await get<{ id: string }>(
    "SELECT id FROM applications WHERE opportunity_id = ? AND user_id = ?",
    opportunity.id,
    user.id,
  );
  if (existing) return { notice: "Your application is already on file." };

  const plan = planFor(user.plan);
  const monthly = Number(
    await scalar<number>(
      "SELECT COUNT(*) FROM applications WHERE user_id = ? AND created_at >= ?",
      user.id,
      new Date(Date.now() - 30 * 86_400_000).toISOString(),
    ) ?? 0,
  );
  if (monthly >= plan.limits.opportunityApplicationsPerMonth) {
    return {
      error: `The ${plan.name} plan includes ${plan.limits.opportunityApplicationsPerMonth} applications per month. Upgrade to apply to more.`,
    };
  }

  await run(
    `INSERT INTO applications (id, opportunity_id, user_id, status, cover_note, created_at, updated_at)
     VALUES (?, ?, ?, 'submitted', ?, ?, ?)`,
    newId("app"),
    opportunity.id,
    user.id,
    parsed.data.coverNote,
    nowIso(),
    nowIso(),
  );
  await notify({
    userId: opportunity.posted_by,
    kind: "application",
    body: `${user.name} applied to ${opportunity.title}.`,
    href: `/app/opportunities/${opportunity.id}`,
  });
  await audit(user.id, "opportunity.applied", "opportunity", opportunity.id);
  revalidatePath(`/app/opportunities/${opportunity.id}`);
  revalidatePath("/app");
  return { ok: true, notice: "Application submitted. You can track it on this page." };
}

export async function updateApplicationStatusAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/opportunities");
  const applicationId = String(formData.get("applicationId") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!["reviewing", "shortlisted", "accepted", "rejected", "withdrawn"].includes(status)) return;

  const application = await get<{
    id: string;
    user_id: string;
    posted_by: string;
    organization_id: string | null;
    title: string;
    opportunity_id: string;
  }>(
    `SELECT a.id, a.user_id, o.posted_by, o.organization_id, o.title, o.id AS opportunity_id
       FROM applications a JOIN opportunities o ON o.id = a.opportunity_id
      WHERE a.id = ?`,
    applicationId,
  );
  if (!application) return;

  const isPoster = application.posted_by === user.id;
  const isOrgAdmin = application.organization_id
    ? Boolean(
        await get<{ role: string }>(
          `SELECT role FROM organization_members
            WHERE organization_id = ? AND user_id = ? AND status = 'active'
              AND role IN ('owner','admin','recruiter')`,
          application.organization_id,
          user.id,
        ),
      )
    : false;
  const isOwnerOfApplication = application.user_id === user.id && status === "withdrawn";
  if (!isPoster && !isOrgAdmin && !isOwnerOfApplication && user.role !== "admin") return;

  if (isOwnerOfApplication) {
    await run("DELETE FROM applications WHERE id = ? AND user_id = ?", applicationId, user.id);
  } else {
    await run(
      "UPDATE applications SET status = ?, updated_at = ? WHERE id = ?",
      status,
      nowIso(),
      applicationId,
    );
    await notify({
      userId: application.user_id,
      kind: "application",
      body: `Your application for ${application.title} is now ${status}.`,
      href: `/app/opportunities/${application.opportunity_id}`,
    });
  }
  await audit(user.id, "application.status_changed", "application", applicationId, { status });
  revalidatePath(`/app/opportunities/${application.opportunity_id}`);
}

/* ------------------------------- Communities ------------------------------ */

export async function createCommunityAction(
  _prev: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app/communities");
  const parsed = communitySchema.safeParse({
    name: formData.get("name"),
    tagline: formData.get("tagline") ?? "",
    description: formData.get("description") ?? "",
    visibility: formData.get("visibility") ?? "public",
  });
  if (!parsed.success) {
    return { error: "Check the community details.", fieldErrors: fieldErrors(parsed.error) };
  }
  let slug = slugify(parsed.data.name);
  let attempt = 0;
  while (await get<{ id: string }>("SELECT id FROM communities WHERE slug = ?", slug)) {
    slug = `${slugify(parsed.data.name)}-${++attempt}`;
  }
  const communityId = newId("cmt");
  await tx(async () => {
    await run(
      `INSERT INTO communities (id, slug, name, tagline, description, visibility, owner_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      communityId,
      slug,
      parsed.data.name,
      parsed.data.tagline,
      parsed.data.description,
      parsed.data.visibility,
      user.id,
      nowIso(),
    );
    await run(
      `INSERT INTO community_members (community_id, user_id, role, created_at)
       VALUES (?, ?, 'owner', ?)`,
      communityId,
      user.id,
      nowIso(),
    );
  });
  await audit(user.id, "community.created", "community", communityId);
  revalidatePath("/app/communities");
  redirect(`/app/communities/${slug}`);
}

export async function toggleCommunityMembershipAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/communities");
  const communityId = String(formData.get("communityId") ?? "");
  const community = await get<{ slug: string; owner_id: string }>(
    "SELECT slug, owner_id FROM communities WHERE id = ?",
    communityId,
  );
  if (!community) return;
  if (community.owner_id === user.id) return;
  const membership = await get<{ user_id: string }>(
    "SELECT user_id FROM community_members WHERE community_id = ? AND user_id = ?",
    communityId,
    user.id,
  );
  if (membership) {
    await run("DELETE FROM community_members WHERE community_id = ? AND user_id = ?", communityId, user.id);
  } else {
    await run(
      `INSERT INTO community_members (community_id, user_id, role, created_at)
       VALUES (?, ?, 'member', ?)`,
      communityId,
      user.id,
      nowIso(),
    );
  }
  revalidatePath(`/app/communities/${community.slug}`);
  revalidatePath("/app/communities");
}
