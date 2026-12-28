-- Migration: 20261228000000_google_oauth_vault.sql
-- Description: Dedicated Google OAuth 2.0 identities metadata, encrypted token vault,
-- single-use PKCE/CSRF state store, and strict RLS isolation.

-- 1. Single-use OAuth states (PKCE code_verifier encrypted + CSRF state hash, server-only)
CREATE TABLE IF NOT EXISTS public.node_oauth_states (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  state_hash TEXT NOT NULL UNIQUE,
  workspace_id TEXT NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  provider_family TEXT NOT NULL DEFAULT 'google',
  target_service TEXT NOT NULL CHECK (target_service IN ('google_drive', 'google_sheets', 'gmail')),
  existing_connection_id TEXT REFERENCES public.node_connections(id) ON DELETE SET NULL,
  code_verifier_encrypted TEXT NOT NULL,
  redirect_after TEXT NOT NULL DEFAULT '/settings/nodes',
  requested_scopes TEXT[] NOT NULL DEFAULT '{}'::text[],
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_node_oauth_states_expires
  ON public.node_oauth_states(expires_at);

ALTER TABLE public.node_oauth_states ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.node_oauth_states FROM anon, authenticated;

-- 2. Canonical OAuth identity per workspace & Google subject (safe metadata readable by workspace members)
CREATE TABLE IF NOT EXISTS public.node_oauth_identities (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  workspace_id TEXT NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  provider_family TEXT NOT NULL DEFAULT 'google',
  google_sub TEXT NOT NULL,
  email TEXT NOT NULL,
  display_name TEXT,
  granted_scopes TEXT[] NOT NULL DEFAULT '{}'::text[],
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'needs_reconnect', 'revoked')),
  last_error TEXT,
  token_expires_at TIMESTAMPTZ,
  refresh_lease_until TIMESTAMPTZ,
  refresh_lease_owner TEXT,
  created_by TEXT REFERENCES public.accounts(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, provider_family, google_sub)
);

CREATE INDEX IF NOT EXISTS idx_node_oauth_identities_workspace
  ON public.node_oauth_identities(workspace_id, provider_family);

ALTER TABLE public.node_oauth_identities ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.node_oauth_identities FROM anon, authenticated;

DROP POLICY IF EXISTS node_oauth_identities_member_read ON public.node_oauth_identities;
CREATE POLICY node_oauth_identities_member_read ON public.node_oauth_identities
  FOR SELECT TO authenticated
  USING (public.chrono_is_workspace_member(workspace_id));

-- 3. Encrypted OAuth token vault (refresh_token & access_token strictly isolated from client roles)
CREATE TABLE IF NOT EXISTS public.node_oauth_tokens (
  identity_id TEXT PRIMARY KEY REFERENCES public.node_oauth_identities(id) ON DELETE CASCADE,
  workspace_id TEXT NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  key_version INT NOT NULL DEFAULT 1,
  access_token_encrypted TEXT,
  refresh_token_encrypted TEXT NOT NULL,
  token_expires_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.node_oauth_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.node_oauth_tokens FROM anon, authenticated;

-- Harden existing secrets table privileges explicitly as well
REVOKE ALL ON TABLE public.node_connection_secrets FROM anon, authenticated;

-- 4. Link logical plugin connections (google_drive, google_sheets, gmail) to canonical OAuth identity
ALTER TABLE public.node_connections
  ADD COLUMN IF NOT EXISTS oauth_identity_id TEXT REFERENCES public.node_oauth_identities(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_node_connections_oauth_identity
  ON public.node_connections(oauth_identity_id)
  WHERE oauth_identity_id IS NOT NULL;
