import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { organisationsFor } from "@/lib/permissions";
import { OrganisationForm } from "@/components/forms";
import { respondOrganisationInviteAction } from "@/lib/actions/organisation";
import { Alert, Badge, ButtonLink, Card } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata = { title: "Organisations" };

export default async function OrganisationsPage({
  searchParams,
}: {
  searchParams: Promise<{ need?: string }>;
}) {
  const user = await requireUser("/app/organisations");
  const { need } = await searchParams;
  const memberships = await organisationsFor(user.id);
  const invitations = memberships.filter((membership) => membership.status === "invited");
  const organisations = memberships.filter((membership) => membership.status === "active");

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Organisations</h1>
        <p className="mt-1 max-w-2xl text-[13.5px] text-mist-400">
          Organisation workspaces hold roles, opportunity publishing and analytics. Membership is explicit and
          every permission is checked server-side.
        </p>
      </header>

      {need === "publish" ? (
        <Alert tone="warning" title="Publishing requires organisation access">
          You need a recruiter or organisation-admin role. Create an organisation below, or ask an existing
          organisation to invite you as a recruiter.
        </Alert>
      ) : null}

      {invitations.length > 0 ? (
        <section>
          <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.16em] text-mist-500">
            Invitations
          </h2>
          <ul className="space-y-3">
            {invitations.map((invitation) => (
              <li key={invitation.id} className="panel flex flex-wrap items-center gap-3 p-4">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-300 ring-1 ring-amber-500/20">
                  <Icon name="building" size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-medium text-white">{invitation.name}</p>
                  <p className="text-[11.5px] text-mist-500">
                    Invited as {invitation.role} · access starts when you accept
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <form action={respondOrganisationInviteAction}>
                    <input type="hidden" name="organizationId" value={invitation.id} />
                    <input type="hidden" name="decision" value="accepted" />
                    <button
                      type="submit"
                      className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11.5px] text-emerald-200 hover:bg-emerald-500/20"
                    >
                      Accept
                    </button>
                  </form>
                  <form action={respondOrganisationInviteAction}>
                    <input type="hidden" name="organizationId" value={invitation.id} />
                    <input type="hidden" name="decision" value="declined" />
                    <button
                      type="submit"
                      className="rounded-lg border border-white/10 px-2.5 py-1 text-[11.5px] text-mist-300 hover:bg-white/[0.06]"
                    >
                      Decline
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="mb-3 text-[11px] font-medium uppercase tracking-[0.16em] text-mist-500">
            Your organisations
          </h2>
          {organisations.length === 0 ? (
            <Card className="text-[13px] text-mist-400">
              You do not belong to an organisation yet. Create one to publish opportunities and manage a team.
            </Card>
          ) : (
            <ul className="space-y-3">
              {organisations.map((organisation) => (
                <li key={organisation.id} className="panel flex flex-wrap items-center gap-3 p-4">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/30 to-electric-500/20 text-white ring-1 ring-white/10">
                    <Icon name="building" size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/org/${organisation.slug}`}
                      className="text-[14px] font-medium text-white hover:text-violet-200"
                    >
                      {organisation.name}
                    </Link>
                    <p className="text-[11.5px] text-mist-500">Member access · {organisation.role}</p>
                  </div>
                  <Badge tone={organisation.role === "owner" ? "violet" : "neutral"}>
                    {organisation.role}
                  </Badge>
                  {["owner", "admin", "recruiter"].includes(organisation.role) ? (
                    <ButtonLink href="/app/opportunities/new" size="sm" variant="secondary">
                      Publish
                    </ButtonLink>
                  ) : null}
                  {["owner", "admin"].includes(organisation.role) ? (
                    <ButtonLink href={`/app/organisations/${organisation.slug}`} size="sm">
                      Manage
                    </ButtonLink>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <Card>
          <h2 className="h3">Create an organisation</h2>
          <p className="mt-1 text-[12px] text-mist-500">
            You become the owner and can invite recruiters and admins.
          </p>
          <div className="mt-4">
            <OrganisationForm />
          </div>
        </Card>
      </div>
    </div>
  );
}
