import type { PlanId } from "@/lib/plans";

const PAID_PLANS: PlanId[] = ["pro", "ai_premium", "recruiter", "enterprise"];

export function canPublishCheckout(plan: string): plan is PlanId {
  return PAID_PLANS.includes(plan as PlanId);
}
