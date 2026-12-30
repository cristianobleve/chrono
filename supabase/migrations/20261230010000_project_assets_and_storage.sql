-- Migration: 20261230010000_project_assets_and_storage.sql
-- Description: Adds project_assets table for S3/R2/Supabase project files, contracts,
-- signed PDFs, DDT snapshots, and issue/cost linkage with workspace & visibility RLS.

CREATE TABLE IF NOT EXISTS public.project_assets (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  workspace_id TEXT NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  issue_id TEXT REFERENCES public.issues(id) ON DELETE SET NULL,
  cost_entry_id TEXT REFERENCES public.cost_entries(id) ON DELETE SET NULL,
  client_id TEXT,
  uploaded_by TEXT REFERENCES public.accounts(id) ON DELETE SET NULL,

  title TEXT NOT NULL,
  original_filename TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general'
    CHECK (category IN ('contract', 'invoice_ddt', 'deliverable', 'design', 'media', 'general')),
  visibility TEXT NOT NULL DEFAULT 'project'
    CHECK (visibility IN ('workspace', 'project', 'restricted')),
  source_kind TEXT NOT NULL DEFAULT 'upload'
    CHECK (source_kind IN ('upload', 'ddt_generated', 'pdf_signed', 'agent', 'external_link')),

  storage_provider TEXT NOT NULL DEFAULT 'r2'
    CHECK (storage_provider IN ('r2', 's3', 'supabase', 'local', 'external')),
  bucket_id TEXT DEFAULT 'chrono-assets',
  storage_path TEXT,
  external_url TEXT,

  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes BIGINT NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  sha256_checksum TEXT,

  version INT NOT NULL DEFAULT 1,
  version_group_id TEXT NOT NULL,
  is_latest_version BOOLEAN NOT NULL DEFAULT TRUE,

  tags TEXT[] NOT NULL DEFAULT '{}',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'ready', 'archived')),

  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
  IF to_regclass('public.clients') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'project_assets_client_id_fkey'
  ) THEN
    ALTER TABLE public.project_assets
      ADD CONSTRAINT project_assets_client_id_fkey
      FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_project_assets_workspace_active
  ON public.project_assets(workspace_id, created_at DESC)
  WHERE deleted_at IS NULL AND is_latest_version = TRUE;

CREATE INDEX IF NOT EXISTS idx_project_assets_project_active
  ON public.project_assets(project_id, category, created_at DESC)
  WHERE deleted_at IS NULL AND is_latest_version = TRUE;

CREATE INDEX IF NOT EXISTS idx_project_assets_workspace_size
  ON public.project_assets(workspace_id, size_bytes)
  WHERE deleted_at IS NULL AND status = 'ready';

CREATE INDEX IF NOT EXISTS idx_project_assets_version_group
  ON public.project_assets(version_group_id, version DESC);

CREATE INDEX IF NOT EXISTS idx_project_assets_issue
  ON public.project_assets(issue_id)
  WHERE issue_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_project_assets_cost
  ON public.project_assets(cost_entry_id)
  WHERE cost_entry_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_project_assets_client
  ON public.project_assets(client_id)
  WHERE client_id IS NOT NULL;

ALTER TABLE public.project_assets ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.chrono_can_read_project_asset(
  target_workspace_id TEXT,
  target_project_id TEXT,
  target_visibility TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  jwt_email TEXT;
  has_pm_lead BOOLEAN := FALSE;
BEGIN
  IF NOT public.chrono_is_workspace_member(target_workspace_id) THEN
    RETURN FALSE;
  END IF;

  IF target_visibility <> 'restricted' THEN
    RETURN TRUE;
  END IF;

  jwt_email := lower(coalesce(auth.jwt() ->> 'email', ''));

  IF EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    JOIN public.accounts a ON a.id = wm.account_id
    WHERE wm.workspace_id = target_workspace_id
      AND lower(a.email) = jwt_email
      AND wm.role IN ('owner', 'admin')
  ) THEN
    RETURN TRUE;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.projects p
    JOIN public.accounts a ON a.id = p.lead_id
    WHERE p.id = target_project_id
      AND lower(a.email) = jwt_email
  ) THEN
    RETURN TRUE;
  END IF;

  IF to_regclass('public.project_members') IS NOT NULL THEN
    EXECUTE
      'SELECT EXISTS (
         SELECT 1
         FROM public.project_members pm
         JOIN public.accounts a ON a.id = pm.account_id
         WHERE pm.project_id = $1
           AND pm.role = ''lead''
           AND lower(a.email) = $2
       )'
    INTO has_pm_lead
    USING target_project_id, jwt_email;
    IF has_pm_lead THEN
      RETURN TRUE;
    END IF;
  END IF;

  RETURN FALSE;
END;
$$;

REVOKE ALL ON FUNCTION public.chrono_can_read_project_asset(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.chrono_can_read_project_asset(TEXT, TEXT, TEXT) TO authenticated;

DROP POLICY IF EXISTS project_assets_member_read ON public.project_assets;
CREATE POLICY project_assets_member_read ON public.project_assets
  FOR SELECT TO authenticated
  USING (public.chrono_can_read_project_asset(workspace_id, project_id, visibility));

DROP POLICY IF EXISTS project_assets_member_write ON public.project_assets;
CREATE POLICY project_assets_member_write ON public.project_assets
  FOR ALL TO authenticated
  USING (public.chrono_is_workspace_member(workspace_id))
  WITH CHECK (public.chrono_is_workspace_member(workspace_id));

-- Private Supabase fallback bucket when R2 env vars are not configured
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('chrono-assets', 'chrono-assets', false, 52428800)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit;
