import { all, scalar } from "@/lib/db";

export type FeedPost = {
  id: string;
  body: string;
  title: string;
  kind: string;
  link_url: string;
  media_url: string;
  created_at: string;
  author_id: string;
  author_name: string;
  author_handle: string;
  author_hue: number;
  author_headline: string;
  community_id: string | null;
  community_name: string | null;
  community_slug: string | null;
  reaction_count: number;
  comment_count: number;
  liked: number;
  bookmarked: number;
  sources: { id: string; title: string; url: string }[];
};

export type FeedComment = {
  id: string;
  post_id: string;
  body: string;
  created_at: string;
  author_name: string;
  author_handle: string;
  author_hue: number;
};

export type FeedView = "for-you" | "following" | "knowledge" | "bookmarked";

export async function loadFeed(options: {
  viewerId: string;
  view?: FeedView;
  communityId?: string;
  authorId?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ posts: FeedPost[]; comments: Record<string, FeedComment[]>; total: number; page: number; pageCount: number }> {
  const pageSize = options.pageSize ?? 10;
  const page = Math.max(1, options.page ?? 1);
  const filters: string[] = [];
  // Only parameters referenced by the WHERE clause live here; the two viewer
  // ids used by the SELECT's EXISTS subqueries are added separately below.
  const params: (string | number)[] = [];

  if (options.communityId) {
    filters.push("p.community_id = ?");
    params.push(options.communityId);
  }
  if (options.authorId) {
    filters.push("p.author_id = ?");
    params.push(options.authorId);
  }
  if (options.view === "following") {
    filters.push(`p.author_id IN (
      SELECT following_id FROM follows WHERE follower_id = ?
      UNION SELECT CASE WHEN requester_id = ? THEN addressee_id ELSE requester_id END
        FROM connections WHERE status = 'accepted' AND (requester_id = ? OR addressee_id = ?)
    )`);
    params.push(options.viewerId, options.viewerId, options.viewerId, options.viewerId);
  }
  if (options.view === "knowledge") {
    filters.push("p.kind IN ('insight','question')");
  }
  if (options.view === "bookmarked") {
    filters.push("EXISTS (SELECT 1 FROM bookmarks bm WHERE bm.post_id = p.id AND bm.user_id = ?)");
    params.push(options.viewerId);
  }

  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const total = Number(await scalar<number>(`SELECT COUNT(*) FROM posts p ${where}`, ...params) ?? 0);

  const posts = await all<FeedPost>(
    `SELECT p.id, p.body, p.title, p.kind, p.link_url, p.media_url, p.created_at,
            u.id AS author_id, u.name AS author_name, u.handle AS author_handle,
            u.avatar_hue AS author_hue, u.headline AS author_headline,
            c.id AS community_id, c.name AS community_name, c.slug AS community_slug,
            (SELECT COUNT(*) FROM reactions r WHERE r.post_id = p.id) AS reaction_count,
            (SELECT COUNT(*) FROM comments cm WHERE cm.post_id = p.id) AS comment_count,
            EXISTS (SELECT 1 FROM reactions r WHERE r.post_id = p.id AND r.user_id = ?) AS liked,
            EXISTS (SELECT 1 FROM bookmarks b WHERE b.post_id = p.id AND b.user_id = ?) AS bookmarked
       FROM posts p
       JOIN users u ON u.id = p.author_id
       LEFT JOIN communities c ON c.id = p.community_id
       ${where}
      ORDER BY p.created_at DESC
      LIMIT ? OFFSET ?`,
    options.viewerId,
    options.viewerId,
    ...params,
    pageSize,
    (page - 1) * pageSize,
  );

  const comments: Record<string, FeedComment[]> = {};
  if (posts.length > 0) {
    const placeholders = posts.map(() => "?").join(",");
    const rows = await all<FeedComment>(
      `SELECT cm.id, cm.post_id, cm.body, cm.created_at,
              u.name AS author_name, u.handle AS author_handle, u.avatar_hue AS author_hue
         FROM comments cm JOIN users u ON u.id = cm.author_id
        WHERE cm.post_id IN (${placeholders})
        ORDER BY cm.created_at ASC`,
      ...posts.map((post) => post.id),
    );
    for (const row of rows) {
      const list = (comments[row.post_id] ??= []);
      list.push(row);
    }
  }

  const sources = posts.length
    ? await all<{ id: string; post_id: string; title: string; url: string }>(
        `SELECT id, post_id, title, url FROM post_sources
          WHERE post_id IN (${posts.map(() => "?").join(",")})`,
        ...posts.map((post) => post.id),
      )
    : [];
  for (const post of posts) {
    post.sources = sources
      .filter((source) => source.post_id === post.id)
      .map(({ id, title, url }) => ({ id, title, url }));
  }

  return {
    posts,
    comments,
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}
