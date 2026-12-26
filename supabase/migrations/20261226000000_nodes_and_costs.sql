-- Migration: 20261226000000_nodes_and_costs.sql
-- Description: Adds pluggable Nodes integration tables (connections, encrypted server secrets,
-- workflow nodes, execution runs) and structured cost_entries for DDT/invoice export.

-- 1. NODE CONNECTIONS (Public workspace metadata only - zero secret fields)
CREATE TABLE IF NOT EXISTS public.node_connections (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  workspace_id TEXT NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  auth_type TEXT NOT NULL DEFAULT 'api_key',
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  has_credentials BOOLEAN NOT NULL DEFAULT FALSE,
  credential_hint TEXT,
  created_by TEXT REFERENCES public.accounts(id) ON DELETE SET NULL,
  last_tested_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_node_connections_workspace
  ON public.node_connections(workspace_id);

CREATE INDEX IF NOT EXISTS idx_node_connections_provider
  ON public.node_connections(workspace_id, provider);

ALTER TABLE public.node_connections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS node_connections_member_read ON public.node_connections;
CREATE POLICY node_connections_member_read ON public.node_connections
  FOR SELECT TO authenticated
  USING (public.chrono_is_workspace_member(workspace_id));

-- 2. NODE CONNECTION SECRETS (Server-only encrypted blobs, never readable by client RLS)
CREATE TABLE IF NOT EXISTS public.node_connection_secrets (
  connection_id TEXT PRIMARY KEY REFERENCES public.node_connections(id) ON DELETE CASCADE,
  workspace_id TEXT NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  credentials_encrypted TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.node_connection_secrets ENABLE ROW LEVEL SECURITY;

-- 3. NODES (Automation workflows connecting triggers -> transforms -> actions)
CREATE TABLE IF NOT EXISTS public.nodes (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  workspace_id TEXT NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id TEXT REFERENCES public.projects(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  trigger_provider TEXT NOT NULL,
  trigger_event TEXT NOT NULL,
  trigger_connection_id TEXT REFERENCES public.node_connections(id) ON DELETE SET NULL,
  trigger_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  inbound_token_hash TEXT,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by TEXT REFERENCES public.accounts(id) ON DELETE SET NULL,
  last_run_at TIMESTAMPTZ,
  run_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_nodes_workspace
  ON public.nodes(workspace_id);

CREATE INDEX IF NOT EXISTS idx_nodes_trigger_lookup
  ON public.nodes(workspace_id, trigger_provider, trigger_event)
  WHERE enabled = TRUE;

ALTER TABLE public.nodes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS nodes_member_read ON public.nodes;
CREATE POLICY nodes_member_read ON public.nodes
  FOR SELECT TO authenticated
  USING (public.chrono_is_workspace_member(workspace_id));

-- 4. NODE RUNS (Execution audit trail and idempotency)
CREATE TABLE IF NOT EXISTS public.node_runs (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  workspace_id TEXT NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  node_id TEXT REFERENCES public.nodes(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'running',
  trigger_event TEXT NOT NULL,
  idempotency_key TEXT,
  input_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  output_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT,
  duration_ms INT,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_node_runs_workspace_exec
  ON public.node_runs(workspace_id, executed_at DESC);

CREATE INDEX IF NOT EXISTS idx_node_runs_node_exec
  ON public.node_runs(node_id, executed_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_node_runs_idempotency
  ON public.node_runs(node_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

ALTER TABLE public.node_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS node_runs_member_read ON public.node_runs;
CREATE POLICY node_runs_member_read ON public.node_runs
  FOR SELECT TO authenticated
  USING (public.chrono_is_workspace_member(workspace_id));

-- 5. COST ENTRIES (Structured project/issue costs, materials, labor, and DDT/invoice links)
CREATE TABLE IF NOT EXISTS public.cost_entries (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  workspace_id TEXT NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  issue_id TEXT REFERENCES public.issues(id) ON DELETE SET NULL,
  created_by TEXT REFERENCES public.accounts(id) ON DELETE SET NULL,
  entry_type TEXT NOT NULL DEFAULT 'cost',
  description TEXT NOT NULL,
  quantity NUMERIC(12,3) NOT NULL DEFAULT 1,
  unit TEXT NOT NULL DEFAULT 'pz',
  unit_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  vat_rate NUMERIC(5,2) NOT NULL DEFAULT 22,
  currency TEXT NOT NULL DEFAULT 'EUR',
  counterparty_name TEXT,
  counterparty_vat TEXT,
  document_ref TEXT,
  attachment_url TEXT,
  external_doc_provider TEXT,
  external_doc_id TEXT,
  external_doc_url TEXT,
  sync_status TEXT NOT NULL DEFAULT 'draft',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cost_entries_workspace
  ON public.cost_entries(workspace_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cost_entries_project
  ON public.cost_entries(project_id, entry_date DESC);

CREATE INDEX IF NOT EXISTS idx_cost_entries_issue
  ON public.cost_entries(issue_id)
  WHERE issue_id IS NOT NULL;

ALTER TABLE public.cost_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cost_entries_member_all ON public.cost_entries;
CREATE POLICY cost_entries_member_all ON public.cost_entries
  FOR ALL TO authenticated
  USING (public.chrono_is_workspace_member(workspace_id))
  WITH CHECK (public.chrono_is_workspace_member(workspace_id));
