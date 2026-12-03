// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanup, renderHook } from '@testing-library/react';

import { useValidateToolkitImport } from '../useValidateToolkitImport.hooks';

const shared = vi.hoisted(() => ({ toolkitSchemas: {}, mcpSchemas: {} }));

vi.mock('react-redux', () => ({
  useSelector: selector =>
    selector({ applications: { toolkitSchemas: shared.toolkitSchemas, mcpSchemas: shared.mcpSchemas } }),
}));

const BUILT_IN_JIRA_SCHEMA = {
  required: ['jira_configuration'],
  properties: { jira_configuration: {}, selected_tools: { items: { enum: ['get_issue'] } } },
};
const LOCAL_JIRA_SCHEMA = { properties: { selected_tools: { items: { enum: ['jira_search'] } } } };

const validate = tool => {
  const { result } = renderHook(() => useValidateToolkitImport());
  return result.current.validateToolkitImport(tool);
};

describe('useValidateToolkitImport', () => {
  afterEach(() => cleanup());

  it('validates a local jira MCP against its MCP schema', () => {
    shared.toolkitSchemas = { jira: BUILT_IN_JIRA_SCHEMA };
    shared.mcpSchemas = { jira: LOCAL_JIRA_SCHEMA };

    const result = validate({
      type: 'jira',
      meta: { local_mcp: true },
      settings: { selected_tools: ['jira_search'] },
    });

    expect(result).toEqual({ errors: [], isValid: true });
  });

  it('still requires jira_configuration for a built-in jira toolkit', () => {
    shared.toolkitSchemas = { jira: BUILT_IN_JIRA_SCHEMA };
    shared.mcpSchemas = { jira: LOCAL_JIRA_SCHEMA };

    const result = validate({ type: 'jira', meta: {}, settings: { selected_tools: ['get_issue'] } });

    expect(result).toEqual({ errors: ['Missing required settings: jira_configuration'], isValid: false });
  });

  it('does not apply the built-in schema to a local MCP whose server is offline', () => {
    shared.toolkitSchemas = { jira: BUILT_IN_JIRA_SCHEMA };
    shared.mcpSchemas = {};

    const result = validate({
      type: 'jira',
      meta: { mcp: true, categories: ['MCP'] },
      settings: { selected_tools: ['jira_search'] },
    });

    expect(result.errors).not.toContain('Missing required settings: jira_configuration');
  });
});
