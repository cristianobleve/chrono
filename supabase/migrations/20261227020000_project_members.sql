CREATE TABLE IF NOT EXISTS public.project_members (
  project_id TEXT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('lead', 'member', 'viewer')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (project_id, account_id)
);

CREATE INDEX IF NOT EXISTS idx_project_members_account
  ON public.project_members(account_id, project_id);

ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS project_members_workspace_access ON public.project_members;
CREATE POLICY project_members_workspace_access ON public.project_members
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.projects p
      WHERE p.id = project_members.project_id
        AND public.chrono_is_workspace_member(p.workspace_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.projects p
      JOIN public.workspace_members wm
        ON wm.workspace_id = p.workspace_id
       AND wm.account_id = project_members.account_id
      WHERE p.id = project_members.project_id
        AND public.chrono_is_workspace_member(p.workspace_id)
    )
  );

INSERT INTO public.project_members (project_id, account_id, role)
SELECT id, lead_id, 'lead'
FROM public.projects
WHERE lead_id IS NOT NULL
ON CONFLICT (project_id, account_id) DO UPDATE SET role = 'lead';
