import { loadFeed, type FeedView } from "@/lib/feed";
import { apiUser, json } from "@/lib/http";

export const dynamic = "force-dynamic";

const VIEWS: FeedView[] = ["for-you", "following", "knowledge", "bookmarked"];

export async function GET(request: Request) {
  const user = await apiUser();
  if (!user) return json({ error: "Authentication required." }, 401);

  const url = new URL(request.url);
  const view = VIEWS.includes(url.searchParams.get("view") as FeedView)
    ? (url.searchParams.get("view") as FeedView)
    : "for-you";
  const page = Math.max(1, Number(url.searchParams.get("page") ?? "1") || 1);
  const pageSize = Math.min(25, Math.max(1, Number(url.searchParams.get("pageSize") ?? "10") || 10));

  const feed = await loadFeed({ viewerId: user.id, view, page, pageSize });
  return json({
    view,
    page: feed.page,
    pageCount: feed.pageCount,
    total: feed.total,
    posts: feed.posts.map((post) => ({
      id: post.id,
      author: { name: post.author_name, handle: post.author_handle, headline: post.author_headline },
      kind: post.kind,
      title: post.title,
      body: post.body,
      community: post.community_name,
      createdAt: post.created_at,
      reactions: post.reaction_count,
      comments: post.comment_count,
      liked: Boolean(post.liked),
      bookmarked: Boolean(post.bookmarked),
      sources: post.sources,
    })),
  });
}
