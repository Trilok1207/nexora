import { requireUser } from "@/lib/auth";
import { ProjectForm } from "@/components/forms";
import { Card } from "@/components/ui";

export const metadata = { title: "New project" };

export default async function NewProjectPage() {
  await requireUser("/app/projects/new");
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Create a project</h1>
        <p className="mt-1 text-[13.5px] text-mist-400">
          Projects hold tasks, milestones and a team. Private projects are visible only to members.
        </p>
      </header>
      <Card>
        <ProjectForm />
      </Card>
    </div>
  );
}
