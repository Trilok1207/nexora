import { all, get } from "@/lib/db";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const type = (url.searchParams.get("type") ?? "").trim();
  const page = Math.max(1, Number(url.searchParams.get("page") ?? "1") || 1);
  const pageSize = Math.min(50, Math.max(1, Number(url.searchParams.get("pageSize") ?? "20") || 20));

  const filters = ["o.status = 'open'"];
  const params: (string | number)[] = [];
  if (q) {
    filters.push("(o.title LIKE ? OR o.description LIKE ? OR o.location LIKE ?)");
    const like = `%${q.toLowerCase()}%`;
    params.push(like, like, like);
  }
  if (type) {
    filters.push("o.type = ?");
    params.push(type);
  }
  const where = `WHERE ${filters.join(" AND ")}`;

  const total = Number(
    (await get<{ n: number }>(`SELECT COUNT(*) AS n FROM opportunities o ${where}`, ...params))?.n ?? 0,
  );
  const rows = await all<{
    id: string;
    title: string;
    type: string;
    description: string;
    location: string;
    remote: number;
    compensation: string;
    skills_required: string;
    created_at: string;
    organization: string | null;
  }>(
    `SELECT o.id, o.title, o.type, o.description, o.location, o.remote, o.compensation,
            o.skills_required, o.created_at, org.name AS organization
       FROM opportunities o LEFT JOIN organizations org ON org.id = o.organization_id
       ${where} ORDER BY o.created_at DESC LIMIT ? OFFSET ?`,
    ...params,
    pageSize,
    (page - 1) * pageSize,
  );

  return json({
    total,
    page,
    pageSize,
    results: rows.map((row) => ({
      ...row,
      remote: Boolean(row.remote),
      skillsRequired: JSON.parse(row.skills_required || "[]"),
    })),
  });
}
