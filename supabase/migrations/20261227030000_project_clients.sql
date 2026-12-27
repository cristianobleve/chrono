-- Support multiple client/entity relationships per project while retaining projects.client_id.

CREATE UNIQUE INDEX IF NOT EXISTS idx_projects_id_workspace
  ON public.projects(id, workspace_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_clients_id_workspace
  ON public.clients(id, workspace_id);

CREATE TABLE IF NOT EXISTS public.project_clients (
  project_id TEXT NOT NULL,
  client_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (project_id, client_id),
  FOREIGN KEY (project_id, workspace_id)
    REFERENCES public.projects(id, workspace_id) ON DELETE CASCADE,
  FOREIGN KEY (client_id, workspace_id)
    REFERENCES public.clients(id, workspace_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_project_clients_client
  ON public.project_clients(workspace_id, client_id);

INSERT INTO public.project_clients (project_id, client_id, workspace_id)
SELECT p.id, p.client_id, p.workspace_id
FROM public.projects p
JOIN public.clients c
  ON c.id = p.client_id
 AND c.workspace_id = p.workspace_id
WHERE p.client_id IS NOT NULL
ON CONFLICT (project_id, client_id) DO NOTHING;

ALTER TABLE public.project_clients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS project_clients_member_all ON public.project_clients;
CREATE POLICY project_clients_member_all ON public.project_clients
  FOR ALL TO authenticated
  USING (public.chrono_is_workspace_member(workspace_id))
  WITH CHECK (public.chrono_is_workspace_member(workspace_id));
