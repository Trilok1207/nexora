import type { SessionUser } from "@/lib/auth";
import { all, get } from "@/lib/db";

export function canPublish(user: SessionUser): boolean {
  return ["recruiter", "org_admin", "admin"].includes(user.role);
}

export type OrgRole = "owner" | "admin" | "recruiter" | "member";

export type PublishableOrg = {
  id: string;
  name: string;
  slug: string;
  role: string;
  status: string;
};

/** The caller's role in an organisation, or null when they are not an active member. */
export async function orgRoleFor(organizationId: string, userId: string): Promise<OrgRole | null> {
  const row = await get<{ role: string }>(
    `SELECT role FROM organization_members
      WHERE organization_id = ? AND user_id = ? AND status = 'active'`,
    organizationId,
    userId,
  );
  return (row?.role as OrgRole | undefined) ?? null;
}

export function canManageOrganisation(role: string | null): boolean {
  return role === "owner" || role === "admin";
}

export function canReviewApplications(role: string | null): boolean {
  return Boolean(role && ["owner", "admin", "recruiter"].includes(role));
}

export async function publishableOrganisations(user: SessionUser): Promise<PublishableOrg[]> {
  return await all<PublishableOrg>(
    `SELECT o.id, o.name, o.slug, om.role, om.status
       FROM organization_members om JOIN organizations o ON o.id = om.organization_id
      WHERE om.user_id = ? AND om.status = 'active' AND om.role IN ('owner','admin','recruiter')
      ORDER BY o.name`,
    user.id,
  );
}

/** Every membership, including pending invitations, for the organisations page. */
export async function organisationsFor(userId: string): Promise<PublishableOrg[]> {
  return await all<PublishableOrg>(
    `SELECT o.id, o.name, o.slug, om.role, om.status
       FROM organization_members om JOIN organizations o ON o.id = om.organization_id
      WHERE om.user_id = ? ORDER BY o.name`,
    userId,
  );
}

export function assertSameOriginHeaders(origin: string | null, host: string | null): boolean {
  if (!origin) return true;
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
