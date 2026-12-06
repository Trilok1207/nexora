"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, requireUser } from "@/lib/auth";
import { get, newId, nowIso, run, tx } from "@/lib/db";
import { notify } from "@/lib/notify";
import { rateLimit, rateLimitKey } from "@/lib/rate-limit";
import type { FormState } from "@/lib/form-state";
import {
  commentSchema,
  fieldErrors,
  postSchema,
  reportSchema,
} from "@/lib/validation";

function safePath(value: FormDataEntryValue | null, fallback: string): string {
  const path = typeof value === "string" ? value : "";
  return path.startsWith("/") && !path.startsWith("//") ? path : fallback;
}

export async function createPostAction(
  _prev: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app/feed");
  const limit = rateLimit(rateLimitKey("post", user.id), 12, 60 * 60 * 1000);
  if (!limit.allowed) {
    return { error: "You are publishing very quickly. Try again in a few minutes." };
  }

  const parsed = postSchema.safeParse({
    body: formData.get("body"),
    kind: formData.get("kind") ?? "text",
    title: formData.get("title") ?? "",
    linkUrl: formData.get("linkUrl") ?? "",
    communityId: formData.get("communityId") ?? "",
  });
  if (!parsed.success) {
    return { error: "Check the post details.", fieldErrors: fieldErrors(parsed.error) };
  }

  const communityId = parsed.data.communityId || null;
  let communitySlug: string | null = null;
  if (communityId) {
    const membership = await get<{ slug: string }>(
      `SELECT c.slug FROM community_members cm JOIN communities c ON c.id = cm.community_id
        WHERE cm.community_id = ? AND cm.user_id = ?`,
      communityId,
      user.id,
    );
    if (!membership) return { error: "Join the community before posting in it." };
    communitySlug = membership.slug;
  }

  const sources: { title: string; url: string }[] = [];
  if (parsed.data.kind === "insight") {
    const raw = String(formData.get("sources") ?? "").trim();
    if (raw) {
      for (const line of raw.split("\n").map((l) => l.trim()).filter(Boolean)) {
        const [title, url] = line.split("|").map((part) => part.trim());
        if (!url || !/^https?:\/\//i.test(url)) {
          return { error: "Every source line needs a title and an http(s) link, e.g. `Paper | https://…`." };
        }
        sources.push({ title: (title || "Source").slice(0, 160), url: url.slice(0, 500) });
      }
    }
    if (sources.length === 0) {
      return { error: "Insight posts need at least one source so readers can verify the claim." };
    }
  }

  const postId = newId("pst");
  await tx(async () => {
    await run(
      `INSERT INTO posts (id, author_id, community_id, kind, title, body, link_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      postId,
      user.id,
      communityId,
      parsed.data.kind,
      parsed.data.title,
      parsed.data.body,
      parsed.data.linkUrl,
      nowIso(),
    );
    for (const source of sources.slice(0, 6)) {
      await run(
        "INSERT INTO post_sources (id, post_id, title, url) VALUES (?, ?, ?, ?)",
        newId("src"),
        postId,
        source.title,
        source.url,
      );
    }
  });

  await audit(user.id, "post.created", "post", postId, {
    kind: parsed.data.kind,
    communityId: communityId ?? "",
  });
  revalidatePath("/app/feed");
  revalidatePath("/app");
  revalidatePath("/app/knowledge");
  if (communitySlug) revalidatePath(`/app/communities/${communitySlug}`);
  return { ok: true, notice: "Published to your network." };
}

export async function addCommentAction(
  _prev: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app/feed");
  const limit = rateLimit(rateLimitKey("comment", user.id), 60, 60 * 60 * 1000);
  if (!limit.allowed) return { error: "Too many comments. Take a short break." };

  const parsed = commentSchema.safeParse({
    postId: formData.get("postId"),
    body: formData.get("body"),
  });
  if (!parsed.success) {
    return { error: "Write a comment first.", fieldErrors: fieldErrors(parsed.error) };
  }

  const post = await get<{ author_id: string; community_id: string | null }>(
    "SELECT author_id, community_id FROM posts WHERE id = ?",
    parsed.data.postId,
  );
  if (!post) return { error: "That post no longer exists." };

  await run(
    `INSERT INTO comments (id, post_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)`,
    newId("com"),
    parsed.data.postId,
    user.id,
    parsed.data.body,
    nowIso(),
  );
  if (post.author_id !== user.id) {
    notify({
      userId: post.author_id,
      kind: "comment",
      body: `${user.name} commented on your post.`,
      href: "/app/feed",
    });
  }
  revalidatePath(safePath(formData.get("path"), "/app/feed"));
  return { ok: true, notice: "Comment added." };
}

export async function toggleReactionAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/feed");
  const postId = String(formData.get("postId") ?? "");
  const kind = String(formData.get("kind") ?? "like");
  if (!postId) return;
  if (!["like", "insightful", "support"].includes(kind)) return;

  const existing = await get<{ post_id: string }>(
    "SELECT post_id FROM reactions WHERE post_id = ? AND user_id = ?",
    postId,
    user.id,
  );
  if (existing) {
    await run("DELETE FROM reactions WHERE post_id = ? AND user_id = ?", postId, user.id);
  } else {
    await run(
      "INSERT INTO reactions (post_id, user_id, kind, created_at) VALUES (?, ?, ?, ?)",
      postId,
      user.id,
      kind,
      nowIso(),
    );
    const post = await get<{ author_id: string }>("SELECT author_id FROM posts WHERE id = ?", postId);
    if (post && post.author_id !== user.id) {
      notify({
        userId: post.author_id,
        kind: "reaction",
        body: `${user.name} reacted to your post.`,
        href: "/app/feed",
      });
    }
  }
  revalidatePath(safePath(formData.get("path"), "/app/feed"));
}

export async function toggleBookmarkAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/feed");
  const postId = String(formData.get("postId") ?? "");
  if (!postId) return;
  const existing = await get<{ post_id: string }>(
    "SELECT post_id FROM bookmarks WHERE post_id = ? AND user_id = ?",
    postId,
    user.id,
  );
  if (existing) {
    await run("DELETE FROM bookmarks WHERE post_id = ? AND user_id = ?", postId, user.id);
  } else {
    await run(
      "INSERT INTO bookmarks (post_id, user_id, created_at) VALUES (?, ?, ?)",
      postId,
      user.id,
      nowIso(),
    );
  }
  revalidatePath(safePath(formData.get("path"), "/app/feed"));
}

export async function deletePostAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/feed");
  const postId = String(formData.get("postId") ?? "");
  const post = await get<{ author_id: string }>("SELECT author_id FROM posts WHERE id = ?", postId);
  if (!post) return;
  if (post.author_id !== user.id && user.role !== "admin") return;
  await run("DELETE FROM posts WHERE id = ?", postId);
  await audit(user.id, "post.deleted", "post", postId);
  revalidatePath(safePath(formData.get("path"), "/app/feed"));
}

export async function reportContentAction(
  _prev: FormState | null,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/app");
  const parsed = reportSchema.safeParse({
    targetType: formData.get("targetType"),
    targetId: formData.get("targetId"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) {
    return { error: "Describe the issue first.", fieldErrors: fieldErrors(parsed.error) };
  }
  const duplicate = await get<{ id: string }>(
    `SELECT id FROM reports WHERE reporter_id = ? AND target_type = ? AND target_id = ?
       AND status IN ('open','reviewing')`,
    user.id,
    parsed.data.targetType,
    parsed.data.targetId,
  );
  if (duplicate) {
    return { notice: "You already reported this. The moderation team is reviewing it." };
  }
  await run(
    `INSERT INTO reports (id, reporter_id, target_type, target_id, reason, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    newId("rep"),
    user.id,
    parsed.data.targetType,
    parsed.data.targetId,
    parsed.data.reason,
    nowIso(),
  );
  await audit(user.id, "report.created", parsed.data.targetType, parsed.data.targetId, {
    reason: parsed.data.reason.slice(0, 200),
  });
  return { notice: "Report received. Moderators review reports in the admin console." };
}

export async function toggleFollowAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/discover");
  const targetId = String(formData.get("targetId") ?? "");
  if (!targetId || targetId === user.id) return;
  const existing = await get<{ follower_id: string }>(
    "SELECT follower_id FROM follows WHERE follower_id = ? AND following_id = ?",
    user.id,
    targetId,
  );
  if (existing) {
    await run("DELETE FROM follows WHERE follower_id = ? AND following_id = ?", user.id, targetId);
  } else {
    await run(
      "INSERT INTO follows (follower_id, following_id, created_at) VALUES (?, ?, ?)",
      user.id,
      targetId,
      nowIso(),
    );
    notify({
      userId: targetId,
      kind: "follow",
      body: `${user.name} started following you.`,
      href: `/u/${user.handle}`,
    });
  }
  const target = await get<{ handle: string }>("SELECT handle FROM users WHERE id = ?", targetId);
  if (target) revalidatePath(`/u/${target.handle}`);
  revalidatePath("/app/discover");
}

export async function publishAndRedirectAction(formData: FormData): Promise<void> {
  const user = await requireUser("/app/feed");
  const body = String(formData.get("body") ?? "").trim();
  if (body.length < 2) redirect("/app/feed?error=empty");
  const postId = newId("pst");
  await run(
    `INSERT INTO posts (id, author_id, kind, body, created_at) VALUES (?, ?, 'text', ?, ?)`,
    postId,
    user.id,
    body.slice(0, 5000),
    nowIso(),
  );
  await audit(user.id, "post.created", "post", postId, { quick: true });
  revalidatePath("/app/feed");
  redirect("/app/feed?published=1");
}
