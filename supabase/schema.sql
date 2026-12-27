-- ==============================================================================
-- CHRONO PLATFORM — COMPLETE SUPABASE POSTGRESQL SCHEMA
-- Multi-Workspace, Multi-Account, Realtime Sync Engine
-- ==============================================================================

-- 1. ACCOUNTS (User Profiles & Credentials)
CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    identifier TEXT UNIQUE,
    internal_id TEXT UNIQUE,
    name TEXT NOT NULL,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    avatar_url TEXT,
    role TEXT DEFAULT 'member', -- owner, admin, member, guest
    cover_url TEXT,
    cover_gradient TEXT,
    department TEXT,
    title TEXT,
    bio TEXT,
    location TEXT,
    timezone TEXT,
    phone TEXT,
    github TEXT,
    twitter TEXT,
    website TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. WORKSPACES
CREATE TABLE IF NOT EXISTS workspaces (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    identifier TEXT UNIQUE,
    internal_id TEXT UNIQUE,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    icon TEXT DEFAULT 'chrono',
    icon_bg TEXT DEFAULT '#121419',
    icon_color TEXT DEFAULT '#5e6ad2',
    plan TEXT DEFAULT 'Pro', -- Free, Pro, Enterprise
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. WORKSPACE MEMBERS (Many-to-Many Accounts <-> Workspaces)
CREATE TABLE IF NOT EXISTS workspace_members (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
    account_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,
    role TEXT DEFAULT 'member', -- owner, admin, member, guest
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(workspace_id, account_id)
);

CREATE TABLE IF NOT EXISTS workspace_invitations (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member', 'guest')),
    token_hash TEXT NOT NULL UNIQUE,
    invited_by TEXT REFERENCES accounts(id) ON DELETE SET NULL,
    accepted_by TEXT REFERENCES accounts(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
    accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(workspace_id, email, status)
);

CREATE TABLE IF NOT EXISTS workspace_notifications (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    recipient_account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    actor_account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT,
    href TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. TEAMS
CREATE TABLE IF NOT EXISTS teams (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    identifier TEXT UNIQUE,
    internal_id TEXT UNIQUE,
    name TEXT NOT NULL,
    key TEXT NOT NULL,
    icon TEXT DEFAULT 'zap',
    color TEXT DEFAULT '#5e6ad2',
    workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. PROJECT FOLDERS / LISTS
CREATE TABLE IF NOT EXISTS project_folders (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    icon TEXT DEFAULT 'folder',
    color TEXT DEFAULT '#5e6ad2',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5b. ISSUE LISTS
CREATE TABLE IF NOT EXISTS issue_lists (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    color TEXT DEFAULT '#5e6ad2',
    icon TEXT,
    filters JSONB DEFAULT '{}'::jsonb,
    sort_by TEXT DEFAULT 'createdAt',
    sort_dir TEXT DEFAULT 'desc',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. PROJECTS
CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    identifier TEXT NOT NULL, -- e.g. "PRJ-1"
    internal_id TEXT NOT NULL, -- e.g. "prj_casd_98f"
    workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
    team_id TEXT REFERENCES teams(id) ON DELETE SET NULL,
    folder_id TEXT REFERENCES project_folders(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    summary TEXT,
    description TEXT,
    status TEXT DEFAULT 'Planned', -- Planned, In Progress, Completed, Backlog, Paused, Canceled
    priority TEXT DEFAULT 'none', -- urgent, high, medium, low, none
    lead_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
    start_date TIMESTAMPTZ,
    target_date TIMESTAMPTZ,
    icon TEXT,
    icon_bg TEXT DEFAULT '#2a0808',
    icon_color TEXT DEFAULT '#e53e3e',
    icon_symbol TEXT,
    icon_custom_emoji TEXT,
    icon_shape TEXT DEFAULT 'squircle',
    cover_url TEXT,
    cover_gradient TEXT,
    parent_project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
    related_project_ids JSONB DEFAULT '[]'::jsonb,
    category TEXT,
    external_ref TEXT,
    repo_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(workspace_id, slug)
);

-- 7. CLIENT DIRECTORY AND PROJECT CLIENT LINKS
CREATE TABLE IF NOT EXISTS clients (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    client_type TEXT NOT NULL DEFAULT 'company',
    status TEXT NOT NULL DEFAULT 'active',
    name TEXT NOT NULL,
    first_name TEXT,
    last_name TEXT,
    legal_form TEXT,
    company_client_id TEXT REFERENCES clients(id) ON DELETE SET NULL,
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
    created_by TEXT REFERENCES accounts(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (id, workspace_id)
);
CREATE INDEX IF NOT EXISTS idx_clients_workspace_name
    ON clients(workspace_id, name);
CREATE UNIQUE INDEX IF NOT EXISTS idx_clients_id_workspace
    ON clients(id, workspace_id);

ALTER TABLE projects
    ADD COLUMN IF NOT EXISTS client_id TEXT REFERENCES clients(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_projects_id_workspace
    ON projects(id, workspace_id);
CREATE INDEX IF NOT EXISTS idx_projects_client
    ON projects(client_id)
    WHERE client_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS project_clients (
    project_id TEXT NOT NULL,
    client_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (project_id, client_id),
    FOREIGN KEY (project_id, workspace_id)
        REFERENCES projects(id, workspace_id) ON DELETE CASCADE,
    FOREIGN KEY (client_id, workspace_id)
        REFERENCES clients(id, workspace_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_project_clients_client
    ON project_clients(workspace_id, client_id);

INSERT INTO project_clients (project_id, client_id, workspace_id)
SELECT p.id, p.client_id, p.workspace_id
FROM projects p
JOIN clients c
  ON c.id = p.client_id
 AND c.workspace_id = p.workspace_id
WHERE p.client_id IS NOT NULL
ON CONFLICT (project_id, client_id) DO NOTHING;

-- 7. PROJECT MEMBERS
CREATE TABLE IF NOT EXISTS project_members (
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('lead', 'member', 'viewer')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (project_id, account_id)
);
CREATE INDEX IF NOT EXISTS idx_project_members_account
    ON project_members(account_id, project_id);

-- 8. PROJECT MILESTONES
CREATE TABLE IF NOT EXISTS project_milestones (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    target_date TIMESTAMPTZ,
    completed BOOLEAN DEFAULT FALSE,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. PROJECT LINKS
CREATE TABLE IF NOT EXISTS project_links (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    category TEXT DEFAULT 'web',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. TAGS
CREATE TABLE IF NOT EXISTS tags (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    color TEXT DEFAULT '#5e6ad2',
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. ISSUES / TASKS
CREATE TABLE IF NOT EXISTS issues (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    identifier TEXT NOT NULL, -- e.g. "CHR-1"
    internal_id TEXT,
    workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
    team_id TEXT REFERENCES teams(id) ON DELETE CASCADE,
    project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
    milestone_id TEXT REFERENCES project_milestones(id) ON DELETE SET NULL,
    parent_issue_id TEXT REFERENCES issues(id) ON DELETE SET NULL,
    assignee_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
    creator_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT DEFAULT 'todo', -- backlog, todo, in_progress, done, canceled
    priority TEXT DEFAULT 'none', -- urgent, high, medium, low, none
    due_date TIMESTAMPTZ,
    due_time TEXT,
    reminder_date TIMESTAMPTZ,
    reminder_time TEXT,
    recurrence TEXT DEFAULT 'none', -- none, daily, weekly, monthly, custom
    recurrence_days JSONB DEFAULT '[]'::jsonb,
    recurrence_interval INT,
    eisenhower_quadrant TEXT, -- q1, q2, q3, q4
    labels JSONB DEFAULT '[]'::jsonb,
    tags JSONB DEFAULT '[]'::jsonb,
    estimate INT,
    sort_order FLOAT DEFAULT 0,
    external_ref TEXT,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. HABITS
CREATE TABLE IF NOT EXISTS habits (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
    account_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    category TEXT DEFAULT 'general',
    icon TEXT DEFAULT 'flame',
    color TEXT DEFAULT '#5e6ad2',
    frequency TEXT DEFAULT 'daily',
    target_days JSONB DEFAULT '[1,2,3,4,5,6,7]'::jsonb,
    completed_dates JSONB DEFAULT '[]'::jsonb,
    streak INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. POMODORO SESSIONS
CREATE TABLE IF NOT EXISTS pomodoro_sessions (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
    account_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,
    issue_id TEXT REFERENCES issues(id) ON DELETE SET NULL,
    duration INT NOT NULL, -- in seconds
    type TEXT DEFAULT 'focus', -- focus, short_break, long_break
    completed_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. USER PREFERENCES
CREATE TABLE IF NOT EXISTS user_preferences (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    account_id TEXT UNIQUE REFERENCES accounts(id) ON DELETE CASCADE,
    default_home_view TEXT DEFAULT 'agent',
    display_names TEXT DEFAULT 'username',
    first_day_of_week TEXT DEFAULT 'monday',
    convert_emoticons BOOLEAN DEFAULT TRUE,
    send_comments_on TEXT DEFAULT 'ctrl_enter',
    font_size TEXT DEFAULT 'default',
    use_pointer_cursors BOOLEAN DEFAULT TRUE,
    underline_links BOOLEAN DEFAULT FALSE,
    theme TEXT DEFAULT 'dark',
    language TEXT DEFAULT 'it',
    ai_model TEXT DEFAULT 'gemini-2.5-flash',
    api_keys JSONB DEFAULT '{}'::jsonb,
    base_urls JSONB DEFAULT '{}'::jsonb,
    agent_configs JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create Indexes for Super-fast Lookups
CREATE INDEX IF NOT EXISTS idx_projects_workspace ON projects(workspace_id);
CREATE INDEX IF NOT EXISTS idx_projects_workspace_updated ON projects(workspace_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_issues_workspace ON issues(workspace_id);
CREATE INDEX IF NOT EXISTS idx_issues_workspace_created ON issues(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_issues_project ON issues(project_id);
CREATE INDEX IF NOT EXISTS idx_issues_status ON issues(status);
CREATE INDEX IF NOT EXISTS idx_habits_workspace ON habits(workspace_id);
CREATE INDEX IF NOT EXISTS idx_habits_workspace_created ON habits(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tags_workspace ON tags(workspace_id);
CREATE INDEX IF NOT EXISTS idx_project_milestones_project_sort ON project_milestones(project_id, sort_order, target_date);
CREATE INDEX IF NOT EXISTS idx_project_links_project ON project_links(project_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_ws ON workspace_members(workspace_id);
-- 14. WORKSPACE API KEYS
CREATE TABLE IF NOT EXISTS api_keys (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    key_prefix TEXT NOT NULL,
    key_hash TEXT NOT NULL UNIQUE,
    scopes JSONB NOT NULL DEFAULT '["read","write","upload"]'::jsonb,
    last_used_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 15. PROJECT UPDATES
CREATE TABLE IF NOT EXISTS project_updates (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    author_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'on_track',
    body TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'user',
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 16. ACTIVITY LOGS
CREATE TABLE IF NOT EXISTS activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
    project_id TEXT,
    issue_id TEXT,
    user_id TEXT,
    entity_type TEXT,
    entity_id TEXT,
    action TEXT NOT NULL,
    details TEXT,
    source TEXT DEFAULT 'user',
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workspace_members_acc ON workspace_members(account_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_workspace ON api_keys(workspace_id);
CREATE INDEX IF NOT EXISTS idx_project_updates_project_created ON project_updates(project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_project_created ON activity_logs(project_id, created_at DESC);

-- 17. NODE CONNECTIONS & ENCRYPTED SECRETS
CREATE TABLE IF NOT EXISTS node_connections (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    provider TEXT NOT NULL,
    name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    auth_type TEXT NOT NULL DEFAULT 'api_key',
    config JSONB NOT NULL DEFAULT '{}'::jsonb,
    has_credentials BOOLEAN NOT NULL DEFAULT FALSE,
    credential_hint TEXT,
    created_by TEXT REFERENCES accounts(id) ON DELETE SET NULL,
    last_tested_at TIMESTAMPTZ,
    last_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS node_connection_secrets (
    connection_id TEXT PRIMARY KEY REFERENCES node_connections(id) ON DELETE CASCADE,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    credentials_encrypted TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. WORKFLOW NODES & EXECUTION LOGS
CREATE TABLE IF NOT EXISTS nodes (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    description TEXT,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    trigger_provider TEXT NOT NULL,
    trigger_event TEXT NOT NULL,
    trigger_connection_id TEXT REFERENCES node_connections(id) ON DELETE SET NULL,
    trigger_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    inbound_token_hash TEXT,
    steps JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_by TEXT REFERENCES accounts(id) ON DELETE SET NULL,
    last_run_at TIMESTAMPTZ,
    run_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS node_runs (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    node_id TEXT REFERENCES nodes(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'running',
    trigger_event TEXT NOT NULL,
    idempotency_key TEXT,
    input_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    output_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    error_message TEXT,
    duration_ms INT,
    executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. COST ENTRIES (DDT / FATTURE IN CLOUD)
CREATE TABLE IF NOT EXISTS cost_entries (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    issue_id TEXT REFERENCES issues(id) ON DELETE SET NULL,
    created_by TEXT REFERENCES accounts(id) ON DELETE SET NULL,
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

CREATE INDEX IF NOT EXISTS idx_node_connections_workspace ON node_connections(workspace_id);
CREATE INDEX IF NOT EXISTS idx_nodes_workspace ON nodes(workspace_id);
CREATE INDEX IF NOT EXISTS idx_node_runs_workspace_exec ON node_runs(workspace_id, executed_at DESC);
CREATE INDEX IF NOT EXISTS idx_cost_entries_project ON cost_entries(project_id, entry_date DESC);
