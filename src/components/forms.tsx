"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import type { SessionUser } from "@/lib/auth";
import type { FormState } from "@/lib/form-state";
import { createPostAction, reportContentAction } from "@/lib/actions/social";
import {
  addSkillAction,
  changePasswordAction,
  deleteAccountAction,
  updateProfileAction,
} from "@/lib/actions/account";
import { startConversationAction } from "@/lib/actions/network";
import {
  createOrganisationAction,
  inviteOrganisationMemberAction,
  updateOrganisationAction,
} from "@/lib/actions/organisation";
import { requestPlanAction } from "@/lib/actions/billing";
import {
  applyToOpportunityAction,
  createCommunityAction,
  createOpportunityAction,
  createProjectAction,
} from "@/lib/actions/work";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { Icon } from "@/components/icons";

function Submit({ label, pendingLabel, className }: { label: string; pendingLabel: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className={className}>
      {pending ? pendingLabel : label}
    </Button>
  );
}

function StateAlert({ state }: { state: FormState | null }) {
  if (!state) return null;
  if (state.error) return <Alert tone="error">{state.error}</Alert>;
  if (state.notice) return <Alert tone="success">{state.notice}</Alert>;
  return null;
}

/* ------------------------------- Post composer ---------------------------- */

export type CommunityOption = { id: string; name: string; slug: string };

export function PostComposer({
  communities,
  defaultCommunityId,
  compact,
  defaultKind = "text",
}: {
  communities: CommunityOption[];
  defaultCommunityId?: string;
  compact?: boolean;
  defaultKind?: "text" | "insight" | "question" | "link";
}) {
  const [state, formAction] = useActionState<FormState | null, FormData>(createPostAction, null);
  const [kind, setKind] = useState<"text" | "insight" | "question" | "link">(defaultKind);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="panel p-4 md:p-5">
      <div className="flex items-center gap-2">
        <div className="flex flex-wrap gap-1">
          {(
            [
              ["text", "Update"],
              ["insight", "Insight"],
              ["question", "Question"],
              ["link", "Link"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setKind(value)}
              className={`rounded-lg px-2.5 py-1 text-[12px] font-medium transition ${
                kind === value
                  ? "bg-violet-500/15 text-violet-200 ring-1 ring-violet-500/25"
                  : "text-mist-400 hover:bg-white/[0.05] hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <input type="hidden" name="kind" value={kind} />

      <div className="mt-3 space-y-3">
        {kind === "insight" ? (
          <Input name="title" placeholder="A specific, honest headline" maxLength={160} required />
        ) : null}
        <Textarea
          name="body"
          required
          minLength={2}
          maxLength={5000}
          className={compact ? "min-h-[76px]" : "min-h-[96px]"}
          placeholder={
            kind === "question"
              ? "Ask a focused question. Say what you have already tried."
              : kind === "insight"
                ? "Share what you learned, what changed and what it cost you."
                : "Share an update, a result or a question…"
          }
        />
        {kind === "insight" ? (
          <Field
            label="Sources"
            htmlFor="sources"
            hint="One per line as `Title | https://…`. Insights without a source cannot be published."
          >
            <Textarea
              id="sources"
              name="sources"
              className="min-h-[64px] font-mono text-[12px]"
              placeholder={"Evaluation notes | https://example.com/notes"}
            />
          </Field>
        ) : null}
        {kind === "link" ? (
          <Input name="linkUrl" type="url" placeholder="https://…" maxLength={500} />
        ) : null}
        {communities.length > 0 ? (
          <Select name="communityId" defaultValue={defaultCommunityId ?? ""} aria-label="Post to community">
            <option value="">Post to your network</option>
            {communities.map((community) => (
              <option key={community.id} value={community.id}>
                {community.name}
              </option>
            ))}
          </Select>
        ) : null}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-[11px] text-mist-500">
          {kind === "insight"
            ? "Evidence-first: link the source, name the limits."
            : "You can edit or delete this at any time."}
        </p>
        <Submit label="Publish" pendingLabel="Publishing…" />
      </div>

      {state?.error || state?.notice ? (
        <div className="mt-3">
          <StateAlert state={state} />
        </div>
      ) : null}
    </form>
  );
}

/* --------------------------------- Comments -------------------------------- */

export function CommentForm({ postId, path }: { postId: string; path: string }) {
  const [state, formAction] = useActionState<FormState | null, FormData>(async (prev, data) => {
    const { addCommentAction } = await import("@/lib/actions/social");
    return addCommentAction(prev, data);
  }, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="flex items-start gap-2">
      <input type="hidden" name="postId" value={postId} />
      <input type="hidden" name="path" value={path} />
      <input
        name="body"
        required
        maxLength={2000}
        placeholder="Add a comment…"
        aria-label="Add a comment"
        className="input h-9 rounded-full border-white/[0.08] bg-white/[0.03] px-3.5 text-[12.5px]"
      />
      <Button type="submit" size="sm" variant="secondary" className="h-9 shrink-0" aria-label="Post comment">
        <Icon name="send" size={14} />
      </Button>
      {state?.error ? <span className="text-[11px] text-rose-400">{state.error}</span> : null}
    </form>
  );
}

/* ---------------------------------- Report --------------------------------- */

export function ReportForm({ targetType, targetId }: { targetType: string; targetId: string }) {
  const [state, formAction] = useActionState<FormState | null, FormData>(reportContentAction, null);
  const [open, setOpen] = useState(false);

  if (state?.notice) {
    return <p className="text-[12px] text-emerald-300">{state.notice}</p>;
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full rounded-lg px-2 py-1.5 text-left text-[12px] text-mist-400 hover:bg-white/[0.06] hover:text-white"
      >
        Report content
      </button>
    );
  }

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="targetType" value={targetType} />
      <input type="hidden" name="targetId" value={targetId} />
      <textarea
        name="reason"
        required
        minLength={8}
        maxLength={1000}
        placeholder="What policy does this break?"
        className="input min-h-[70px] text-[12px]"
        aria-label="Report reason"
      />
      {state?.error ? <p className="text-[11px] text-rose-400">{state.error}</p> : null}
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="danger" className="flex-1">
          Send report
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/* ------------------------------- Opportunity ------------------------------- */

export function OpportunityForm({
  organisations,
}: {
  organisations: { id: string; name: string; role: string }[];
}) {
  const [state, formAction] = useActionState<FormState | null, FormData>(createOpportunityAction, null);
  const errors = state?.fieldErrors ?? {};

  if (organisations.length === 0) {
    return (
      <Alert tone="warning" title="Organisation access required">
        Publishing opportunities requires a recruiter role or membership of an organisation. Create or
        join an organisation from the organisations page to publish on its behalf.
      </Alert>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <StateAlert state={state} />
      <Field label="Title" htmlFor="title" error={errors.title}>
        <Input id="title" name="title" required maxLength={140} placeholder="Senior ML Engineer — Retrieval" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type" htmlFor="type">
          <Select id="type" name="type" defaultValue="job">
            <option value="job">Job</option>
            <option value="internship">Internship</option>
            <option value="freelance">Freelance</option>
            <option value="research">Research</option>
            <option value="mentorship">Mentorship</option>
            <option value="startup">Startup</option>
            <option value="hackathon">Hackathon</option>
            <option value="challenge">Challenge</option>
          </Select>
        </Field>
        <Field label="Published as" htmlFor="organizationId">
          <Select id="organizationId" name="organizationId" defaultValue={organisations[0]?.id}>
            {organisations.map((organisation) => (
              <option key={organisation.id} value={organisation.id}>
                {organisation.name} ({organisation.role})
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field
        label="Description"
        htmlFor="description"
        error={errors.description}
        hint="Describe the work, the evaluation process and the constraints. At least 30 characters."
      >
        <Textarea id="description" name="description" required minLength={30} maxLength={6000} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Location" htmlFor="location" error={errors.location}>
          <Input id="location" name="location" maxLength={120} placeholder="Remote (Europe)" />
        </Field>
        <Field label="Compensation" htmlFor="compensation" error={errors.compensation}>
          <Input id="compensation" name="compensation" maxLength={120} placeholder="€85,000 – €115,000" />
        </Field>
      </div>
      <Field
        label="Required skills"
        htmlFor="skills"
        error={errors.skills}
        hint="Comma separated. Used for explainable matching, e.g. python, rag, postgresql."
      >
        <Input id="skills" name="skills" maxLength={400} placeholder="python, rag, postgresql" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Deadline (optional)" htmlFor="deadline" error={errors.deadline}>
          <Input id="deadline" name="deadline" type="date" />
        </Field>
        <label className="flex items-end gap-2 pb-2.5 text-[13px] text-mist-300">
          <input type="checkbox" name="remote" className="h-4 w-4 rounded border-white/20" />
          Remote-friendly
        </label>
      </div>
      <Submit label="Publish opportunity" pendingLabel="Publishing…" />
    </form>
  );
}

export function ApplyForm({
  opportunityId,
  applied,
  canApply,
  blockedReason,
}: {
  opportunityId: string;
  applied: boolean;
  canApply: boolean;
  blockedReason?: string;
}) {
  const [state, formAction] = useActionState<FormState | null, FormData>(applyToOpportunityAction, null);

  if (applied) {
    return (
      <Alert tone="success" title="Application on file">
        You have already applied. Track the status on this page; updates notify you in-app.
      </Alert>
    );
  }
  if (!canApply) {
    return <Alert tone="warning">{blockedReason ?? "You cannot apply to this opportunity."}</Alert>;
  }
  if (state?.notice) {
    return <Alert tone="success">{state.notice}</Alert>;
  }

  return (
    <form action={formAction} className="space-y-3">
      <StateAlert state={state} />
      <input type="hidden" name="opportunityId" value={opportunityId} />
      <Field
        label="Cover note"
        htmlFor="coverNote"
        hint="Name the evidence that matches the requirements. The poster sees this, not a generated summary."
      >
        <Textarea
          id="coverNote"
          name="coverNote"
          maxLength={3000}
          className="min-h-[110px]"
          placeholder="The most relevant thing I have shipped is…"
        />
      </Field>
      <Submit label="Submit application" pendingLabel="Submitting…" className="w-full" />
    </form>
  );
}

/* --------------------------------- Projects -------------------------------- */

export function ProjectForm() {
  const [state, formAction] = useActionState<FormState | null, FormData>(createProjectAction, null);
  const errors = state?.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-4">
      <StateAlert state={state} />
      <Field label="Project name" htmlFor="name" error={errors.name}>
        <Input id="name" name="name" required maxLength={120} placeholder="GridWatch" />
      </Field>
      <Field label="One-line summary" htmlFor="summary" error={errors.summary}>
        <Input id="summary" name="summary" required maxLength={240} placeholder="Open urban heat intelligence for city planners." />
      </Field>
      <Field label="What are you building?" htmlFor="description" error={errors.description}>
        <Textarea id="description" name="description" maxLength={6000} className="min-h-[110px]" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Stage" htmlFor="stage">
          <Select id="stage" name="stage" defaultValue="idea">
            <option value="idea">Idea</option>
            <option value="prototype">Prototype</option>
            <option value="pilot">Pilot</option>
            <option value="beta">Beta</option>
            <option value="production">Production</option>
          </Select>
        </Field>
        <Field label="Visibility" htmlFor="visibility">
          <Select id="visibility" name="visibility" defaultValue="public">
            <option value="public">Public</option>
            <option value="private">Private (invite only)</option>
          </Select>
        </Field>
      </div>
      <Submit label="Create project" pendingLabel="Creating…" />
    </form>
  );
}

/* -------------------------------- Community -------------------------------- */

export function CommunityForm() {
  const [state, formAction] = useActionState<FormState | null, FormData>(createCommunityAction, null);
  const errors = state?.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-4">
      <StateAlert state={state} />
      <Field label="Community name" htmlFor="community-name" error={errors.name}>
        <Input id="community-name" name="name" required maxLength={80} placeholder="AI Systems Guild" />
      </Field>
      <Field label="Tagline" htmlFor="tagline" error={errors.tagline}>
        <Input id="tagline" name="tagline" maxLength={160} placeholder="Retrieval, evaluation and production inference" />
      </Field>
      <Field label="Description" htmlFor="community-description" error={errors.description}>
        <Textarea id="community-description" name="description" maxLength={3000} className="min-h-[90px]" />
      </Field>
      <Field label="Visibility" htmlFor="community-visibility">
        <Select id="community-visibility" name="visibility" defaultValue="public">
          <option value="public">Public</option>
          <option value="private">Private</option>
        </Select>
      </Field>
      <Submit label="Create community" pendingLabel="Creating…" />
    </form>
  );
}

/* --------------------------------- Settings -------------------------------- */

export function ProfileForm({ user }: { user: SessionUser }) {
  const [state, formAction] = useActionState<FormState | null, FormData>(updateProfileAction, null);
  const errors = state?.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-4">
      <StateAlert state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="profile-name" error={errors.name}>
          <Input id="profile-name" name="name" defaultValue={user.name} required maxLength={80} />
        </Field>
        <Field label="Location" htmlFor="profile-location" error={errors.location}>
          <Input id="profile-location" name="location" defaultValue={user.location} maxLength={120} />
        </Field>
      </div>
      <Field label="Headline" htmlFor="profile-headline" error={errors.headline}>
        <Input
          id="profile-headline"
          name="headline"
          defaultValue={user.headline}
          maxLength={120}
          placeholder="Full-stack engineer building evidence-first products"
        />
      </Field>
      <Field label="About" htmlFor="profile-bio" error={errors.bio}>
        <Textarea id="profile-bio" name="bio" defaultValue={user.bio} maxLength={1200} className="min-h-[120px]" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Website" htmlFor="profile-website" error={errors.website}>
          <Input id="profile-website" name="website" defaultValue={user.website} maxLength={200} placeholder="https://" />
        </Field>
        <Field label="Open to" htmlFor="profile-open" error={errors.open_to}>
          <Input id="profile-open" name="open_to" defaultValue={user.open_to} maxLength={200} />
        </Field>
      </div>
      <Field
        label="Profile visibility"
        htmlFor="profile-visibility"
        hint="Private profiles are excluded from discovery, matching and messaging by people outside your connections."
      >
        <Select id="profile-visibility" name="visibility" defaultValue={user.visibility}>
          <option value="public">Public — appears in discovery</option>
          <option value="connections">Connections only</option>
          <option value="private">Private — hidden from discovery</option>
        </Select>
      </Field>
      <Submit label="Save profile" pendingLabel="Saving…" />
    </form>
  );
}

export function SkillForm() {
  const [state, formAction] = useActionState<FormState | null, FormData>(addSkillAction, null);
  const errors = state?.fieldErrors ?? {};
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <StateAlert state={state} />
      <div className="grid gap-4 sm:grid-cols-[1.4fr_0.6fr]">
        <Field label="Skill" htmlFor="skill-name" error={errors.name}>
          <Input id="skill-name" name="name" required maxLength={60} placeholder="TypeScript" />
        </Field>
        <Field label="Level (1–5)" htmlFor="skill-level" error={errors.level}>
          <Select id="skill-level" name="level" defaultValue="3">
            {[1, 2, 3, 4, 5].map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Evidence URL" htmlFor="skill-evidence" error={errors.evidenceUrl}>
        <Input id="skill-evidence" name="evidenceUrl" maxLength={400} placeholder="https://github.com/…" />
      </Field>
      <Field label="Evidence note" htmlFor="skill-note" error={errors.evidenceNote}>
        <Input id="skill-note" name="evidenceNote" maxLength={400} placeholder="What did you ship with it?" />
      </Field>
      <Submit label="Add or update skill" pendingLabel="Saving…" />
    </form>
  );
}

export function PasswordForm() {
  const [state, formAction] = useActionState<FormState | null, FormData>(changePasswordAction, null);
  return (
    <form action={formAction} className="space-y-4">
      <StateAlert state={state} />
      <Field label="Current password" htmlFor="current-password" error={state?.fieldErrors?.currentPassword}>
        <Input id="current-password" name="currentPassword" type="password" required autoComplete="current-password" />
      </Field>
      <Field label="New password" htmlFor="new-password" error={state?.fieldErrors?.newPassword}>
        <Input id="new-password" name="newPassword" type="password" required autoComplete="new-password" />
      </Field>
      <Submit label="Update password" pendingLabel="Updating…" />
    </form>
  );
}

export function DeleteAccountForm() {
  const [state, formAction] = useActionState<FormState | null, FormData>(deleteAccountAction, null);
  const [open, setOpen] = useState(false);
  const errors = state?.fieldErrors ?? {};
  if (!open) {
    return (
      <Button type="button" variant="danger" size="sm" onClick={() => setOpen(true)}>
        Delete my account
      </Button>
    );
  }
  return (
    <form action={formAction} className="space-y-3 rounded-xl border border-rose-500/25 bg-rose-500/[0.05] p-4">
      <p className="text-[12.5px] leading-relaxed text-rose-100">
        This permanently deletes your profile, skills, posts, projects you own, memberships and
        sessions. This cannot be undone.
      </p>
      <StateAlert state={state} />
      <Field label="Password" htmlFor="delete-password" error={errors.password}>
        <Input id="delete-password" name="password" type="password" required />
      </Field>
      <Field label='Type "DELETE"' htmlFor="delete-confirmation" error={errors.confirmation}>
        <Input id="delete-confirmation" name="confirmation" required placeholder="DELETE" />
      </Field>
      <div className="flex gap-2">
        <Button type="submit" variant="danger" size="sm">
          Permanently delete
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/* --------------------------------- Messaging ------------------------------- */

export function StartConversationForm({ handle, name }: { handle: string; name: string }) {
  const [state, formAction] = useActionState<FormState | null, FormData>(startConversationAction, null);
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="handle" value={handle} />
      <textarea
        name="body"
        required
        maxLength={4000}
        placeholder={`Write a specific first message to ${name}…`}
        className="input min-h-[80px] text-[12.5px]"
        aria-label="First message"
      />
      {state?.error ? <p className="text-[11px] text-rose-400">{state.error}</p> : null}
      <Submit label="Send message" pendingLabel="Sending…" className="w-full" />
    </form>
  );
}

export function MessageComposer({ conversationId }: { conversationId: string }) {
  const [state, formAction] = useActionState<FormState | null, FormData>(async (prev, data) => {
    const { sendMessageAction } = await import("@/lib/actions/network");
    return sendMessageAction(prev, data);
  }, null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="flex items-end gap-2">
      <input type="hidden" name="conversationId" value={conversationId} />
      <textarea
        name="body"
        required
        maxLength={4000}
        rows={1}
        placeholder="Write a message…"
        aria-label="Message"
        className="input min-h-[44px] resize-none py-3"
      />
      <Button type="submit" className="h-11 w-11 shrink-0 p-0" aria-label="Send message">
        <Icon name="send" size={16} />
      </Button>
      {state?.error ? <span className="sr-only">{state.error}</span> : null}
    </form>
  );
}

/* ---------------------------------- Auth link ----------------------------- */

export function OrganisationForm() {
  const [state, formAction] = useActionState<FormState | null, FormData>(createOrganisationAction, null);
  const errors = state?.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-4">
      <StateAlert state={state} />
      <Field label="Organisation name" htmlFor="org-name" error={errors.name}>
        <Input id="org-name" name="name" required maxLength={100} placeholder="Northwind Labs" />
      </Field>
      <Field label="Description" htmlFor="org-description" error={errors.description}>
        <Textarea id="org-description" name="description" maxLength={2000} className="min-h-[90px]" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Website" htmlFor="org-website" error={errors.website}>
          <Input id="org-website" name="website" maxLength={200} placeholder="https://" />
        </Field>
        <Field label="Industry" htmlFor="org-industry" error={errors.industry}>
          <Input id="org-industry" name="industry" maxLength={80} />
        </Field>
      </div>
      <Field label="Size" htmlFor="org-size">
        <Select id="org-size" name="size" defaultValue="1-10">
          <option value="1-10">1–10</option>
          <option value="10-50">10–50</option>
          <option value="50-200">50–200</option>
          <option value="200-1000">200–1,000</option>
          <option value="1000+">1,000+</option>
        </Select>
      </Field>
      <Submit label="Create organisation" pendingLabel="Creating…" />
    </form>
  );
}

/* ------------------------------ Organisation ------------------------------ */

export type OrganisationRecord = {
  id: string;
  name: string;
  description: string;
  website: string;
  industry: string;
  size: string;
};

export function OrganisationSettingsForm({ organisation }: { organisation: OrganisationRecord }) {
  const [state, formAction] = useActionState<FormState | null, FormData>(updateOrganisationAction, null);
  const errors = state?.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-4">
      <StateAlert state={state} />
      <input type="hidden" name="organizationId" value={organisation.id} />
      <Field label="Organisation name" htmlFor="org-edit-name" error={errors.name}>
        <Input id="org-edit-name" name="name" defaultValue={organisation.name} required maxLength={100} />
      </Field>
      <Field label="Description" htmlFor="org-edit-description" error={errors.description}>
        <Textarea
          id="org-edit-description"
          name="description"
          defaultValue={organisation.description}
          maxLength={2000}
          className="min-h-[90px]"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Website" htmlFor="org-edit-website" error={errors.website}>
          <Input id="org-edit-website" name="website" defaultValue={organisation.website} maxLength={200} />
        </Field>
        <Field label="Industry" htmlFor="org-edit-industry" error={errors.industry}>
          <Input id="org-edit-industry" name="industry" defaultValue={organisation.industry} maxLength={80} />
        </Field>
      </div>
      <Field label="Size" htmlFor="org-edit-size">
        <Select id="org-edit-size" name="size" defaultValue={organisation.size || "1-10"}>
          <option value="1-10">1–10</option>
          <option value="10-50">10–50</option>
          <option value="50-200">50–200</option>
          <option value="200-1000">200–1,000</option>
          <option value="1000+">1,000+</option>
        </Select>
      </Field>
      <Submit label="Save organisation" pendingLabel="Saving…" />
    </form>
  );
}

export function OrganisationInviteForm({ organizationId }: { organizationId: string }) {
  const [state, formAction] = useActionState<FormState | null, FormData>(
    inviteOrganisationMemberAction,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);
  return (
    <form ref={formRef} action={formAction} className="space-y-3">
      <StateAlert state={state} />
      <input type="hidden" name="organizationId" value={organizationId} />
      <Field label="Member handle or email" htmlFor="org-invite-identifier" error={state?.fieldErrors?.identifier}>
        <Input id="org-invite-identifier" name="identifier" required maxLength={200} placeholder="@diego or diego@example.com" />
      </Field>
      <Field label="Role" htmlFor="org-invite-role">
        <Select id="org-invite-role" name="role" defaultValue="member">
          <option value="member">Member — workspace access</option>
          <option value="recruiter">Recruiter — publish and review</option>
          <option value="admin">Admin — manage members and settings</option>
        </Select>
      </Field>
      <Submit label="Send invitation" pendingLabel="Sending…" />
    </form>
  );
}

/* --------------------------------- Billing -------------------------------- */

export function PlanRequestForm({ plan }: { plan: "pro" | "ai_premium" | "recruiter" | "enterprise" }) {
  const [state, formAction] = useActionState<FormState | null, FormData>(requestPlanAction, null);
  if (state?.ok) return <Alert tone="success">{state.notice}</Alert>;
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="plan" value={plan} />
      {state?.error ? <p className="text-[11px] text-rose-400">{state.error}</p> : null}
      <Input
        name="organisation"
        maxLength={120}
        placeholder="Organisation (optional)"
        aria-label="Organisation"
        className="h-8 text-[12px]"
      />
      <Input
        name="seats"
        type="number"
        min={1}
        max={500}
        defaultValue={1}
        aria-label="Seats"
        className="h-8 text-[12px]"
      />
      <Textarea
        name="message"
        maxLength={1000}
        aria-label="What do you need?"
        placeholder="Seats, timeline, procurement or security review…"
        className="min-h-[64px] text-[12px]"
      />
      <Submit label="Request a call" pendingLabel="Sending…" className="w-full" />
    </form>
  );
}

export function InlineLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="link">
      {children}
    </Link>
  );
}
