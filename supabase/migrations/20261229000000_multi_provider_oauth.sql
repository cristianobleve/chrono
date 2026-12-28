-- Migration: 20261229000000_multi_provider_oauth.sql
-- Description: Extends OAuth vault tables (node_oauth_states, node_oauth_identities,
-- node_oauth_tokens) beyond Google to support multi-provider OAuth 2.0 integrations
-- (Vercel, GitHub, GitLab, Linear, Notion, Supabase, Fatture in Cloud, Slack, Discord),
-- including providers that issue long-lived access tokens without refresh_token.

-- 1. Widen target_service check constraint on node_oauth_states
ALTER TABLE public.node_oauth_states
  DROP CONSTRAINT IF EXISTS node_oauth_states_target_service_check;

ALTER TABLE public.node_oauth_states
  ADD CONSTRAINT node_oauth_states_target_service_check
  CHECK (target_service ~ '^[a-z0-9_-]{2,64}$');

-- 2. Add non-secret provider metadata (workspace name, team, guild, login handle) on identities
ALTER TABLE public.node_oauth_identities
  ADD COLUMN IF NOT EXISTS provider_metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 3. Allow nullable refresh_token_encrypted for providers issuing non-expiring tokens (GitHub OAuth App, Notion, Slack Bot)
ALTER TABLE public.node_oauth_tokens
  ALTER COLUMN refresh_token_encrypted DROP NOT NULL;
