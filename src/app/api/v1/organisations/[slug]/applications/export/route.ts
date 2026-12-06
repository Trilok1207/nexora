import { getCurrentUser } from "@/lib/auth";
import { all, get } from "@/lib/db";
import { orgRoleFor } from "@/lib/permissions";
import { planFor } from "@/lib/plans";

export const dynamic = "force-dynamic";

function csvCell(value: string | number | null | undefined): string {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * Applicant export for an organisation. Requires an active owner, admin or
 * recruiter membership and a plan that includes organisation analytics.
 * Candidate contact details are not exported; only the profile handle.
 */
export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Authentication required." }, { status: 401 });

  const { slug } = await context.params;
  const organisation = await get<{ id: string; name: string }>(
    "SELECT id, name FROM organizations WHERE slug = ?",
    slug,
  );
  if (!organisation) return Response.json({ error: "Organisation not found." }, { status: 404 });

  const role = await orgRoleFor(organisation.id, user.id);
  if (!role || !["owner", "admin", "recruiter"].includes(role)) {
    return Response.json({ error: "Organisation access required." }, { status: 403 });
  }

  if (!planFor(user.plan).limits.orgAnalytics) {
    return Response.json(
      {
        error:
          "Exports are included in the Recruiter and Enterprise plans. Upgrade to export applicant data.",
        upgradeRequired: true,
      },
      { status: 402 },
    );
  }

  const rows = await all<{
    title: string;
    status: string;
    created_at: string;
    updated_at: string;
    name: string;
    handle: string;
    headline: string;
  }>(
    `SELECT o.title, a.status, a.created_at, a.updated_at,
            u.name, u.handle, u.headline
       FROM applications a
       JOIN opportunities o ON o.id = a.opportunity_id
       JOIN users u ON u.id = a.user_id
      WHERE o.organization_id = ?
      ORDER BY a.created_at DESC`,
    organisation.id,
  );

  const header = ["opportunity", "application_status", "applicant", "handle", "headline", "applied_at", "updated_at"];
  const lines = [
    header.join(","),
    ...rows.map((row) =>
      [
        row.title,
        row.status,
        row.name,
        `@${row.handle}`,
        row.headline,
        row.created_at,
        row.updated_at,
      ]
        .map(csvCell)
        .join(","),
    ),
  ];

  const filename = `nexora-${organisation.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-applications.csv`;
  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}
