import Link from "next/link";
import type { FeedComment, FeedPost } from "@/lib/feed";
import { Avatar, Badge } from "@/components/ui";
import { Icon } from "@/components/icons";
import { CommentForm, ReportForm } from "@/components/forms";
import { toggleBookmarkAction, toggleReactionAction, deletePostAction } from "@/lib/actions/social";
import { timeAgo } from "@/lib/utils";

const KIND_LABEL: Record<string, { label: string; tone: "violet" | "blue" | "amber" | "neutral" }> = {
  text: { label: "Post", tone: "neutral" },
  link: { label: "Link", tone: "blue" },
  question: { label: "Question", tone: "amber" },
  insight: { label: "Insight", tone: "violet" },
};

export function PostCard({
  post,
  comments,
  viewerId,
  path,
  compact = false,
}: {
  post: FeedPost;
  comments?: FeedComment[];
  viewerId: string;
  path: string;
  compact?: boolean;
}) {
  const kind = KIND_LABEL[post.kind] ?? KIND_LABEL.text!;
  const canDelete = post.author_id === viewerId;
  const shownComments = (comments ?? []).slice(-3);

  return (
    <article className="panel p-4 md:p-5">
      <header className="flex items-start gap-3">
        <Link href={`/u/${post.author_handle}`} className="shrink-0">
          <Avatar name={post.author_name} hue={post.author_hue} size={40} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <Link href={`/u/${post.author_handle}`} className="truncate text-[14px] font-medium text-white hover:text-violet-200">
              {post.author_name}
            </Link>
            <span className="text-[12px] text-mist-500">@{post.author_handle}</span>
            <span className="text-[11px] text-mist-600">·</span>
            <time className="text-[12px] text-mist-500" dateTime={post.created_at}>
              {timeAgo(post.created_at)}
            </time>
          </div>
          <p className="truncate text-[12px] text-mist-500">{post.author_headline}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {post.community_slug ? (
            <Link href={`/app/communities/${post.community_slug}`} className="hidden sm:inline-flex">
              <Badge tone="neutral">{post.community_name}</Badge>
            </Link>
          ) : null}
          <Badge tone={kind.tone}>{kind.label}</Badge>
        </div>
      </header>

      <div className="mt-3.5">
        {post.title ? (
          <h3 className="mb-1.5 text-[16px] font-semibold leading-snug text-white">{post.title}</h3>
        ) : null}
        <p className={`prose-post ${compact ? "line-clamp-6" : ""}`}>{post.body}</p>

        {post.link_url ? (
          <a
            href={post.link_url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="mt-3 flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.02] px-3.5 py-2.5 text-[12.5px] text-electric-400 transition hover:border-electric-500/30 hover:bg-electric-500/[0.06]"
          >
            <Icon name="link" size={14} />
            <span className="truncate">{post.link_url.replace(/^https?:\/\//, "")}</span>
            <Icon name="external" size={13} className="ml-auto shrink-0 opacity-70" />
          </a>
        ) : null}

        {post.sources.length > 0 ? (
          <div className="mt-3 rounded-xl border border-violet-500/15 bg-violet-500/[0.04] px-3.5 py-2.5">
            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-violet-300">
              Sources
            </p>
            <ul className="mt-1.5 space-y-1">
              {post.sources.map((source) => (
                <li key={source.id}>
                  {source.url ? (
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="flex items-center gap-1.5 text-[12px] text-mist-300 hover:text-violet-200"
                    >
                      <Icon name="external" size={11} />
                      {source.title}
                    </a>
                  ) : (
                    <span className="text-[12px] text-mist-300">{source.title}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <div className="mt-4 flex items-center gap-1 border-t border-white/[0.05] pt-3">
        <form action={toggleReactionAction}>
          <input type="hidden" name="postId" value={post.id} />
          <input type="hidden" name="path" value={path} />
          <button
            type="submit"
            aria-label={post.liked ? "Remove reaction" : "React to this post"}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] transition hover:bg-white/[0.06] ${
              post.liked ? "text-violet-300" : "text-mist-400 hover:text-white"
            }`}
          >
            <Icon name="heart" size={15} />
            <span className="tabular-nums">{post.reaction_count}</span>
          </button>
        </form>

        <span className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] text-mist-400">
          <Icon name="message" size={15} />
          <span className="tabular-nums">{post.comment_count}</span>
        </span>

        <form action={toggleBookmarkAction} className="ml-auto">
          <input type="hidden" name="postId" value={post.id} />
          <input type="hidden" name="path" value={path} />
          <button
            type="submit"
            aria-label={post.bookmarked ? "Remove bookmark" : "Bookmark this post"}
            className={`rounded-lg p-1.5 transition hover:bg-white/[0.06] ${
              post.bookmarked ? "text-electric-400" : "text-mist-500 hover:text-white"
            }`}
          >
            <Icon name="bookmark" size={15} />
          </button>
        </form>

        <details className="relative">
          <summary
            className="cursor-pointer list-none rounded-lg p-1.5 text-mist-500 transition hover:bg-white/[0.06] hover:text-white"
            aria-label="More actions"
          >
            <Icon name="menu" size={15} />
          </summary>
          <div className="absolute right-0 top-8 z-10 w-64 rounded-xl border border-white/10 bg-ink-850 p-3 shadow-panel">
            <ReportForm targetType="post" targetId={post.id} />
            {canDelete ? (
              <form action={deletePostAction} className="mt-2 border-t border-white/[0.06] pt-2">
                <input type="hidden" name="postId" value={post.id} />
                <input type="hidden" name="path" value={path} />
                <button
                  type="submit"
                  className="w-full rounded-lg px-2 py-1.5 text-left text-[12px] text-rose-300 hover:bg-rose-500/10"
                >
                  Delete post
                </button>
              </form>
            ) : null}
          </div>
        </details>
      </div>

      {shownComments.length > 0 ? (
        <div className="mt-2 space-y-2.5 border-t border-white/[0.05] pt-3">
          {shownComments.map((comment) => (
            <div key={comment.id} className="flex items-start gap-2.5">
              <Avatar name={comment.author_name} hue={comment.author_hue} size={26} />
              <div className="min-w-0 rounded-xl bg-white/[0.03] px-3 py-2">
                <div className="flex items-center gap-1.5">
                  <Link
                    href={`/u/${comment.author_handle}`}
                    className="text-[12px] font-medium text-mist-200 hover:text-white"
                  >
                    {comment.author_name}
                  </Link>
                  <span className="text-[10px] text-mist-500">{timeAgo(comment.created_at)}</span>
                </div>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-[12.5px] leading-relaxed text-mist-300">
                  {comment.body}
                </p>
              </div>
            </div>
          ))}
          {post.comment_count > shownComments.length ? (
            <p className="pl-9 text-[11px] text-mist-500">
              {post.comment_count - shownComments.length} more comment
              {post.comment_count - shownComments.length === 1 ? "" : "s"}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="mt-3 border-t border-white/[0.05] pt-3">
        <CommentForm postId={post.id} path={path} />
      </div>
    </article>
  );
}
