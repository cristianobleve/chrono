-- Migration: 20261227010000_profile_presence.sql
-- Description: Adds presence availability status and quick status note to accounts.

ALTER TABLE public.accounts
  ADD COLUMN IF NOT EXISTS availability_status TEXT NOT NULL DEFAULT 'online' CHECK (availability_status IN ('online', 'away', 'busy', 'offline')),
  ADD COLUMN IF NOT EXISTS status_text TEXT,
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;
