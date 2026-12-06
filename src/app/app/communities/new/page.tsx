import { requireUser } from "@/lib/auth";
import { CommunityForm } from "@/components/forms";
import { Card } from "@/components/ui";

export const metadata = { title: "Create a community" };

export default async function NewCommunityPage() {
  await requireUser("/app/communities/new");
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Create a community</h1>
        <p className="mt-1 text-[13.5px] text-mist-400">
          Communities are for a specific practice, not a general audience. Name the problem being discussed.
        </p>
      </header>
      <Card>
        <CommunityForm />
      </Card>
    </div>
  );
}
