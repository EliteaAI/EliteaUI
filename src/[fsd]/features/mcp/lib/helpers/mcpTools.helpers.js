export const toAvailableTools = (tools, argsSchemas) =>
  tools.map(tool => {
    const name = tool.name || tool;
    return {
      label: name,
      value: name,
      args_schema: argsSchemas?.[name] || tool.inputSchema || tool.args_schema || null,
      description: tool.description || '',
    };
  });

export const withoutUnchangedAvailableTools = (settings, savedSettings) => {
  const isUnchanged =
    settings?.available_mcp_tools !== undefined &&
    settings.url === savedSettings?.url &&
    JSON.stringify(settings.available_mcp_tools) === JSON.stringify(savedSettings?.available_mcp_tools);
  if (!isUnchanged) return settings;

  const changedSettings = { ...settings };
  delete changedSettings.available_mcp_tools;
  return changedSettings;
};
