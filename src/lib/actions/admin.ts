"use server";

import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/auth";
import { get, nowIso, run } from "@/lib/db";
import { notify } from "@/lib/notify";
import { PLANS, type PlanId } from "@/lib/plans";

export async function resolveReportAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const reportId = String(formData.get("reportId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("note") ?? "").slice(0, 1000);
  if (!["resolved", "dismissed"].includes(decision)) return;

  const report = await get<{ id: string; reporter_id: string; target_type: string }>(
    "SELECT id, reporter_id, target_type FROM reports WHERE id = ?",
    reportId,
  );
  if (!report) return;

  await run(
    `UPDATE reports SET status = ?, resolution_note = ?, resolved_by = ?, resolved_at = ? WHERE id = ?`,
    decision,
    note,
    admin.id,
    nowIso(),
    reportId,
  );
  notify({
    userId: report.reporter_id,
    kind: "moderation",
    body:
      decision === "resolved"
        ? "Your report was reviewed and actioned."
        : "Your report was reviewed; no policy violation was found.",
    href: "/app/notifications",
  });
  await audit(admin.id, "report.resolved", report.target_type, reportId, { decision });
  revalidatePath("/admin");
}

export async function setUserRoleAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  const role = String(formData.get("role") ?? "");
  if (!["member", "recruiter", "org_admin", "admin"].includes(role)) return;
  if (userId === admin.id) return;
  await run("UPDATE users SET role = ? WHERE id = ?", role, userId);
  await audit(admin.id, "admin.role_changed", "user", userId, { role });
  revalidatePath("/admin");
}

export async function setUserPlanAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = String(formData.get("userId") ?? "");
  const plan = String(formData.get("plan") ?? "") as PlanId;
  if (!(plan in PLANS)) return;
  await run("UPDATE users SET plan = ? WHERE id = ?", plan, userId);
  await run(
    `INSERT INTO subscriptions (id, user_id, plan, status, provider, updated_at)
     VALUES (?, ?, ?, 'active', 'manual', ?)
     ON CONFLICT(user_id) DO UPDATE SET plan = excluded.plan, status = 'active', updated_at = excluded.updated_at`,
    `sub_${userId}`,
    userId,
    plan,
    nowIso(),
  );
  await audit(admin.id, "admin.plan_changed", "user", userId, { plan });
  revalidatePath("/admin");
}

export async function setOrganisationVerifiedAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const organizationId = String(formData.get("organizationId") ?? "");
  if (!organizationId) return;
  const verified = String(formData.get("verified") ?? "") === "1";
  const organisation = await get<{ slug: string }>(
    "SELECT slug FROM organizations WHERE id = ?",
    organizationId,
  );
  if (!organisation) return;
  await run(
    "UPDATE organizations SET verified_at = ? WHERE id = ?",
    verified ? nowIso() : null,
    organizationId,
  );
  await audit(admin.id, verified ? "organisation.verified" : "organisation.unverified", "organization", organizationId);
  revalidatePath("/admin");
  revalidatePath(`/org/${organisation.slug}`);
}

export async function resolvePlanRequestAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const requestId = String(formData.get("requestId") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!["contacted", "won", "closed"].includes(status)) return;

  const request = await get<{ user_id: string | null; plan: string }>(
    "SELECT user_id, plan FROM plan_requests WHERE id = ?",
    requestId,
  );
  if (!request) return;

  await run(
    `UPDATE plan_requests SET status = ?, handled_by = ?, resolved_at = ?
      WHERE id = ?`,
    status,
    admin.id,
    status === "open" ? null : nowIso(),
    requestId,
  );
  if (request.user_id) {
    await notify({
      userId: request.user_id,
      kind: "billing",
      body:
        status === "won"
          ? `Your ${request.plan} plan request was approved. The team will confirm billing details.`
          : status === "contacted"
            ? `The NEXORA team is reviewing your ${request.plan} plan request and will contact you.`
            : `Your ${request.plan} plan request was closed. You can start a new request from the billing page.`,
      href: "/app/billing",
    });
  }
  await audit(admin.id, "billing.plan_request_updated", "plan_request", requestId, { status });
  revalidatePath("/admin");
}
