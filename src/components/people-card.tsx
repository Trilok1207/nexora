import Link from "next/link";
import { Avatar, Badge, ButtonLink } from "@/components/ui";
import { Icon } from "@/components/icons";
import { connectAction } from "@/lib/actions/network";
import { toggleFollowAction } from "@/lib/actions/social";
import { skillNames } from "@/lib/skills";

export type PersonCardData = {
  id: string;
  name: string;
  handle: string;
  headline: string;
  location: string;
  avatar_hue: number;
  skills: string[];
  score?: number;
  reasons?: string[];
  connection_status?: string | null;
  is_following?: number;
};

export async function PeopleCard({ person, isSelf }: { person: PersonCardData; isSelf: boolean }) {
  const skills = await skillNames(person.skills);
  return (
    <article className="panel panel-hover p-4">
      <div className="flex items-start gap-3">
        <Link href={`/u/${person.handle}`}>
          <Avatar name={person.name} hue={person.avatar_hue} size={42} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/u/${person.handle}`} className="truncate text-[14px] font-medium text-white hover:text-violet-200">
              {person.name}
            </Link>
            {person.connection_status === "accepted" ? <Badge tone="green">Connected</Badge> : null}
            {person.connection_status === "pending" ? <Badge tone="amber">Request sent</Badge> : null}
            {typeof person.score === "number" ? (
              <span className="ml-auto rounded-md bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-violet-300">
                {person.score}% fit
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-mist-400">{person.headline}</p>
          {person.location ? (
            <p className="mt-1 flex items-center gap-1 text-[11px] text-mist-500">
              <Icon name="globe" size={11} />
              {person.location}
            </p>
          ) : null}
        </div>
      </div>

      {person.skills.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {skills.slice(0, 5).map((skill) => (
            <li key={skill} className="chip">
              {skill}
            </li>
          ))}
        </ul>
      ) : null}

      {person.reasons && person.reasons.length > 0 ? (
        <div className="mt-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
          <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-mist-500">Why this match</p>
          <ul className="mt-1 space-y-0.5">
            {person.reasons.slice(0, 2).map((reason) => (
              <li key={reason} className="text-[11.5px] text-mist-300">
                · {reason}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {!isSelf ? (
        <div className="mt-3 flex items-center gap-2">
          {person.connection_status === "accepted" ? (
            <ButtonLink href={`/u/${person.handle}`} size="sm" variant="secondary" className="flex-1">
              View profile
            </ButtonLink>
          ) : person.connection_status === "pending" ? (
            <span className="flex-1 rounded-lg border border-white/10 px-3 py-1.5 text-center text-[12px] text-mist-400">
              Request pending
            </span>
          ) : (
            <form action={connectAction} className="flex-1">
              <input type="hidden" name="targetId" value={person.id} />
              <button
                type="submit"
                className="w-full rounded-lg border border-violet-500/40 bg-violet-500/10 px-3 py-1.5 text-[12px] font-medium text-violet-200 transition hover:bg-violet-500/20"
              >
                Connect
              </button>
            </form>
          )}
          <form action={toggleFollowAction}>
            <input type="hidden" name="targetId" value={person.id} />
            <button
              type="submit"
              aria-label={person.is_following ? `Unfollow ${person.name}` : `Follow ${person.name}`}
              className={`rounded-lg border px-2.5 py-1.5 text-[12px] transition ${
                person.is_following
                  ? "border-white/10 text-mist-300 hover:bg-white/[0.06]"
                  : "border-white/10 text-mist-400 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              <Icon name="users" size={14} />
            </button>
          </form>
          <Link
            href={`/u/${person.handle}`}
            aria-label={`Open ${person.name}'s profile`}
            className="rounded-lg border border-white/10 p-1.5 text-mist-400 transition hover:bg-white/[0.06] hover:text-white"
          >
            <Icon name="arrowRight" size={14} />
          </Link>
        </div>
      ) : null}
    </article>
  );
}
