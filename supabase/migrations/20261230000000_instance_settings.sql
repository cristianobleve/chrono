-- Migration: 20261230000000_instance_settings.sql
-- Description: Stores runtime public instance identity (slug, name, landing toggle, theme defaults)
-- and AES-256-GCM encrypted server configuration (R2, SMTP, AI, OAuth) managed by /setup.

CREATE TABLE IF NOT EXISTS public.instance_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  public_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  secrets_encrypted TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID
);

ALTER TABLE public.instance_settings ENABLE ROW LEVEL SECURITY;
-- Intentionally zero anon/authenticated policies: accessed strictly server-side via service_role.
