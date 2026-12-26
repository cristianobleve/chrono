-- Migration: 20261225000000_agent_api_and_storage.sql
-- Description: Adds workspace API keys, idempotent external_ref columns, project_updates,
-- fixes activity_logs text IDs, and provisions chrono-media public storage bucket.

-- 1. WORKSPACE API KEYS (for Antigravity agents, CLI, and external automation)
CREATE TABLE IF NOT EXISTS public.api_keys (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  workspace_id TEXT NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  scopes JSONB NOT NULL DEFAULT '["read","write","upload"]'::jsonb,
  last_used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_api_keys_workspace ON public.api_keys(workspace_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_active_hash ON public.api_keys(key_hash) WHERE revoked_at IS NULL;

ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS api_keys_member_read ON public.api_keys;
CREATE POLICY api_keys_member_read ON public.api_keys
  FOR SELECT TO authenticated
  USING (public.chrono_is_workspace_member(workspace_id));

-- 2. IDEMPOTENT EXTERNAL MAPPING FOR PROJECTS & ISSUES
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS external_ref TEXT,
  ADD COLUMN IF NOT EXISTS repo_url TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_projects_workspace_external_ref
  ON public.projects(workspace_id, external_ref)
  WHERE external_ref IS NOT NULL;

ALTER TABLE public.issues
  ADD COLUMN IF NOT EXISTS external_ref TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_issues_workspace_external_ref
  ON public.issues(workspace_id, external_ref)
  WHERE external_ref IS NOT NULL;

-- 3. PROJECT UPDATES (Structured progress updates / agent changelogs)
CREATE TABLE IF NOT EXISTS public.project_updates (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  workspace_id TEXT NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  author_id TEXT REFERENCES public.accounts(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'on_track',
  body TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'user',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_updates_project_created
  ON public.project_updates(project_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_project_updates_workspace
  ON public.project_updates(workspace_id);

ALTER TABLE public.project_updates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS project_updates_member_read ON public.project_updates;
CREATE POLICY project_updates_member_read ON public.project_updates
  FOR SELECT TO authenticated
  USING (public.chrono_is_workspace_member(workspace_id));

-- 4. FIX & EXTEND ACTIVITY LOGS (TEXT IDs matching Chrono workspaces/projects/issues/accounts)
ALTER TABLE public.activity_logs
  DROP CONSTRAINT IF EXISTS activity_logs_user_id_fkey;

ALTER TABLE public.activity_logs
  ALTER COLUMN project_id TYPE TEXT USING project_id::text,
  ALTER COLUMN issue_id TYPE TEXT USING issue_id::text,
  ALTER COLUMN user_id TYPE TEXT USING user_id::text;

ALTER TABLE public.activity_logs
  ADD COLUMN IF NOT EXISTS workspace_id TEXT REFERENCES public.workspaces(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS entity_type TEXT,
  ADD COLUMN IF NOT EXISTS entity_id TEXT,
  ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'user',
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_activity_logs_project_created
  ON public.activity_logs(project_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_activity_logs_workspace_created
  ON public.activity_logs(workspace_id, created_at DESC);

ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS activity_logs_member_read ON public.activity_logs;
CREATE POLICY activity_logs_member_read ON public.activity_logs
  FOR SELECT TO authenticated
  USING (
    workspace_id IS NOT NULL AND public.chrono_is_workspace_member(workspace_id)
  );

-- 5. SUPABASE STORAGE BUCKET FOR OPTIMIZED MEDIA (covers, icons, avatars, attachments)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'chrono-media',
  'chrono-media',
  true,
  10485760,
  ARRAY['image/webp', 'image/avif', 'image/png', 'image/jpeg', 'image/svg+xml', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS chrono_media_public_read ON storage.objects;
CREATE POLICY chrono_media_public_read ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'chrono-media');
