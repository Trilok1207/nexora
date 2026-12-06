import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { all } from "@/lib/db";
import { loadFeed, type FeedView } from "@/lib/feed";
import { PostComposer } from "@/components/forms";
import { PostCard } from "@/components/post-card";
import { Alert, Card, EmptyState, Pagination, SectionHeading } from "@/components/ui";

export const metadata = { title: "Feed" };

const VIEWS: { key: FeedView; label: string }[] = [
  { key: "for-you", label: "For you" },
  { key: "following", label: "Following" },
  { key: "knowledge", label: "Knowledge" },
  { key: "bookmarked", label: "Saved" },
];

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; page?: string; published?: string }>;
}) {
  const user = await requireUser("/app/feed");
  const params = await searchParams;
  const view = (VIEWS.find((entry) => entry.key === params.view)?.key ?? "for-you") as FeedView;
  const page = Number(params.page ?? "1") || 1;

  const communities = await all<{ id: string; name: string; slug: string }>(
    `SELECT c.id, c.name, c.slug
       FROM community_members cm JOIN communities c ON c.id = cm.community_id
      WHERE cm.user_id = ? ORDER BY c.name`,
    user.id,
  );

  const feed = await loadFeed({ viewerId: user.id, view, page, pageSize: 8 });

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-white">Feed</h1>
          <p className="mt-1 text-[13.5px] text-mist-400">
            Posts from your graph. Insights require a source; reactions are one per member.
          </p>
        </div>
        <Link
          href="/app/knowledge"
          className="text-[12px] font-medium text-violet-300 transition hover:text-violet-200"
        >
          Knowledge hub →
        </Link>
      </header>

      {params.published ? <Alert tone="success">Published to your network.</Alert> : null}

      <nav className="flex gap-1 overflow-x-auto no-scrollbar" aria-label="Feed filters">
        {VIEWS.map((entry) => (
          <Link
            key={entry.key}
            href={entry.key === "for-you" ? "/app/feed" : `/app/feed?view=${entry.key}`}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition ${
              view === entry.key
                ? "bg-white/[0.08] text-white ring-1 ring-white/10"
                : "text-mist-400 hover:bg-white/[0.04] hover:text-white"
            }`}
          >
            {entry.label}
          </Link>
        ))}
      </nav>

      <PostComposer communities={communities} />

      {feed.posts.length === 0 ? (
        <EmptyState
          icon="layers"
          title={view === "bookmarked" ? "Nothing saved yet" : "No posts here yet"}
          description={
            view === "bookmarked"
              ? "Bookmark posts to keep them in this list. Bookmarks are private to you."
              : view === "following"
                ? "Follow or connect with members to fill this view."
                : "Publish the first update, or explore discovery to find people to follow."
          }
          action={
            <Link href="/app/discover" className="text-[13px] font-medium text-violet-300 hover:text-violet-200">
              Discover people →
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {feed.posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              comments={feed.comments[post.id]}
              viewerId={user.id}
              path="/app/feed"
            />
          ))}
        </div>
      )}

      <Pagination
        page={feed.page}
        pageCount={feed.pageCount}
        basePath="/app/feed"
        query={{ view: view === "for-you" ? undefined : view }}
      />
    </div>
  );
}
