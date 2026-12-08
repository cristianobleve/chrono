-- Migration: 20261207000000_sync_parity_and_missing_columns.sql
-- Description: Aligns Postgres schema with full Chrono client types for Web and Desktop parity.

ALTER TABLE public.accounts
  ADD COLUMN IF NOT EXISTS cover_url TEXT,
  ADD COLUMN IF NOT EXISTS cover_gradient TEXT,
  ADD COLUMN IF NOT EXISTS department TEXT,
  ADD COLUMN IF NOT EXISTS title TEXT,
  ADD COLUMN IF NOT EXISTS bio TEXT,
  ADD COLUMN IF NOT EXISTS location TEXT,
  ADD COLUMN IF NOT EXISTS timezone TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS github TEXT,
  ADD COLUMN IF NOT EXISTS twitter TEXT,
  ADD COLUMN IF NOT EXISTS website TEXT;

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS icon_custom_emoji TEXT,
  ADD COLUMN IF NOT EXISTS related_project_ids JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS category TEXT;

ALTER TABLE public.issues
  ADD COLUMN IF NOT EXISTS milestone_id TEXT REFERENCES public.project_milestones(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS recurrence_interval INT;

ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS use_pointer_cursors BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS underline_links BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS language TEXT DEFAULT 'it',
  ADD COLUMN IF NOT EXISTS base_urls JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS agent_configs JSONB DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_issues_milestone ON public.issues(milestone_id);
CREATE INDEX IF NOT EXISTS idx_projects_folder ON public.projects(folder_id);
