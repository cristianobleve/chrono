import type { NodeProviderId } from "@/types";
import type { NodePluginCatalogEntry, NodePluginDefinition } from "@/lib/nodes/types";
import { chronoPlugin } from "@/lib/nodes/plugins/chronoPlugin";
import { discordPlugin } from "@/lib/nodes/plugins/discordPlugin";
import { telegramPlugin } from "@/lib/nodes/plugins/telegramPlugin";
import { gmailPlugin } from "@/lib/nodes/plugins/gmailPlugin";
import { fattureInCloudPlugin } from "@/lib/nodes/plugins/fattureInCloudPlugin";
import { ddtPdfPlugin } from "@/lib/nodes/plugins/ddtPdfPlugin";
import { webhookPlugin } from "@/lib/nodes/plugins/webhookPlugin";
import { githubPlugin } from "@/lib/nodes/plugins/githubPlugin";
import {
  googleDrivePlugin,
  googleSheetsPlugin,
} from "@/lib/nodes/plugins/googleWorkspacePlugin";
import { aiParserPlugin } from "@/lib/nodes/plugins/aiParserPlugin";

const ALL_PLUGINS: NodePluginDefinition[] = [
  chronoPlugin,
  discordPlugin,
  gmailPlugin,
  telegramPlugin,
  fattureInCloudPlugin,
  ddtPdfPlugin,
  webhookPlugin,
  aiParserPlugin,
  githubPlugin,
  googleDrivePlugin,
  googleSheetsPlugin,
];

const PLUGIN_MAP = new Map<NodeProviderId, NodePluginDefinition>(
  ALL_PLUGINS.map((plugin) => [plugin.id, plugin])
);

export function getNodePlugin(providerId: string): NodePluginDefinition | null {
  return PLUGIN_MAP.get(providerId as NodeProviderId) || null;
}

export function listNodePlugins(): NodePluginDefinition[] {
  return ALL_PLUGINS;
}

export function listNodeCatalog(): NodePluginCatalogEntry[] {
  return ALL_PLUGINS.map((plugin) => ({
    id: plugin.id,
    name: plugin.name,
    category: plugin.category,
    description: plugin.description,
    authType: plugin.authType,
    credentialFields: plugin.credentialFields,
    configFields: plugin.configFields,
    triggers: plugin.triggers,
    actions: plugin.actions,
  }));
}
