import { all } from "@/lib/db";

const FALLBACK: Record<string, string> = {
  ai: "AI",
  nlp: "NLP",
  rag: "RAG",
  mlops: "MLOps",
  aws: "AWS",
  sql: "SQL",
  gis: "GIS",
  wasm: "WebAssembly",
  ux: "UX",
  nextjs: "Next.js",
  nodejs: "Node.js",
  postgresql: "PostgreSQL",
  pytorch: "PyTorch",
};

function titleize(slug: string): string {
  if (FALLBACK[slug.toLowerCase()]) return FALLBACK[slug.toLowerCase()]!;
  return slug
    .split(/[-_]/)
    .map((part) => (part ? part[0]!.toUpperCase() + part.slice(1) : part))
    .join(" ");
}

/** Map stored skill slugs to display names using the skills table when present. */
export async function skillNames(slugs: string[]): Promise<string[]> {
  if (slugs.length === 0) return [];
  const placeholders = slugs.map(() => "?").join(",");
  const rows = await all<{ slug: string; name: string }>(
    `SELECT slug, name FROM skills WHERE slug IN (${placeholders})`,
    ...slugs,
  );
  const map = new Map(rows.map((row) => [row.slug, row.name]));
  return slugs.map((slug) => map.get(slug) ?? titleize(slug));
}

export async function skillNameMap(): Promise<Map<string, string>> {
  const rows = await all<{ slug: string; name: string }>("SELECT slug, name FROM skills");
  return new Map(rows.map((r) => [r.slug, r.name]));
}
