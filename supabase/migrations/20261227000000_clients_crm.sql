-- Chrono Clients CRM Directory & Centralized Links
-- Run in Supabase SQL Editor or via Supabase CLI migration push.

CREATE TABLE IF NOT EXISTS public.clients (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  workspace_id TEXT NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  client_type TEXT NOT NULL DEFAULT 'company',
  status TEXT NOT NULL DEFAULT 'active',
  name TEXT NOT NULL,
  first_name TEXT,
  last_name TEXT,
  legal_form TEXT,
  company_client_id TEXT REFERENCES public.clients(id) ON DELETE SET NULL,
  company_role TEXT,
  vat_number TEXT,
  tax_code TEXT,
  sdi_code TEXT,
  pec TEXT,
  email TEXT,
  phone TEXT,
  website TEXT,
  domain TEXT,
  address_street TEXT,
  address_zip TEXT,
  address_city TEXT,
  address_province TEXT,
  address_country TEXT NOT NULL DEFAULT 'IT',
  ateco_code TEXT,
  logo_url TEXT,
  notes TEXT,
  contacts JSONB NOT NULL DEFAULT '[]'::jsonb,
  external_provider TEXT,
  external_id TEXT,
  enrichment_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT REFERENCES public.accounts(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clients_workspace_name
  ON public.clients(workspace_id, name);

CREATE INDEX IF NOT EXISTS idx_clients_workspace_vat
  ON public.clients(workspace_id, vat_number)
  WHERE vat_number IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_clients_company_ref
  ON public.clients(company_client_id)
  WHERE company_client_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_clients_external_ref
  ON public.clients(workspace_id, external_provider, external_id)
  WHERE external_provider IS NOT NULL AND external_id IS NOT NULL;

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS clients_member_all ON public.clients;
CREATE POLICY clients_member_all ON public.clients
  FOR ALL TO authenticated
  USING (public.chrono_is_workspace_member(workspace_id))
  WITH CHECK (public.chrono_is_workspace_member(workspace_id));

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS client_id TEXT REFERENCES public.clients(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_projects_client
  ON public.projects(client_id)
  WHERE client_id IS NOT NULL;

ALTER TABLE public.cost_entries
  ADD COLUMN IF NOT EXISTS client_id TEXT REFERENCES public.clients(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_cost_entries_client
  ON public.cost_entries(client_id)
  WHERE client_id IS NOT NULL;
