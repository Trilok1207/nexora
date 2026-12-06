export type PlanId = "free" | "pro" | "ai_premium" | "recruiter" | "enterprise";

export type Plan = {
  id: PlanId;
  name: string;
  priceLabel: string;
  cadence: string;
  tagline: string;
  audience: string;
  features: string[];
  limits: {
    aiMessagesPerDay: number;
    connections: number;
    projects: number;
    opportunityApplicationsPerMonth: number;
    talentSearch: boolean;
    orgAnalytics: boolean;
  };
  highlight?: boolean;
};

const UNLIMITED = Number.MAX_SAFE_INTEGER;

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Free",
    priceLabel: "$0",
    cadence: "forever",
    tagline: "Own a verified identity and start building your graph.",
    audience: "Students and early explorers",
    features: [
      "Professional identity with evidence-linked skills",
      "Personalised feed, connections and messaging",
      "5 opportunity matches per month",
      "10 assistant messages per day",
    ],
    limits: {
      aiMessagesPerDay: 10,
      connections: 250,
      projects: 3,
      opportunityApplicationsPerMonth: 10,
      talentSearch: false,
      orgAnalytics: false,
    },
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceLabel: "$12",
    cadence: "per month",
    tagline: "Advanced discovery, priority placement and unlimited projects.",
    audience: "Professionals and creators",
    features: [
      "Everything in Free",
      "Advanced profile analytics and profile review agent",
      "Unlimited projects and communities",
      "100 assistant messages per day",
      "Priority in complementary-team matching",
    ],
    limits: {
      aiMessagesPerDay: 100,
      connections: 5000,
      projects: UNLIMITED,
      opportunityApplicationsPerMonth: 100,
      talentSearch: false,
      orgAnalytics: false,
    },
    highlight: true,
  },
  ai_premium: {
    id: "ai_premium",
    name: "AI Premium",
    priceLabel: "$29",
    cadence: "per month",
    tagline: "The full intelligence stack: career, research and collaboration agents.",
    audience: "Operators, researchers and builders",
    features: [
      "Everything in Pro",
      "Career Agent roadmaps and interview preparation",
      "Research Agent with source-backed summaries",
      "Collaboration Agent for team formation",
      "500 assistant messages per day",
    ],
    limits: {
      aiMessagesPerDay: 500,
      connections: 20000,
      projects: UNLIMITED,
      opportunityApplicationsPerMonth: 500,
      talentSearch: false,
      orgAnalytics: false,
    },
  },
  recruiter: {
    id: "recruiter",
    name: "Recruiter",
    priceLabel: "$79",
    cadence: "per month",
    tagline: "Evidence-based talent discovery with explainable matching.",
    audience: "Talent and hiring teams",
    features: [
      "Everything in Pro",
      "Talent search across verified skills",
      "Opportunity publishing with structured pipelines",
      "Application analytics and export",
      "Explainable candidate match reports",
    ],
    limits: {
      aiMessagesPerDay: 200,
      connections: 20000,
      projects: UNLIMITED,
      opportunityApplicationsPerMonth: UNLIMITED,
      talentSearch: true,
      orgAnalytics: true,
    },
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    priceLabel: "Custom",
    cadence: "annual",
    tagline: "Organisation management, tenant isolation, security and analytics.",
    audience: "Organisations and institutions",
    features: [
      "Everything in Recruiter",
      "Organisation workspaces with role-based access",
      "SSO-ready architecture and audit exports",
      "Dedicated AI quotas and cost controls",
      "Onboarding and priority support",
    ],
    limits: {
      aiMessagesPerDay: 2000,
      connections: UNLIMITED,
      projects: UNLIMITED,
      opportunityApplicationsPerMonth: UNLIMITED,
      talentSearch: true,
      orgAnalytics: true,
    },
  },
};

export const PLAN_ORDER: PlanId[] = ["free", "pro", "ai_premium", "recruiter", "enterprise"];

export function planFor(id: string | null | undefined): Plan {
  return PLANS[(id ?? "free") as PlanId] ?? PLANS.free;
}

export function formatLimit(value: number): string {
  return value >= Number.MAX_SAFE_INTEGER ? "Unlimited" : value.toLocaleString("en-US");
}
