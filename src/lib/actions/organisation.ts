"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit, requireUser } from "@/lib/auth";
import { all, get, newId, nowIso, run, tx } from "@/lib/db";
import { notify } from "@/lib/notify";
import { orgRoleFor } from "@/lib/permissions";
import { slugify } from "@/lib/utils";
import { fieldErrors } from "@/lib/validation";
import type { FormState } from "@/lib/form-state";

const schema = z.object({
  name: z.string().trim().min(2, "Organisation name is too short.").max(100),
  description: z.string().trim().max(2000).default(""),
  website: z
    .string()
    .trim()
    .max(200)
    .refine((value) => value === "" || /^https?:\/\/[^\s]+$/i.test(value), {
      message: "Website must start with http:// or https://",
    })
    .default(""),
  industry: z.string().trim().max(80).default(""),
  size: z.string().trim().max(40).default(""),
});

const memberRoleSchema = z.enum(["admin", "recruiter", "member"]);

export async function createOrganisationAction(
  _prev: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app/organisations");
  const parsed = schema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    website: formData.get("website") ?? "",
    industry: formData.get("industry") ?? "",
    size: formData.get("size") ?? "",
  });
  if (!parsed.success) {
    return { error: "Check the organisation details.", fieldErrors: fieldErrors(parsed.error) };
  }

  let slug = slugify(parsed.data.name);
  let attempt = 0;
  while (await get<{ id: string }>("SELECT id FROM organizations WHERE slug = ?", slug)) {
    slug = `${slugify(parsed.data.name)}-${++attempt}`;
  }

  const organisationId = newId("org");
  await tx(async () => {
    await run(
      `INSERT INTO organizations (id, slug, name, description, website, industry, size, owner_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      organisationId,
      slug,
      parsed.data.name,
      parsed.data.description,
      parsed.data.website,
      parsed.data.industry,
      parsed.data.size,
      user.id,
      nowIso(),
    );
    await run(
      `INSERT INTO organization_members (organization_id, user_id, role, status, created_at)
       VALUES (?, ?, 'owner', 'active', ?)`,
      organisationId,
      user.id,
      nowIso(),
    );
    if (user.role === "member") {
      await run("UPDATE users SET role = 'org_admin' WHERE id = ?", user.id);
    }
  });
  await audit(user.id, "organisation.created", "organization", organisationId);
  redirect(`/org/${slug}`);
}

/* ------------------------------------------------------------------ */
/* Organisation settings                                               */
/* ------------------------------------------------------------------ */

export async function updateOrganisationAction(
  _prev: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app/organisations");
  const organizationId = String(formData.get("organizationId") ?? "");
  const role = await orgRoleFor(organizationId, user.id);
  if (role !== "owner" && role !== "admin") {
    return { error: "Only owners and admins can edit an organisation." };
  }

  const parsed = schema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    website: formData.get("website") ?? "",
    industry: formData.get("industry") ?? "",
    size: formData.get("size") ?? "",
  });
  if (!parsed.success) {
    return { error: "Check the organisation details.", fieldErrors: fieldErrors(parsed.error) };
  }

  const organisation = await get<{ slug: string; name: string }>(
    "SELECT slug, name FROM organizations WHERE id = ?",
    organizationId,
  );
  if (!organisation) return { error: "Organisation not found." };

  await run(
    `UPDATE organizations SET name = ?, description = ?, website = ?, industry = ?, size = ?
      WHERE id = ?`,
    parsed.data.name,
    parsed.data.description,
    parsed.data.website,
    parsed.data.industry,
    parsed.data.size,
    organizationId,
  );
  await audit(user.id, "organisation.updated", "organization", organizationId, {
    name: parsed.data.name,
  });
  revalidatePath(`/app/organisations/${organisation.slug}`);
  revalidatePath(`/org/${organisation.slug}`);
  return { ok: true, notice: "Organisation profile saved." };
}

/* ------------------------------------------------------------------ */
/* Members and invitations                                             */
/* ------------------------------------------------------------------ */

export async function inviteOrganisationMemberAction(
  _prev: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app/organisations");
  const organizationId = String(formData.get("organizationId") ?? "");
  const role = await orgRoleFor(organizationId, user.id);
  if (role !== "owner" && role !== "admin") {
    return { error: "Only owners and admins can invite members." };
  }

  const parsed = z
    .object({
      identifier: z.string().trim().min(2, "Enter a handle or email.").max(200),
      role: memberRoleSchema,
    })
    .safeParse({
      identifier: formData.get("identifier"),
      role: formData.get("role") ?? "member",
    });
  if (!parsed.success) {
    return { error: "Enter a member handle or email and choose a role.", fieldErrors: fieldErrors(parsed.error) };
  }

  const identifier = parsed.data.identifier.replace(/^@/, "").toLowerCase();
  const target = await get<{ id: string; name: string }>(
    "SELECT id, name FROM users WHERE handle = ? OR email = ?",
    identifier,
    identifier,
  );
  if (!target) {
    return { error: "No NEXORA member matches that handle or email address." };
  }
  if (target.id === user.id) {
    return { error: "You are already a member of this organisation." };
  }

  const existing = await get<{ status: string }>(
    "SELECT status FROM organization_members WHERE organization_id = ? AND user_id = ?",
    organizationId,
    target.id,
  );
  if (existing?.status === "active") {
    return { error: `${target.name} is already an active member.` };
  }

  const organisation = await get<{ name: string; slug: string }>(
    "SELECT name, slug FROM organizations WHERE id = ?",
    organizationId,
  );
  if (!organisation) return { error: "Organisation not found." };

  await run(
    `INSERT INTO organization_members (organization_id, user_id, role, status, created_at)
     VALUES (?, ?, ?, 'invited', ?)
     ON CONFLICT (organization_id, user_id)
     DO UPDATE SET role = excluded.role, status = 'invited'`,
    organizationId,
    target.id,
    parsed.data.role,
    nowIso(),
  );
  await notify({
    userId: target.id,
    kind: "organisation_invite",
    body: `${user.name} invited you to join ${organisation.name} as ${parsed.data.role}.`,
    href: "/app/organisations",
  });
  await audit(user.id, "organisation.member_invited", "organization", organizationId, {
    member: target.id,
    role: parsed.data.role,
  });
  revalidatePath(`/app/organisations/${organisation.slug}`);
  revalidatePath("/app/organisations");
  return { ok: true, notice: `Invitation sent to ${target.name}.` };
}

export async function setOrganisationMemberRoleAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/organisations");
  const organizationId = String(formData.get("organizationId") ?? "");
  const targetUserId = String(formData.get("userId") ?? "");
  const nextRole = String(formData.get("role") ?? "");
  const actorRole = await orgRoleFor(organizationId, user.id);
  if (actorRole !== "owner" && actorRole !== "admin") return;
  if (!memberRoleSchema.safeParse(nextRole).success) return;

  const target = await get<{ role: string; status: string }>(
    "SELECT role, status FROM organization_members WHERE organization_id = ? AND user_id = ?",
    organizationId,
    targetUserId,
  );
  if (!target) return;
  if (target.role === "owner") return;
  // Only an owner may promote to, or change, an admin.
  if ((nextRole === "admin" || target.role === "admin") && actorRole !== "owner") return;

  await run(
    "UPDATE organization_members SET role = ? WHERE organization_id = ? AND user_id = ?",
    nextRole,
    organizationId,
    targetUserId,
  );
  const organisation = await get<{ slug: string; name: string }>(
    "SELECT slug, name FROM organizations WHERE id = ?",
    organizationId,
  );
  if (organisation) {
    await notify({
      userId: targetUserId,
      kind: "organisation_role",
      body: `Your role in ${organisation.name} is now ${nextRole}.`,
      href: "/app/organisations",
    });
    revalidatePath(`/app/organisations/${organisation.slug}`);
  }
  await audit(user.id, "organisation.member_role_changed", "organization", organizationId, {
    member: targetUserId,
    role: nextRole,
  });
}

export async function removeOrganisationMemberAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/organisations");
  const organizationId = String(formData.get("organizationId") ?? "");
  const targetUserId = String(formData.get("userId") ?? "");
  const actorRole = await orgRoleFor(organizationId, user.id);
  if (actorRole !== "owner" && actorRole !== "admin") return;

  const target = await get<{ role: string }>(
    "SELECT role FROM organization_members WHERE organization_id = ? AND user_id = ?",
    organizationId,
    targetUserId,
  );
  if (!target || target.role === "owner") return;
  if (target.role === "admin" && actorRole !== "owner") return;

  await run(
    "DELETE FROM organization_members WHERE organization_id = ? AND user_id = ?",
    organizationId,
    targetUserId,
  );
  const organisation = await get<{ slug: string; name: string }>(
    "SELECT slug, name FROM organizations WHERE id = ?",
    organizationId,
  );
  if (organisation) {
    await notify({
      userId: targetUserId,
      kind: "organisation_removed",
      body: `You were removed from ${organisation.name}.`,
      href: "/app/organisations",
    });
    revalidatePath(`/app/organisations/${organisation.slug}`);
  }
  await audit(user.id, "organisation.member_removed", "organization", organizationId, {
    member: targetUserId,
  });
}

export async function respondOrganisationInviteAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/organisations");
  const organizationId = String(formData.get("organizationId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  if (!["accepted", "declined"].includes(decision)) return;

  const invite = await get<{ status: string; role: string }>(
    "SELECT status, role FROM organization_members WHERE organization_id = ? AND user_id = ?",
    organizationId,
    user.id,
  );
  if (!invite || invite.status !== "invited") return;

  if (decision === "accepted") {
    await run(
      "UPDATE organization_members SET status = 'active' WHERE organization_id = ? AND user_id = ?",
      organizationId,
      user.id,
    );
  } else {
    await run(
      "DELETE FROM organization_members WHERE organization_id = ? AND user_id = ?",
      organizationId,
      user.id,
    );
  }

  const organisation = await get<{ slug: string; name: string; owner_id: string }>(
    "SELECT slug, name, owner_id FROM organizations WHERE id = ?",
    organizationId,
  );
  if (organisation) {
    await notify({
      userId: organisation.owner_id,
      kind: "organisation_invite",
      body: `${user.name} ${decision} the invitation to join ${organisation.name}.`,
      href: `/app/organisations/${organisation.slug}`,
    });
    revalidatePath("/app/organisations");
    revalidatePath(`/app/organisations/${organisation.slug}`);
  }
  await audit(user.id, `organisation.invite_${decision}`, "organization", organizationId, {
    role: invite.role,
  });
}

/* ------------------------------------------------------------------ */
/* Opportunities owned by an organisation                              */
/* ------------------------------------------------------------------ */

export async function setOpportunityStatusAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/organisations");
  const opportunityId = String(formData.get("opportunityId") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!["open", "closed"].includes(status)) return;

  const opportunity = await get<{ posted_by: string; organization_id: string | null }>(
    "SELECT posted_by, organization_id FROM opportunities WHERE id = ?",
    opportunityId,
  );
  if (!opportunity) return;

  let allowed = opportunity.posted_by === user.id || user.role === "admin";
  if (!allowed && opportunity.organization_id) {
    const role = await orgRoleFor(opportunity.organization_id, user.id);
    allowed = role === "owner" || role === "admin" || role === "recruiter";
  }
  if (!allowed) return;

  await run("UPDATE opportunities SET status = ? WHERE id = ?", status, opportunityId);
  await audit(user.id, `opportunity.${status === "open" ? "reopened" : "closed"}`, "opportunity", opportunityId);
  revalidatePath(`/app/opportunities/${opportunityId}`);
  revalidatePath("/app/opportunities");
  if (opportunity.organization_id) {
    const organisation = await get<{ slug: string }>(
      "SELECT slug FROM organizations WHERE id = ?",
      opportunity.organization_id,
    );
    if (organisation) revalidatePath(`/app/organisations/${organisation.slug}`);
  }
}

/** Owners and admins can see the full member list including invitations. */
export async function organisationMembersFor(organizationId: string) {
  return await all<{
    user_id: string;
    name: string;
    handle: string;
    headline: string;
    avatar_hue: number;
    role: string;
    status: string;
    created_at: string;
  }>(
    `SELECT u.id AS user_id, u.name, u.handle, u.headline, u.avatar_hue,
            om.role, om.status, om.created_at
       FROM organization_members om JOIN users u ON u.id = om.user_id
      WHERE om.organization_id = ?
      ORDER BY CASE om.status WHEN 'active' THEN 0 ELSE 1 END,
               CASE om.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 WHEN 'recruiter' THEN 2 ELSE 3 END,
               u.name`,
    organizationId,
  );
}
