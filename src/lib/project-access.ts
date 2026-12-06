import { get } from "@/lib/db";

export type ProjectAccess = "owner" | "member" | "invited" | "viewer";

/**
 * Resolve what a member may do with a project.
 * Returns null when the project must not be revealed to this member at all.
 */
export async function resolveProjectAccess(
  projectId: string,
  userId: string,
  ownerId: string,
  visibility: string,
): Promise<ProjectAccess | null> {
  if (ownerId === userId) return "owner";
  const membership = await get<{ status: string; role: string }>(
    "SELECT status, role FROM project_members WHERE project_id = ? AND user_id = ?",
    projectId,
    userId,
  );
  if (membership?.status === "invited") return "invited";
  if (membership?.status === "accepted") return membership.role === "owner" ? "owner" : "member";
  return visibility === "public" ? "viewer" : null;
}
