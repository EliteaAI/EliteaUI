const RUN_AGENT_TITLE = 'Run agent';
const RUN_AGENT_DEFAULT_DISPLAY_NAME = 'Run Agent';

const DISCOVERY_TOOL_TITLES = {
  search_capabilities: 'Search capabilities',
  load_toolkit: 'Load toolkit',
  invoke_discovered_tool: 'Discovered tool',
};

const runAgentTitle = (action, separator) => {
  const agentName = action.toolMeta?.display_name || action.original_name;
  return agentName && agentName !== RUN_AGENT_DEFAULT_DISPLAY_NAME
    ? `${RUN_AGENT_TITLE}${separator}${agentName}`
    : RUN_AGENT_TITLE;
};

const DISCOVERY_TOOLKIT_NAMES = ['capability_search', 'capability_toolkits', 'capability_run'];

const isDiscoveryAction = action =>
  DISCOVERY_TOOLKIT_NAMES.includes(action?.toolMeta?.toolkit_name) ||
  (typeof action?.toolMeta?.discovered_ref === 'string' && action.toolMeta.discovered_ref !== '');

export const getDiscoveryToolTitle = (action, separator) => {
  if (action?.type !== 'tool' || !isDiscoveryAction(action)) return null;
  if (action.name === 'run_agent') return runAgentTitle(action, separator);
  return DISCOVERY_TOOL_TITLES[action.name] ?? null;
};

export const getBuilderRunTitle = (action, separator) => {
  if (action?.type !== 'tool') return null;
  const ranAgent = action.toolMeta?.ran_agent;
  const agentName = typeof ranAgent === 'string' ? ranAgent.trim() : '';
  return agentName ? `${RUN_AGENT_TITLE}${separator}${agentName}` : null;
};

export const discoveredByModelLabel = (name, ref) => `Discovered by the model — ${name} (${ref})`;

export const PERSONAL_CREDENTIAL_LABEL = 'using your personal credential';

export const usesPersonalCredential = action => action?.toolMeta?.personal_credential === true;

export const isMetaToolAction = action =>
  Boolean(
    action?.name?.includes('invoke_tool') ||
    action?.name?.includes('list_toolkits') ||
    (action?.name === 'invoke_discovered_tool' && isDiscoveryAction(action)),
  );
