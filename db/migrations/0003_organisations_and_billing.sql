-- NEXORA 0003 — organisation invitations and sales/upgrade requests.

-- Membership rows start as 'invited' and become 'active' when the member
-- accepts. Existing rows are active.
ALTER TABLE organization_members
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'
  CHECK (status IN ('invited', 'active'));

CREATE INDEX IF NOT EXISTS idx_org_members_status
  ON organization_members(organization_id, status);

-- Requests for plans that cannot be self-served (enterprise/custom pricing),
-- reviewed in the admin console. No payment is recorded here.
CREATE TABLE IF NOT EXISTS plan_requests (
  id          TEXT PRIMARY KEY,
  user_id     TEXT REFERENCES users(id) ON DELETE SET NULL,
  email       TEXT NOT NULL,
  plan        TEXT NOT NULL CHECK (plan IN ('pro', 'ai_premium', 'recruiter', 'enterprise')),
  organisation TEXT NOT NULL DEFAULT '',
  seats       INTEGER NOT NULL DEFAULT 1,
  message     TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'open'
              CHECK (status IN ('open', 'contacted', 'won', 'closed')),
  handled_by  TEXT REFERENCES users(id) ON DELETE SET NULL,
  resolved_at TEXT,
  created_at  TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
);

CREATE INDEX IF NOT EXISTS idx_plan_requests_status
  ON plan_requests(status, created_at DESC);
