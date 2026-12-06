/**
 * Demo seed data. Everything here is illustrative content for evaluation only —
 * companies, people and posts are fictional. Seeded members can sign in with the
 * demo password printed at the end (documented in README.md).
 */
import { randomBytes, scryptSync } from "node:crypto";
import { closeDb, run, scalar, tx } from "./db.mjs";

const PASSWORD = "NexoraDemo123";

function hash(password) {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString("base64url")}$${derived.toString("base64url")}`;
}

const now = Date.now();
const iso = (daysAgo, hoursAgo = 0) =>
  new Date(now - daysAgo * 86400000 - hoursAgo * 3600000).toISOString();

const existing = Number((await scalar("SELECT COUNT(*) AS n FROM users")) ?? 0);
if (existing > 0) {
  console.log(`Seed skipped: ${existing} user(s) already present. Use a fresh database to reseed.`);
  await closeDb();
  process.exit(0);
}

// Inserts are queued in declaration order and written in one transaction, so
// the file keeps reading top-to-bottom while foreign keys stay satisfied.
const pending = [];
const insert = (table, row) => {
  pending.push([table, row]);
};

async function flush() {
  await tx(async () => {
    for (const [table, row] of pending) {
      const keys = Object.keys(row);
      const placeholders = keys.map(() => "?").join(", ");
      await run(
        `INSERT INTO ${table} (${keys.join(", ")}) VALUES (${placeholders})`,
        ...keys.map((key) => row[key]),
      );
    }
  });
  pending.length = 0;
}

const agents = [
  ["personal_assistant", "Personal Assistant", "Orchestrates the other agents and answers questions about your workspace.", "knowledge", 0],
  ["identity", "Identity Agent", "Reviews profile clarity, positioning and evidence gaps.", "identity", 0],
  ["skill_intelligence", "Skill Intelligence Agent", "Maps skills to evidence and identifies verification paths.", "identity", 0],
  ["networking", "Networking Agent", "Explains people recommendations and drafts outreach.", "discovery", 1],
  ["opportunity", "Opportunity Agent", "Interprets opportunity fit and application strategy.", "opportunity", 1],
  ["matching", "Matching Agent", "Explains capability-graph matches and team composition.", "discovery", 0],
  ["research", "Research Agent", "Structures research questions and source-backed summaries.", "knowledge", 0],
  ["collaboration", "Collaboration Agent", "Turns goals into projects, milestones and role assignments.", "creation", 0],
  ["career", "Career Agent", "Builds career roadmaps and interview preparation plans.", "opportunity", 0],
  ["content", "Content Agent", "Drafts posts and knowledge entries in the member's voice.", "creation", 1],
  ["trust_safety", "Trust & Safety Agent", "Explains moderation policy and reporting outcomes.", "safety", 0],
  ["enterprise", "Enterprise Agent", "Answers organisation questions within the member's permissions.", "enterprise", 0],
];
for (const [slug, name, description, capability, approval] of agents) {
  insert("ai_agents", {
    slug,
    name,
    description,
    capability,
    requires_approval: approval,
  });
}

const skills = [
  ["typescript", "TypeScript", "Engineering"],
  ["javascript", "JavaScript", "Engineering"],
  ["react", "React", "Engineering"],
  ["nextjs", "Next.js", "Engineering"],
  ["nodejs", "Node.js", "Engineering"],
  ["python", "Python", "Engineering"],
  ["rust", "Rust", "Engineering"],
  ["postgresql", "PostgreSQL", "Data"],
  ["sql", "SQL", "Data"],
  ["redis", "Redis", "Data"],
  ["docker", "Docker", "Platform"],
  ["kubernetes", "Kubernetes", "Platform"],
  ["aws", "AWS", "Platform"],
  ["mlops", "MLOps", "AI"],
  ["pytorch", "PyTorch", "AI"],
  ["rag", "Retrieval-Augmented Generation", "AI"],
  ["nlp", "Natural Language Processing", "AI"],
  ["statistics", "Statistics", "Data"],
  ["figma", "Figma", "Design"],
  ["design-systems", "Design Systems", "Design"],
  ["ux-research", "UX Research", "Design"],
  ["product-strategy", "Product Strategy", "Product"],
  ["growth", "Growth", "Business"],
  ["fundraising", "Fundraising", "Business"],
  ["talent", "Talent Acquisition", "People"],
  ["climate", "Climate Science", "Science"],
  ["gis", "Geospatial Analysis", "Science"],
  ["systems-design", "Distributed Systems", "Engineering"],
  ["wasm", "WebAssembly", "Engineering"],
  ["public-speaking", "Public Speaking", "Communication"],
  ["technical-writing", "Technical Writing", "Communication"],
  ["mentorship", "Mentorship", "People"],
];
for (const [slug, name, category] of skills) {
  insert("skills", { id: `skl_${slug}`, slug, name, category });
}

const users = [
  {
    id: "usr_aarav",
    name: "Aarav Mehta",
    email: "aarav@nexora.demo",
    handle: "aarav",
    role: "admin",
    plan: "ai_premium",
    headline: "Full-stack engineer building evidence-first products",
    bio: "I build product-grade web platforms with TypeScript and Postgres. Previously shipped developer tooling used by 40k engineers. Currently exploring retrieval systems and explainable matching.",
    location: "Bengaluru, India",
    website: "https://example.com/aarav",
    avatar_hue: 262,
    open_to: "Senior engineering roles · technical co-founder conversations",
  },
  {
    id: "usr_lena",
    name: "Lena Fischer",
    email: "lena@nexora.demo",
    handle: "lena",
    role: "member",
    plan: "pro",
    headline: "Product designer · design systems & complex interfaces",
    bio: "Designing dense, accessible enterprise tools. I care about typography, keyboard flows and shipping the design system, not just the mockup.",
    location: "Berlin, Germany",
    avatar_hue: 318,
    open_to: "Design system leadership · contract work",
  },
  {
    id: "usr_diego",
    name: "Diego Santos",
    email: "diego@nexora.demo",
    handle: "diego",
    role: "member",
    plan: "ai_premium",
    headline: "ML engineer · retrieval, evaluation and production inference",
    bio: "I build RAG pipelines that survive contact with real users. Focus on evaluation harnesses, latency budgets and cost per answer.",
    location: "Lisbon, Portugal",
    avatar_hue: 196,
    open_to: "Staff ML roles · applied research collaborations",
  },
  {
    id: "usr_priya",
    name: "Priya Raghavan",
    email: "priya@nexora.demo",
    handle: "priya",
    role: "org_admin",
    plan: "enterprise",
    headline: "Research scientist · NLP and measurement",
    bio: "I study how language models fail on low-resource languages, and build measurement tools that make those failures visible.",
    location: "Chennai, India",
    avatar_hue: 34,
    open_to: "Research collaborations · fellowship mentorship",
  },
  {
    id: "usr_kwame",
    name: "Kwame Osei",
    email: "kwame@nexora.demo",
    handle: "kwame",
    role: "org_admin",
    plan: "pro",
    headline: "Founder · climate logistics",
    bio: "Building routing infrastructure for informal transport networks. Two years of field operations across West Africa.",
    location: "Accra, Ghana",
    avatar_hue: 142,
    open_to: "Technical co-founder · seed investors",
  },
  {
    id: "usr_sofia",
    name: "Sofia Rossi",
    email: "sofia@nexora.demo",
    handle: "sofia",
    role: "recruiter",
    plan: "recruiter",
    headline: "Talent lead at Northwind Labs",
    bio: "Hiring engineers who can reason about systems and communicate trade-offs. I publish structured, salary-transparent roles.",
    location: "Milan, Italy",
    avatar_hue: 22,
    open_to: "Talent partnerships",
  },
  {
    id: "usr_yuki",
    name: "Yuki Tanaka",
    email: "yuki@nexora.demo",
    handle: "yuki",
    role: "member",
    plan: "free",
    headline: "Systems engineer · WASM, Rust, edge runtimes",
    bio: "I make small binaries do large things. Contributor to two WebAssembly runtimes and a very stubborn profiler.",
    location: "Tokyo, Japan",
    avatar_hue: 210,
    open_to: "Open source collaborations",
  },
  {
    id: "usr_maya",
    name: "Maya Chen",
    email: "maya@nexora.demo",
    handle: "maya",
    role: "member",
    plan: "pro",
    headline: "Climate researcher · geospatial data",
    bio: "Turning satellite and sensor data into decisions cities can actually use. Currently mapping urban heat islands.",
    location: "Singapore",
    avatar_hue: 168,
    open_to: "Research roles · climate tech advisory",
  },
];

for (const user of users) {
  insert("users", {
    id: user.id,
    email: user.email,
    password_hash: hash(PASSWORD),
    name: user.name,
    handle: user.handle,
    role: user.role,
    plan: user.plan,
    email_verified_at: iso(30),
    headline: user.headline,
    bio: user.bio,
    location: user.location,
    website: user.website ?? "",
    avatar_hue: user.avatar_hue,
    visibility: "public",
    open_to: user.open_to,
    created_at: iso(30),
  });
  insert("consents", { user_id: user.id, kind: "terms", granted: 1, updated_at: iso(30) });
  insert("consents", { user_id: user.id, kind: "analytics", granted: 0, updated_at: iso(30) });
  insert("subscriptions", {
    id: `sub_${user.id}`,
    user_id: user.id,
    plan: user.plan,
    status: "active",
    provider: user.plan === "free" ? "none" : "seed",
    created_at: iso(30),
    updated_at: iso(30),
  });
}

const userSkills = [
  ["usr_aarav", "typescript", 5, "https://github.com/example/nexora", "Primary language across four shipped products."],
  ["usr_aarav", "react", 5, "https://github.com/example/nexora", ""],
  ["usr_aarav", "nextjs", 4, "", ""],
  ["usr_aarav", "nodejs", 4, "", ""],
  ["usr_aarav", "postgresql", 4, "", "Owned schema design and query performance for a multi-tenant SaaS."],
  ["usr_aarav", "aws", 3, "", ""],
  ["usr_aarav", "systems-design", 3, "", ""],
  ["usr_lena", "figma", 5, "", ""],
  ["usr_lena", "design-systems", 5, "https://example.com/lumen", "Maintains Lumen, an open design system with 60 components."],
  ["usr_lena", "ux-research", 4, "", ""],
  ["usr_lena", "product-strategy", 3, "", ""],
  ["usr_lena", "technical-writing", 3, "", ""],
  ["usr_diego", "python", 5, "", ""],
  ["usr_diego", "pytorch", 4, "", ""],
  ["usr_diego", "rag", 5, "https://example.com/atlas", "Built the Atlas retrieval engine; 12k documents, 92% answer grounding."],
  ["usr_diego", "mlops", 4, "", ""],
  ["usr_diego", "postgresql", 4, "", ""],
  ["usr_diego", "docker", 4, "", ""],
  ["usr_priya", "python", 5, "", ""],
  ["usr_priya", "nlp", 5, "https://example.com/lowresource", "Published two peer-reviewed evaluations of multilingual models."],
  ["usr_priya", "statistics", 5, "", ""],
  ["usr_priya", "technical-writing", 4, "", ""],
  ["usr_priya", "mentorship", 4, "", ""],
  ["usr_kwame", "growth", 4, "", ""],
  ["usr_kwame", "fundraising", 3, "", ""],
  ["usr_kwame", "product-strategy", 4, "", ""],
  ["usr_kwame", "public-speaking", 4, "", ""],
  ["usr_sofia", "talent", 5, "", ""],
  ["usr_sofia", "ux-research", 2, "", ""],
  ["usr_sofia", "technical-writing", 3, "", ""],
  ["usr_yuki", "rust", 5, "https://example.com/wasm-runtime", "Core contributor to a WebAssembly runtime."],
  ["usr_yuki", "wasm", 5, "", ""],
  ["usr_yuki", "systems-design", 4, "", ""],
  ["usr_yuki", "docker", 3, "", ""],
  ["usr_maya", "climate", 5, "https://example.com/heat-map", "Urban heat island atlas covering 14 cities."],
  ["usr_maya", "gis", 5, "", ""],
  ["usr_maya", "python", 4, "", ""],
  ["usr_maya", "statistics", 3, "", ""],
  ["usr_maya", "technical-writing", 4, "", ""],
];
for (const [userId, slug, level, evidenceUrl, note] of userSkills) {
  insert("user_skills", {
    id: `usk_${userId}_${slug}`,
    user_id: userId,
    skill_id: `skl_${slug}`,
    level,
    evidence_url: evidenceUrl,
    evidence_note: note,
    verified_at: evidenceUrl ? iso(12) : null,
    created_at: iso(20),
  });
}

const experiences = [
  ["usr_aarav", "Senior Software Engineer", "Fable Systems", "2021", "Present", "Led the platform team; shipped a multi-tenant permissions model and cut p95 latency by 38%."],
  ["usr_aarav", "Software Engineer", "Kite Labs", "2018", "2021", "Built developer tooling adopted by 40k engineers."],
  ["usr_lena", "Staff Product Designer", "Northwind Labs", "2020", "Present", "Owns the Lumen design system across six product surfaces."],
  ["usr_lena", "Product Designer", "Studio Nord", "2017", "2020", "Designed data-heavy dashboards for logistics customers."],
  ["usr_diego", "ML Engineer", "Atlas AI", "2021", "Present", "Owns retrieval quality and evaluation for a production RAG platform."],
  ["usr_priya", "Research Scientist", "Helix Institute", "2019", "Present", "Leads multilingual evaluation; three publications, two datasets released."],
  ["usr_kwame", "Founder & CEO", "Sankofa Mobility", "2022", "Present", "Field operations across three cities; 120k routes mapped."],
  ["usr_yuki", "Systems Engineer", "Kumo Runtime", "2019", "Present", "Runtime performance, memory safety and WebAssembly tooling."],
  ["usr_maya", "Climate Data Lead", "Urban Futures Lab", "2020", "Present", "Urban heat modelling and open data partnerships."],
];
for (const [userId, title, org, start, end, description] of experiences) {
  insert("experiences", {
    id: `exp_${userId}_${title.slice(0, 8).replace(/\s/g, "")}`,
    user_id: userId,
    title,
    organization: org,
    start_date: start,
    end_date: end,
    description,
    created_at: iso(20),
  });
}

const educations = [
  ["usr_aarav", "IIT Bombay", "B.Tech", "Computer Science", "2014", "2018"],
  ["usr_lena", "UdK Berlin", "BA", "Communication Design", "2012", "2016"],
  ["usr_diego", "Instituto Superior Técnico", "MSc", "Data Science", "2017", "2019"],
  ["usr_priya", "IIT Madras", "PhD", "Computational Linguistics", "2015", "2019"],
  ["usr_maya", "NUS", "MSc", "Environmental Science", "2016", "2018"],
];
for (const [userId, school, degree, field, start, end] of educations) {
  insert("educations", {
    id: `edu_${userId}`,
    user_id: userId,
    school,
    degree,
    field,
    start_year: start,
    end_year: end,
    created_at: iso(20),
  });
}

const organizations = [
  ["org_northwind", "northwind-labs", "Northwind Labs", "Product engineering studio building climate and logistics infrastructure. Remote-first across Europe.", "https://example.com/northwind", "Software", "50-200", "usr_sofia"],
  ["org_helix", "helix-institute", "Helix Institute", "Independent research institute focused on measurement, language and public-interest AI.", "https://example.com/helix", "Research", "10-50", "usr_priya"],
  ["org_sankofa", "sankofa-mobility", "Sankofa Mobility", "Routing and payments infrastructure for informal transport networks.", "https://example.com/sankofa", "Mobility", "1-10", "usr_kwame"],
];
for (const [id, slug, name, description, website, industry, size, owner] of organizations) {
  insert("organizations", {
    id,
    slug,
    name,
    description,
    website,
    industry,
    size,
    verified_at: iso(10),
    owner_id: owner,
    created_at: iso(25),
  });
}
const orgMembers = [
  ["org_northwind", "usr_sofia", "owner"],
  ["org_northwind", "usr_lena", "admin"],
  ["org_northwind", "usr_diego", "member"],
  ["org_helix", "usr_priya", "owner"],
  ["org_helix", "usr_maya", "member"],
  ["org_sankofa", "usr_kwame", "owner"],
  ["org_sankofa", "usr_aarav", "member"],
];
for (const [orgId, userId, role] of orgMembers) {
  insert("organization_members", { organization_id: orgId, user_id: userId, role, created_at: iso(25) });
}

const projects = [
  {
    id: "prj_atlas",
    slug: "atlas-rag-engine",
    owner: "usr_diego",
    name: "Atlas RAG Engine",
    summary: "A retrieval engine that cites its sources and refuses to guess.",
    description:
      "Atlas indexes mixed document corpora, scores retrieval quality against a golden set, and returns grounded answers with inline citations. The next milestone is a streaming evaluation dashboard so teams can see regressions before they reach users.",
    status: "active",
    stage: "beta",
    members: [
      ["usr_diego", "owner"],
      ["usr_aarav", "contributor"],
      ["usr_priya", "advisor"],
    ],
    tasks: [
      ["Build citation coverage metric", "done", "usr_diego"],
      ["Streaming evaluation dashboard", "in_progress", "usr_aarav"],
      ["Golden-set expansion for multilingual docs", "todo", "usr_priya"],
    ],
  },
  {
    id: "prj_lumen",
    slug: "lumen-design-system",
    owner: "usr_lena",
    name: "Lumen Design System",
    summary: "Accessible components for dense enterprise interfaces.",
    description:
      "Lumen is a 60-component design system with keyboard-first navigation, motion tokens and dark-mode parity. We need an accessibility auditor and a documentation engineer to reach v2.",
    status: "active",
    stage: "v1.4",
    members: [
      ["usr_lena", "owner"],
      ["usr_yuki", "contributor"],
    ],
    tasks: [
      ["Contrast audit across dark themes", "in_progress", "usr_lena"],
      ["Keyboard flow tests for data grids", "todo", "usr_yuki"],
      ["Migration guide for v2 tokens", "todo", ""],
    ],
  },
  {
    id: "prj_gridwatch",
    slug: "gridwatch",
    owner: "usr_maya",
    name: "GridWatch",
    summary: "Open urban heat intelligence for city planners.",
    description:
      "GridWatch combines satellite thermal bands with street-level sensor data to produce block-level heat risk maps. Piloting with two municipal governments next quarter.",
    status: "forming",
    stage: "pilot",
    members: [
      ["usr_maya", "owner"],
      ["usr_kwame", "contributor"],
    ],
    tasks: [
      ["Publish open data schema", "done", "usr_maya"],
      ["Sensor calibration protocol", "in_progress", "usr_maya"],
      ["Municipal onboarding pack", "todo", "usr_kwame"],
    ],
  },
];
for (const project of projects) {
  insert("projects", {
    id: project.id,
    slug: project.slug,
    owner_id: project.owner,
    organization_id: null,
    name: project.name,
    summary: project.summary,
    description: project.description,
    visibility: "public",
    status: project.status,
    stage: project.stage,
    created_at: iso(18),
    updated_at: iso(2),
  });
  for (const [userId, role] of project.members) {
    insert("project_members", {
      project_id: project.id,
      user_id: userId,
      role,
      status: "accepted",
      created_at: iso(16),
    });
  }
  let position = 0;
  for (const [title, status, assignee] of project.tasks) {
    insert("project_tasks", {
      id: `tsk_${project.id}_${position}`,
      project_id: project.id,
      title,
      status,
      assignee_id: assignee || null,
      due_date: "",
      position: position++,
      created_at: iso(10),
    });
  }
}

const connections = [
  ["usr_aarav", "usr_diego", "accepted"],
  ["usr_aarav", "usr_lena", "accepted"],
  ["usr_aarav", "usr_priya", "accepted"],
  ["usr_aarav", "usr_yuki", "accepted"],
  ["usr_lena", "usr_sofia", "accepted"],
  ["usr_diego", "usr_priya", "accepted"],
  ["usr_maya", "usr_priya", "accepted"],
  ["usr_kwame", "usr_maya", "pending"],
];
for (const [requester, addressee, status] of connections) {
  insert("connections", {
    id: `con_${requester}_${addressee}`,
    requester_id: requester,
    addressee_id: addressee,
    status,
    created_at: iso(9),
    updated_at: iso(5),
  });
}
const follows = [
  ["usr_aarav", "usr_lena"],
  ["usr_aarav", "usr_diego"],
  ["usr_lena", "usr_diego"],
  ["usr_yuki", "usr_diego"],
  ["usr_maya", "usr_priya"],
];
for (const [follower, following] of follows) {
  insert("follows", { follower_id: follower, following_id: following, created_at: iso(8) });
}

const communities = [
  ["cmt_ai", "ai-systems-guild", "AI Systems Guild", "Retrieval, evaluation and production inference", "A working group for people who ship AI systems and care about grounding, latency and cost.", "usr_diego"],
  ["cmt_climate", "climate-tech-builders", "Climate Tech Builders", "Data, hardware and policy for a livable planet", "Field notes from climate founders, researchers and municipal partners.", "usr_maya"],
  ["cmt_design", "design-systems", "Design Systems", "Tokens, accessibility and component governance", "For designers and engineers who maintain the thing everyone else builds on.", "usr_lena"],
  ["cmt_oss", "open-source-maintainers", "Open Source Maintainers", "Sustaining the commons", "Maintainer burnout, funding models and review culture.", "usr_yuki"],
  ["cmt_careers", "career-transitions", "Career Transitions", "Evidence-based career moves", "Structured advice for switching domains without inventing experience.", "usr_priya"],
];
for (const [id, slug, name, tagline, description, owner] of communities) {
  insert("communities", {
    id,
    slug,
    name,
    tagline,
    description,
    visibility: "public",
    owner_id: owner,
    created_at: iso(22),
  });
}
const communityMembers = [
  ["cmt_ai", "usr_diego", "owner"],
  ["cmt_ai", "usr_aarav", "moderator"],
  ["cmt_ai", "usr_priya", "member"],
  ["cmt_ai", "usr_yuki", "member"],
  ["cmt_climate", "usr_maya", "owner"],
  ["cmt_climate", "usr_kwame", "member"],
  ["cmt_climate", "usr_aarav", "member"],
  ["cmt_design", "usr_lena", "owner"],
  ["cmt_design", "usr_aarav", "member"],
  ["cmt_oss", "usr_yuki", "owner"],
  ["cmt_oss", "usr_diego", "member"],
  ["cmt_careers", "usr_priya", "owner"],
  ["cmt_careers", "usr_aarav", "member"],
  ["cmt_careers", "usr_lena", "member"],
];
for (const [communityId, userId, role] of communityMembers) {
  insert("community_members", {
    community_id: communityId,
    user_id: userId,
    role,
    created_at: iso(20),
  });
}

const posts = [
  {
    id: "pst_grounding",
    author: "usr_diego",
    community: "cmt_ai",
    kind: "insight",
    title: "Grounding is a product problem, not a prompt problem",
    body: "We cut unsupported answers from 18% to 4% in six weeks. Nothing in the prompt changed. What changed:\n\n1. Retrieval returned passages, not documents.\n2. Every answer had to cite a passage id.\n3. The UI showed citation coverage next to the answer.\n\nThe last one mattered most. When the interface made uncertainty visible, users trusted the confident answers more.",
    days: 1,
    sources: [
      ["Atlas evaluation notes (internal)", "https://example.com/atlas-eval"],
      ["Retrieval evaluation methodology", "https://example.com/retrieval-method"],
    ],
    reactions: ["usr_aarav", "usr_priya", "usr_yuki"],
    comments: [
      ["usr_aarav", "The UI point is underrated. We shipped the same metric internally and review time dropped by a third."],
      ["usr_priya", "Curious how coverage behaves on multilingual corpora — we see chunk boundaries break citations."],
    ],
  },
  {
    id: "pst_hiring",
    author: "usr_sofia",
    community: null,
    kind: "text",
    title: "",
    body: "We just published two roles with full salary bands and the actual evaluation rubric. If a job description cannot survive that level of transparency, it is probably not a job you want.",
    days: 0,
    sources: [],
    reactions: ["usr_lena", "usr_aarav"],
    comments: [["usr_lena", "Rubrics make interviews calmer for everyone. Happy to review yours."]],
  },
  {
    id: "pst_tokens",
    author: "usr_lena",
    community: "cmt_design",
    kind: "question",
    title: "How do you govern design tokens across four product teams?",
    body: "We have a shared token set but each team forks it locally, and dark-mode drift is constant. What has actually worked for you: a published package, a lint rule, or a weekly review? Looking for mechanisms, not principles.",
    days: 2,
    sources: [],
    reactions: ["usr_aarav", "usr_yuki"],
    comments: [
      ["usr_yuki", "Package plus a CI check that fails on hardcoded colours. Boring, effective."],
      ["usr_aarav", "We did a codemod once and then a lint rule. The codemod was the unlock."],
    ],
  },
  {
    id: "pst_heat",
    author: "usr_maya",
    community: "cmt_climate",
    kind: "insight",
    title: "What 14 cities taught us about urban heat data",
    body: "Street-level sensors disagree with satellite thermal bands more than we expected — up to 6°C in dense canopy areas. The disagreement is the useful signal: it tells you where the models were trained on the wrong surface.\n\nWe are publishing the calibration protocol so other cities can reproduce it.",
    days: 3,
    sources: [["GridWatch open data schema", "https://example.com/gridwatch"]],
    reactions: ["usr_priya", "usr_kwame", "usr_aarav"],
    comments: [["usr_kwame", "Would love to test this against our route-level sensor data in Accra."]],
  },
  {
    id: "pst_wasm",
    author: "usr_yuki",
    community: "cmt_oss",
    kind: "text",
    title: "",
    body: "Spent three evenings on a 2ms improvement in our WASM cold start. Wrote it up, and two maintainers immediately found a better approach. This is the whole argument for working in public.",
    days: 4,
    sources: [],
    reactions: ["usr_diego", "usr_aarav"],
    comments: [],
  },
  {
    id: "pst_career",
    author: "usr_priya",
    community: "cmt_careers",
    kind: "insight",
    title: "A 90-day plan for moving into applied research",
    body: "The transition is not about reading more papers. It is about producing artefacts someone can evaluate:\n\n• Week 1–3: reproduce a known result end to end.\n• Week 4–8: run a small, honest experiment with a baseline.\n• Week 9–12: write it up with limitations and share it publicly.\n\nOne artefact beats five certificates.",
    days: 5,
    sources: [["Reproduction checklist", "https://example.com/repro"]],
    reactions: ["usr_maya", "usr_aarav", "usr_lena", "usr_kwame"],
    comments: [["usr_maya", "The baseline point is where most of my mentees get stuck."]],
  },
  {
    id: "pst_build",
    author: "usr_aarav",
    community: null,
    kind: "text",
    title: "",
    body: "NEXORA crossed 500 evidence links this week. Every one of them points at something a person actually shipped. That number means more to me than a follower count ever did.",
    days: 6,
    sources: [],
    reactions: ["usr_diego", "usr_lena", "usr_priya"],
    comments: [],
  },
];
for (const post of posts) {
  insert("posts", {
    id: post.id,
    author_id: post.author,
    community_id: post.community,
    kind: post.kind,
    title: post.title,
    body: post.body,
    link_url: "",
    media_url: "",
    created_at: iso(post.days, post.days === 0 ? 3 : 0),
  });
  post.sources.forEach(([title, url], index) => {
    insert("post_sources", { id: `src_${post.id}_${index}`, post_id: post.id, title, url });
  });
  post.reactions.forEach((userId) => {
    insert("reactions", { post_id: post.id, user_id: userId, kind: "like", created_at: iso(post.days) });
  });
  post.comments.forEach(([userId, body], index) => {
    insert("comments", {
      id: `cmt_${post.id}_${index}`,
      post_id: post.id,
      author_id: userId,
      body,
      created_at: iso(post.days, 1),
    });
  });
}
insert("bookmarks", { post_id: "pst_grounding", user_id: "usr_aarav", created_at: iso(1) });

const opportunities = [
  {
    id: "opp_ml",
    org: "org_northwind",
    postedBy: "usr_sofia",
    title: "Senior ML Engineer — Retrieval & Evaluation",
    type: "job",
    description:
      "Own retrieval quality for a production RAG platform used by municipal and research teams. You will design evaluation sets, instrument latency and cost per answer, and ship changes that hold up under real documents. We publish our interview rubric and salary band in the first call.",
    location: "Remote (Europe)",
    remote: 1,
    compensation: "€85,000 – €115,000",
    skills: ["python", "rag", "pytorch", "postgresql", "mlops"],
    days: 2,
  },
  {
    id: "opp_founding",
    org: "org_sankofa",
    postedBy: "usr_kwame",
    title: "Founding Engineer — Routing & Payments",
    type: "startup",
    description:
      "Join as the first engineering hire to build the routing engine behind informal transport networks. You will work directly with field operations, design offline-first flows, and own the stack end to end. Equity-heavy package with a small cash component.",
    location: "Accra, Ghana (hybrid)",
    remote: 0,
    compensation: "Equity + $45,000",
    skills: ["typescript", "nodejs", "postgresql", "systems-design"],
    days: 4,
  },
  {
    id: "opp_fellow",
    org: "org_helix",
    postedBy: "usr_priya",
    title: "Research Fellowship — Multilingual Evaluation",
    type: "research",
    description:
      "A six-month funded fellowship to extend our multilingual evaluation suite. You will build datasets with community partners, run reproducible baselines, and co-author a public report. Open to early-career researchers with a working portfolio.",
    location: "Chennai, India or remote",
    remote: 1,
    compensation: "₹9,00,000 stipend",
    skills: ["python", "nlp", "statistics", "technical-writing"],
    deadline: iso(-45).slice(0, 10),
    days: 6,
  },
  {
    id: "opp_design",
    org: "org_northwind",
    postedBy: "usr_sofia",
    title: "Design Systems Lead",
    type: "freelance",
    description:
      "Six-month contract to take Lumen to v2: token migration, accessibility audit and documentation that engineers actually read. You will work with two product teams and own the release process.",
    location: "Remote",
    remote: 1,
    compensation: "€600 / day",
    skills: ["design-systems", "figma", "ux-research", "technical-writing"],
    days: 8,
  },
  {
    id: "opp_sprint",
    org: null,
    postedBy: "usr_maya",
    title: "Climate Sprint — Urban Heat Hackathon",
    type: "hackathon",
    description:
      "A 48-hour sprint to turn open thermal and sensor data into a block-level heat risk map for one city. Teams of 2–4. We provide the datasets, municipal mentors and a judging rubric focused on reproducibility.",
    location: "Singapore & online",
    remote: 1,
    compensation: "Prize pool $12,000",
    skills: ["python", "gis", "climate", "statistics"],
    days: 5,
  },
  {
    id: "opp_mentor",
    org: "org_helix",
    postedBy: "usr_priya",
    title: "Mentorship — Applied Research Portfolio Review",
    type: "mentorship",
    description:
      "Four sessions over two months for engineers moving into applied research. We review artefacts, baselines and writing. Bring work in progress, not a CV.",
    location: "Remote",
    remote: 1,
    compensation: "Free",
    skills: ["mentorship", "statistics", "technical-writing"],
    days: 10,
  },
];
for (const opp of opportunities) {
  insert("opportunities", {
    id: opp.id,
    organization_id: opp.org,
    posted_by: opp.postedBy,
    title: opp.title,
    type: opp.type,
    description: opp.description,
    location: opp.location,
    remote: opp.remote,
    compensation: opp.compensation,
    skills_required: JSON.stringify(opp.skills),
    status: "open",
    deadline: opp.deadline ?? "",
    created_at: iso(opp.days),
  });
}
insert("applications", {
  id: "app_aarav_ml",
  opportunity_id: "opp_ml",
  user_id: "usr_aarav",
  status: "reviewing",
  cover_note:
    "I have shipped multi-tenant Postgres platforms and recently built a retrieval evaluation harness. Happy to walk through the trade-offs.",
  created_at: iso(3),
  updated_at: iso(1),
});

const conversations = [
  {
    id: "cnv_atlas",
    title: "",
    createdBy: "usr_diego",
    members: ["usr_diego", "usr_aarav"],
    messages: [
      ["usr_diego", "The citation coverage metric is in. Do you want to pair on the dashboard tomorrow?", 2],
      ["usr_aarav", "Yes — I have a query pattern that should keep it under 200ms. Sending a draft tonight.", 1],
      ["usr_diego", "Perfect. I will add the golden-set fixtures so we can see regressions immediately.", 0],
    ],
  },
  {
    id: "cnv_design",
    title: "",
    createdBy: "usr_lena",
    members: ["usr_lena", "usr_aarav"],
    messages: [["usr_lena", "Could you sanity-check the keyboard flow for the new command palette?", 3]],
  },
];
for (const conversation of conversations) {
  insert("conversations", {
    id: conversation.id,
    title: conversation.title,
    created_by: conversation.createdBy,
    kind: "direct",
    created_at: iso(4),
  });
  for (const member of conversation.members) {
    insert("conversation_members", {
      conversation_id: conversation.id,
      user_id: member,
      last_read_at: member === "usr_aarav" ? iso(0) : iso(1),
    });
  }
  conversation.messages.forEach(([sender, body, days], index) => {
    insert("messages", {
      id: `msg_${conversation.id}_${index}`,
      conversation_id: conversation.id,
      sender_id: sender,
      body,
      created_at: iso(days, 2),
    });
  });
}

const notifications = [
  ["usr_aarav", "connection", "Lena Fischer accepted your connection request.", "/u/lena", 1],
  ["usr_aarav", "application", "Northwind Labs moved your application to review.", "/app/opportunities/opp_ml", 2],
  ["usr_aarav", "match", "3 new people match your capability graph.", "/app/discover", 0],
  ["usr_aarav", "message", "Diego Santos sent you a message.", "/app/messages/cnv_atlas", 0],
];
for (const [userId, kind, body, href, read] of notifications) {
  insert("notifications", {
    id: `ntf_${userId}_${kind}`,
    user_id: userId,
    kind,
    body,
    href,
    read_at: read ? iso(0) : null,
    created_at: iso(2),
  });
}

await flush();

await run(
  `INSERT INTO audit_logs (id, actor_id, action, target_type, target_id, meta)
   VALUES (?, ?, 'seed.loaded', 'system', '', ?)`,
  "aud_seed",
  null,
  JSON.stringify({ users: users.length, posts: posts.length }),
);

console.log("Seed complete.");
console.log(`  ${users.length} members, ${posts.length} posts, ${opportunities.length} opportunities`);
console.log(`  Sign in with any seeded email and password: ${PASSWORD}`);
console.log("  Admin console: aarav@nexora.demo (role: admin)");
await closeDb();
