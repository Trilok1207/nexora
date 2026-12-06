import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { publishableOrganisations } from "@/lib/permissions";
import { OpportunityForm } from "@/components/forms";
import { Card } from "@/components/ui";

export const metadata = { title: "Publish an opportunity" };

export default async function NewOpportunityPage() {
  const user = await requireUser("/app/opportunities/new");
  const organisations = await publishableOrganisations(user);

  if (organisations.length === 0) {
    redirect("/app/organisations?need=publish");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Publish an opportunity</h1>
        <p className="mt-1 text-[13.5px] text-mist-400">
          Be specific about the work and the evaluation process. Required skills drive explainable matching
          for every applicant.
        </p>
      </header>
      <Card>
        <OpportunityForm organisations={organisations.map((org) => ({ id: org.id, name: org.name, role: org.role }))} />
      </Card>
    </div>
  );
}
