import type { NodeProviderId } from "@/types";

export type NodePluginCategory =
  | "communication"
  | "email"
  | "finance"
  | "dev"
  | "storage"
  | "automation";

export interface NodeFieldOption {
  value: string;
  label: string;
}

export interface NodeFieldDef {
  name: string;
  label: string;
  type: "text" | "password" | "url" | "textarea" | "number" | "select" | "boolean";
  required?: boolean;
  placeholder?: string;
  helpText?: string;
  defaultValue?: string | number | boolean;
  options?: NodeFieldOption[];
}

export interface NodeTriggerCatalogItem {
  id: string;
  label: string;
  description: string;
  inboundWebhook?: boolean;
  samplePayload: Record<string, unknown>;
}

export interface NodeOutputFieldDef {
  key: string;
  label: string;
  sample?: string;
}

export interface NodeActionCatalogItem {
  id: string;
  label: string;
  description: string;
  requiresConnection: boolean;
  paramFields: NodeFieldDef[];
  outputFields?: NodeOutputFieldDef[];
}

export interface NodeConnectionMaterial {
  id: string;
  workspaceId: string;
  provider: NodeProviderId;
  name: string;
  config: Record<string, string | number | boolean | null>;
  credentials: Record<string, string>;
  oauthIdentityId?: string | null;
}

export interface NodeExecutionContext {
  workspaceId: string;
  accountId: string;
  nodeId: string;
  triggerProvider: NodeProviderId;
  triggerEvent: string;
  payload: Record<string, unknown>;
  stepOutputs: Record<string, unknown>;
  connection?: NodeConnectionMaterial | null;
}

export interface NodeActionResult {
  ok: boolean;
  output?: Record<string, unknown>;
  error?: string;
}

export interface NodeTestResult {
  ok: boolean;
  message: string;
  details?: Record<string, unknown>;
}

export interface NodePluginDefinition {
  id: NodeProviderId;
  name: string;
  category: NodePluginCategory;
  description: string;
  authType: "oauth2" | "api_key" | "bot_token" | "webhook" | "none";
  credentialFields: NodeFieldDef[];
  configFields: NodeFieldDef[];
  triggers: NodeTriggerCatalogItem[];
  actions: NodeActionCatalogItem[];
  testConnection?: (connection: {
    config: Record<string, string | number | boolean | null>;
    credentials: Record<string, string>;
  }) => Promise<NodeTestResult>;
  executeAction: (
    actionId: string,
    params: Record<string, string | number | boolean | null>,
    ctx: NodeExecutionContext
  ) => Promise<NodeActionResult>;
}

export interface NodePluginCatalogEntry {
  id: NodeProviderId;
  name: string;
  category: NodePluginCategory;
  description: string;
  authType: "oauth2" | "api_key" | "bot_token" | "webhook" | "none";
  credentialFields: NodeFieldDef[];
  configFields: NodeFieldDef[];
  triggers: NodeTriggerCatalogItem[];
  actions: NodeActionCatalogItem[];
}
