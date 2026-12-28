ALTER TABLE public.cost_entries
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_cost_entries_idempotency
  ON public.cost_entries(workspace_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;
