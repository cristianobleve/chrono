-- Migration: 20261225020000_pm_comments_dependencies.sql
-- Description: Adds issue dependencies (blocked_by_ids), media attachments, PR/Git URLs,
-- and issue_comments thread table with workspace RLS.

ALTER TABLE public.issues
  ADD COLUMN IF NOT EXISTS blocked_by_ids TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS pr_url TEXT;

CREATE INDEX IF NOT EXISTS idx_issues_blocked_by
  ON public.issues USING GIN (blocked_by_ids);

CREATE TABLE IF NOT EXISTS public.issue_comments (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  workspace_id TEXT NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  issue_id TEXT NOT NULL REFERENCES public.issues(id) ON DELETE CASCADE,
  author_id TEXT REFERENCES public.accounts(id) ON DELETE SET NULL,
  author_name TEXT,
  body TEXT NOT NULL,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  source TEXT NOT NULL DEFAULT 'user',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_issue_comments_issue_created
  ON public.issue_comments(issue_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_issue_comments_workspace
  ON public.issue_comments(workspace_id);

ALTER TABLE public.issue_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS issue_comments_member_all ON public.issue_comments;
CREATE POLICY issue_comments_member_all ON public.issue_comments
  FOR ALL TO authenticated
  USING (public.chrono_is_workspace_member(workspace_id))
  WITH CHECK (public.chrono_is_workspace_member(workspace_id));
