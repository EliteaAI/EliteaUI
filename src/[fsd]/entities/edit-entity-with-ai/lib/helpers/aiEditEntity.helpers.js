export const resolveEntityType = item => {
  if (item.type === 'application') return item.agent_type === 'pipeline' ? 'pipeline' : 'agent';

  switch (item.type) {
    case 'skill':
      return 'skill';
    case 'mcp':
      return 'mcp';
    default:
      return 'toolkit';
  }
};

/**
 * Splits items into skills and everything else (toolkits, MCP servers, agents, pipelines), keeping the order.
 * `getEntityType` tells the type of an item, `item.entityType` by default.
 */
export const splitToolsAndSkills = (items = [], getEntityType = item => item?.entityType) =>
  items.reduce(
    (groups, item) => {
      if (getEntityType(item) === 'skill') groups.skills.push(item);
      else groups.tools.push(item);
      return groups;
    },
    { tools: [], skills: [] },
  );

/**
 * Keys (`type:id`) of everything an AI draft suggests, across toolkits, MCP servers, agents, pipelines and
 * skills. The same key format `resolveEntityType` produces for the current tools.
 */
export const getSuggestedToolKeys = draft =>
  new Set([
    ...(draft?.suggested_toolkits || []).map(t => `toolkit:${t.id}`),
    ...(draft?.suggested_mcp || []).map(m => `mcp:${m.id}`),
    ...(draft?.suggested_agents || []).map(a => `agent:${a.id}`),
    ...(draft?.suggested_pipelines || []).map(p => `pipeline:${p.id}`),
    ...(draft?.suggested_skills || []).map(s => `skill:${s.id}`),
  ]);

/**
 * What an entity has attached right now, as one list: its tools (an agent or pipeline tool is identified by
 * the application it points to, and keeps its own id as `toolRecordId`, the id the validation errors use)
 * followed by its skills (identified by `skill_id`).
 */
export const snapshotCurrentTools = (tools = [], skills = []) => [
  ...tools.map(t =>
    t.type === 'application' ? { ...t, id: t.settings?.application_id ?? t.id, toolRecordId: t.id } : t,
  ),
  ...skills.map(s => ({ ...s, id: s.skill_id, type: 'skill' })),
];
