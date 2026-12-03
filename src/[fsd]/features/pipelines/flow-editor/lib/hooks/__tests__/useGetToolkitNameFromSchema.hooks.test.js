// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanup, renderHook } from '@testing-library/react';

import { useGetToolkitNameFromSchema } from '../useGetToolkitNameFromSchema.hooks';

const schemaWithTools = (...tools) => ({
  properties: {
    selected_tools: { args_schemas: Object.fromEntries(tools.map(tool => [tool, {}])) },
  },
});

const shared = vi.hoisted(() => ({ applications: {} }));

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ applications: shared.applications }),
}));

vi.mock('@/[fsd]/features/toolkits', () => ({
  ToolkitsHelpers: { genToolkitName: vi.fn() },
}));

const getSelectedTools = (...args) =>
  renderHook(() => useGetToolkitNameFromSchema()).result.current.getSelectedTools(...args);

describe('useGetToolkitNameFromSchema getSelectedTools', () => {
  afterEach(() => cleanup());

  shared.applications = {
    toolkitSchemas: { jira: schemaWithTools('get_issue', 'create_issue') },
    mcpSchemas: { jira: schemaWithTools('jira_search') },
  };

  it('lists the tools of the MCP schema for a local jira MCP', () => {
    expect(getSelectedTools('jira', { local_mcp: true })).toEqual(['jira_search']);
  });

  it('lists the built-in tools for a built-in jira toolkit', () => {
    expect(getSelectedTools('jira', {})).toEqual(['get_issue', 'create_issue']);
  });

  it('lists the built-in tools for a type-only call', () => {
    expect(getSelectedTools('jira')).toEqual(['get_issue', 'create_issue']);
  });
});
