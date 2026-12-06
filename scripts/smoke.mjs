/**
 * End-to-end smoke test against a running NEXORA server.
 *
 *   npm run dev            # in one terminal
 *   npm run smoke          # in another
 *
 * Verifies real HTTP behaviour: health, public pages, auth gate, login,
 * authenticated reads, RBAC redirect, cross-origin rejection and the honest
 * "not configured" responses for AI and billing.
 */

const BASE = (process.env.SMOKE_BASE_URL || process.env.APP_URL || "http://127.0.0.1:3100").replace(/\/+$/, "");
const EMAIL = process.env.SMOKE_EMAIL || "aarav@nexora.demo";
const PASSWORD = process.env.SMOKE_PASSWORD || "NexoraDemo123";
const MEMBER_EMAIL = process.env.SMOKE_MEMBER_EMAIL || "lena@nexora.demo";
const MEMBER_PASSWORD = process.env.SMOKE_MEMBER_PASSWORD || "NexoraDemo123";
const ORIGIN = BASE;

let passed = 0;
let failed = 0;
const failures = [];

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function main() {
  console.log(`NEXORA smoke test → ${BASE}\n`);

  const health = await fetch(`${BASE}/api/v1/health`);
  const healthBody = await health.json();
  check("health returns 200", health.status === 200, `status ${health.status}`);
  check("database reachable", healthBody?.database?.reachable === true);
  check("migrations applied", (healthBody?.database?.migrations ?? 0) >= 2);

  const landing = await fetch(`${BASE}/`);
  const landingHtml = await landing.text();
  check("landing renders 200", landing.status === 200);
  check("landing contains brand", landingHtml.includes("NEXORA"));

  const guard = await fetch(`${BASE}/app`, { redirect: "manual" });
  check(
    "unauthenticated /app redirects to login",
    [302, 307].includes(guard.status) && (guard.headers.get("location") || "").includes("/login"),
    `status ${guard.status}`,
  );

  const badLogin = await fetch(`${BASE}/api/v1/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: ORIGIN },
    body: JSON.stringify({ email: EMAIL, password: "definitely-wrong-password" }),
  });
  check("wrong password rejected", badLogin.status === 401, `status ${badLogin.status}`);

  const login = await fetch(`${BASE}/api/v1/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: ORIGIN },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const loginBody = await login.json();
  check("demo login accepted", login.status === 200 && loginBody?.user?.email === EMAIL, `status ${login.status}`);
  const cookies = login.headers.getSetCookie?.() ?? [];
  const cookie = cookies.map((value) => value.split(";")[0]).join("; ");
  check("session cookie issued", cookie.includes("nexora_session"), cookie ? "cookie present" : "no cookie");

  const authHeaders = { cookie, origin: ORIGIN };

  const dashboard = await fetch(`${BASE}/app`, { headers: { cookie } });
  const dashboardHtml = await dashboard.text();
  check("authenticated dashboard renders", dashboard.status === 200, `status ${dashboard.status}`);
  check("dashboard greets member", dashboardHtml.includes("Welcome back"));

  const feed = await fetch(`${BASE}/api/v1/feed?pageSize=3`, { headers: { cookie } });
  const feedBody = await feed.json();
  check("feed API returns posts", feed.status === 200 && Array.isArray(feedBody?.posts), `status ${feed.status}`);
  check("feed is non-empty", (feedBody?.posts?.length ?? 0) > 0);

  const opportunities = await fetch(`${BASE}/api/v1/opportunities?pageSize=3`);
  const opportunitiesBody = await opportunities.json();
  check(
    "opportunities API returns open roles",
    opportunities.status === 200 && (opportunitiesBody?.total ?? 0) > 0,
    `total ${opportunitiesBody?.total}`,
  );

  const people = await fetch(`${BASE}/api/v1/people?q=python`, { headers: { cookie } });
  const peopleBody = await people.json();
  check("people search works", people.status === 200 && (peopleBody?.results?.length ?? 0) > 0);

  const crossOrigin = await fetch(`${BASE}/api/v1/ai/assistant`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: "https://evil.example" },
    body: JSON.stringify({ agent: "career", message: "hello" }),
  });
  check("cross-origin mutation rejected", crossOrigin.status === 403, `status ${crossOrigin.status}`);

  const assistant = await fetch(`${BASE}/api/v1/ai/assistant`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: ORIGIN },
    body: JSON.stringify({ agent: "career", message: "What should I focus on next?" }),
  });
  const assistantBody = await assistant.json();
  const aiConfigured = healthBody?.capabilities?.ai?.configured === true;
  if (aiConfigured) {
    check("agent responds when a provider is configured", assistant.status === 200 && Boolean(assistantBody.reply));
  } else {
    check(
      "agent fails honestly when unconfigured",
      assistant.status === 503 && assistantBody?.setupRequired === true,
      `status ${assistant.status}`,
    );
  }

  const checkout = await fetch(`${BASE}/api/v1/billing/checkout`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: ORIGIN },
    body: JSON.stringify({ plan: "pro" }),
  });
  const checkoutBody = await checkout.json();
  const billingConfigured = healthBody?.capabilities?.billing?.configured === true;
  if (billingConfigured) {
    check("checkout reaches Stripe", checkout.status === 200 && Boolean(checkoutBody.url), `status ${checkout.status}`);
  } else {
    check(
      "checkout fails honestly when unconfigured",
      checkout.status === 503 && checkoutBody?.setupRequired === true,
      `status ${checkout.status}`,
    );
  }

  const exported = await fetch(`${BASE}/api/v1/account/export`, { headers: { cookie } });
  const exportBody = await exported.json();
  check(
    "data export returns the member's account",
    exported.status === 200 && exportBody?.account?.email === EMAIL,
  );

  // A regular member must not reach the platform admin console.
  const memberLogin = await fetch(`${BASE}/api/v1/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: ORIGIN },
    body: JSON.stringify({ email: MEMBER_EMAIL, password: MEMBER_PASSWORD }),
  });
  const memberCookie = (memberLogin.headers.getSetCookie?.() ?? [])
    .map((value) => value.split(";")[0])
    .join("; ");
  const adminAsMember = await fetch(`${BASE}/admin`, {
    headers: { cookie: memberCookie },
    redirect: "manual",
  });
  check(
    "admin console blocks non-admin roles",
    [302, 307].includes(adminAsMember.status) &&
      (adminAsMember.headers.get("location") || "").includes("forbidden"),
    `status ${adminAsMember.status}`,
  );

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) {
    console.log(`\nFailures:\n- ${failures.join("\n- ")}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(`\nSmoke test could not complete: ${error.message}`);
  process.exitCode = 1;
});
