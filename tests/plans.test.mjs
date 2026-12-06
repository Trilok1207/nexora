import assert from "node:assert/strict";
import test from "node:test";
import { PLANS, PLAN_ORDER, formatLimit, planFor } from "../src/lib/plans.ts";

test("every plan in the public order is defined with a positive quota", () => {
  for (const id of PLAN_ORDER) {
    const plan = PLANS[id];
    assert.ok(plan, `missing plan ${id}`);
    assert.ok(plan.limits.aiMessagesPerDay >= 10, `${id} quota too low`);
    assert.ok(plan.limits.connections > 0);
    assert.ok(plan.features.length >= 4);
  }
});

test("consumer tiers increase the AI quota", () => {
  // Recruiter is a separate axis (talent search), so monotonicity is asserted
  // only within the consumer ladder rather than across every plan.
  const quotas = ["free", "pro", "ai_premium"].map((id) => PLANS[id].limits.aiMessagesPerDay);
  for (let index = 1; index < quotas.length; index += 1) {
    assert.ok(quotas[index] > quotas[index - 1], "consumer quota should increase with tier");
  }
});

test("recruiter and enterprise plans include talent search, lower tiers do not", () => {
  assert.equal(PLANS.free.limits.talentSearch, false);
  assert.equal(PLANS.pro.limits.talentSearch, false);
  assert.equal(PLANS.recruiter.limits.talentSearch, true);
  assert.equal(PLANS.enterprise.limits.talentSearch, true);
});

test("unknown plans fall back to free, never to a paid tier", () => {
  assert.equal(planFor("nonsense").id, "free");
  assert.equal(planFor(null).id, "free");
});

test("limits are formatted for humans", () => {
  assert.equal(formatLimit(Number.MAX_SAFE_INTEGER), "Unlimited");
  assert.equal(formatLimit(1500), "1,500");
});
