-- Assistant conversational memory. Scoped to one member and one agent, and
-- automatically pruned to the most recent turns by the runtime.

CREATE TABLE assistant_messages (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  agent_slug TEXT NOT NULL,
  role       TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content    TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);
CREATE INDEX idx_assistant_messages_user ON assistant_messages(user_id, agent_slug, created_at DESC);

ALTER TABLE conversations ADD COLUMN kind TEXT NOT NULL DEFAULT 'direct';

CREATE INDEX idx_posts_author_created ON posts(author_id, created_at DESC);
CREATE INDEX idx_recommendations_user ON recommendations(user_id, kind, score DESC);
CREATE INDEX idx_opportunities_skills ON opportunities(status, type);
