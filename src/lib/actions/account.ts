"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import {
  audit,
  destroySession,
  hashPassword,
  requireUser,
  verifyPassword,
  SESSION_COOKIE,
  sha256,
} from "@/lib/auth";
import { get, newId, nowIso, run, tx } from "@/lib/db";
import { fieldErrors, profileSchema, skillSchema, passwordSchema } from "@/lib/validation";
import { slugify } from "@/lib/utils";
import type { FormState } from "@/lib/form-state";
import { z } from "zod";

export async function updateProfileAction(
  _prev: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app/settings");
  const parsed = profileSchema.safeParse({
    name: formData.get("name"),
    headline: formData.get("headline") ?? "",
    bio: formData.get("bio") ?? "",
    location: formData.get("location") ?? "",
    website: formData.get("website") ?? "",
    open_to: formData.get("open_to") ?? "",
    visibility: formData.get("visibility") ?? "public",
  });
  if (!parsed.success) {
    return { error: "Check the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  }
  await run(
    `UPDATE users SET name = ?, headline = ?, bio = ?, location = ?, website = ?, open_to = ?, visibility = ?
      WHERE id = ?`,
    parsed.data.name,
    parsed.data.headline,
    parsed.data.bio,
    parsed.data.location,
    parsed.data.website,
    parsed.data.open_to,
    parsed.data.visibility,
    user.id,
  );
  await audit(user.id, "profile.updated", "user", user.id, { visibility: parsed.data.visibility });
  revalidatePath(`/u/${user.handle}`);
  revalidatePath("/app/settings");
  return { ok: true, notice: "Profile saved." };
}

export async function addSkillAction(
  _prev: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app/settings");
  const parsed = skillSchema.safeParse({
    name: formData.get("name"),
    level: formData.get("level") ?? 3,
    evidenceUrl: formData.get("evidenceUrl") ?? "",
    evidenceNote: formData.get("evidenceNote") ?? "",
  });
  if (!parsed.success) {
    return { error: "Check the skill details.", fieldErrors: fieldErrors(parsed.error) };
  }

  const slug = slugify(parsed.data.name).replace(/-/g, "").slice(0, 40);
  if (!slug) return { error: "Use a valid skill name." };
  let skill = await get<{ id: string }>("SELECT id FROM skills WHERE slug = ?", slug);
  if (!skill) {
    const skillId = newId("skl");
    await run(
      "INSERT INTO skills (id, slug, name, category) VALUES (?, ?, ?, 'Member added')",
      skillId,
      slug,
      parsed.data.name,
    );
    skill = { id: skillId };
  }
  const existing = await get<{ id: string }>(
    "SELECT id FROM user_skills WHERE user_id = ? AND skill_id = ?",
    user.id,
    skill.id,
  );
  if (existing) {
    await run(
      `UPDATE user_skills SET level = ?, evidence_url = ?, evidence_note = ? WHERE id = ?`,
      parsed.data.level,
      parsed.data.evidenceUrl,
      parsed.data.evidenceNote,
      existing.id,
    );
  } else {
    await run(
      `INSERT INTO user_skills (id, user_id, skill_id, level, evidence_url, evidence_note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      newId("usk"),
      user.id,
      skill.id,
      parsed.data.level,
      parsed.data.evidenceUrl,
      parsed.data.evidenceNote,
      nowIso(),
    );
  }
  await audit(user.id, "skill.updated", "skill", skill.id, { level: parsed.data.level });
  revalidatePath("/app/settings");
  revalidatePath(`/u/${user.handle}`);
  return { ok: true, notice: `${parsed.data.name} saved. Evidence is reviewed before it is marked verified.` };
}

export async function removeSkillAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/settings");
  const skillId = String(formData.get("skillId") ?? "");
  await run("DELETE FROM user_skills WHERE user_id = ? AND skill_id = ?", user.id, skillId);
  await audit(user.id, "skill.removed", "skill", skillId);
  revalidatePath("/app/settings");
  revalidatePath(`/u/${user.handle}`);
}

export async function changePasswordAction(
  _prev: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app/settings");
  const current = String(formData.get("currentPassword") ?? "");
  const parsed = passwordSchema.safeParse(formData.get("newPassword"));
  if (!parsed.success) {
    return { fieldErrors: { newPassword: parsed.error.issues[0]?.message ?? "Invalid password." } };
  }
  const record = await get<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", user.id);
  if (!record || !verifyPassword(current, record.password_hash)) {
    return { fieldErrors: { currentPassword: "Current password is incorrect." } };
  }
  await run("UPDATE users SET password_hash = ? WHERE id = ?", hashPassword(parsed.data), user.id);
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await run("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?", user.id, sha256(token));
  }
  await audit(user.id, "account.password_changed", "user", user.id);
  return { ok: true, notice: "Password updated. Other sessions were signed out." };
}

const consentSchema = z.object({
  kind: z.enum(["analytics", "marketing"]),
  granted: z.enum(["0", "1"]),
});

export async function updateConsentAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/settings");
  const parsed = consentSchema.safeParse({
    kind: formData.get("kind"),
    granted: formData.get("granted"),
  });
  if (!parsed.success) return;
  await run(
    `INSERT INTO consents (user_id, kind, granted, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, kind) DO UPDATE SET granted = excluded.granted, updated_at = excluded.updated_at`,
    user.id,
    parsed.data.kind,
    parsed.data.granted === "1" ? 1 : 0,
    nowIso(),
  );
  await audit(user.id, "consent.updated", "user", user.id, {
    kind: parsed.data.kind,
    granted: parsed.data.granted === "1",
  });
  revalidatePath("/app/settings");
}

export async function deleteAccountAction(
  _prev: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app/settings");
  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "").trim();
  if (confirmation !== "DELETE") {
    return { fieldErrors: { confirmation: 'Type DELETE to confirm.' } };
  }
  const record = await get<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", user.id);
  if (!record || !verifyPassword(password, record.password_hash)) {
    return { fieldErrors: { password: "Password is incorrect." } };
  }
  await audit(user.id, "account.deleted", "user", user.id, { email: user.email });
  await tx(async () => {
    await run("DELETE FROM users WHERE id = ?", user.id);
  });
  await destroySession();
  redirect("/?deleted=1");
}
