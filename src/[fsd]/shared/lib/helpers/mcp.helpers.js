import { McpConstants } from '@/[fsd]/shared/lib/constants';

/**
 * Returns true if the given type string identifies an MCP toolkit.
 * Covers both remote MCPs ('mcp') and pre-built MCPs ('mcp_*').
 */
export const isMcpToolkitType = type =>
  type === 'mcp' || Boolean(type?.startsWith(McpConstants.MCP_PREBUILD_PREFIX));

/**
 * Returns true only for a Remote MCP toolkit — a user-connected external MCP
 * server (type === 'mcp'). Pre-built / Local MCP toolkits (type 'mcp_*', e.g.
 * the Elitea internal MCPs) are Elitea-managed and are surfaced as regular
 * toolkits, so they are NOT treated as MCPs for grouping/routing purposes.
 */
export const isRemoteMcpToolkitType = type => type === 'mcp';

/**
 * Returns true if the given toolkit item is an MCP toolkit.
 * Checks item.type and item.meta.mcp (used by pipeline nodes).
 */
export const isMcpToolkit = item => isMcpToolkitType(item?.type) || item?.meta?.mcp === true;

export const resolveToolkitSchemaByType = (type, toolkitSchemas = {}) => {
  if (!type) return undefined;
  if (toolkitSchemas[type]) return toolkitSchemas[type];
  const prefix = McpConstants.MCP_PREBUILD_PREFIX;
  if (!type.toLowerCase().startsWith(prefix)) return undefined;
  const normalize = key => prefix + key.slice(prefix.length).toLowerCase().replace(/ /g, '_');
  const wanted = normalize(type);
  const key = Object.keys(toolkitSchemas).find(
    k => k.toLowerCase().startsWith(prefix) && normalize(k) === wanted,
  );
  return key ? toolkitSchemas[key] : undefined;
};

const isLegacyLocalMcpMeta = meta =>
  meta?.mcp === true &&
  Array.isArray(meta.categories) &&
  meta.categories.length === 1 &&
  meta.categories[0] === 'MCP';

export const isLocalMcpToolkit = toolkit =>
  toolkit?.meta?.local_mcp === true || isLegacyLocalMcpMeta(toolkit?.meta);

export const getToolkitSchema = (toolkit, toolkitSchemas, mcpSchemas) =>
  isLocalMcpToolkit(toolkit)
    ? mcpSchemas?.[toolkit.type]
    : resolveToolkitSchemaByType(toolkit?.type, toolkitSchemas || {});

/** The tools a toolkit has while nothing is selected: every tool, except those the user must switch on. */
export const getDefaultTools = selectedToolsSchema => {
  const argsSchemasKeys = Object.keys(selectedToolsSchema?.args_schemas || {});
  const tools = argsSchemasKeys.length ? argsSchemasKeys : [...(selectedToolsSchema?.items?.enum || [])];
  const optInTools = selectedToolsSchema?.opt_in_tools || [];
  return tools.filter(tool => !optInTools.includes(tool));
};
