// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useGetToolkitNameFromSchema } from '@/[fsd]/features/pipelines/flow-editor/lib/hooks/useGetToolkitNameFromSchema.hooks';
import { cleanup, renderHook } from '@testing-library/react';

import { buildToolkitAttachment } from '../attachmentTool.helpers';

const schemaWithTools = (...tools) => ({
  properties: {
    selected_tools: { args_schemas: Object.fromEntries(tools.map(tool => [tool, {}])) },
  },
});

const APPLICATIONS = {
  toolkitSchemas: { jira: schemaWithTools('get_issue') },
  mcpSchemas: { jira: schemaWithTools('jira_search') },
};

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ applications: APPLICATIONS }),
}));

vi.mock('@/[fsd]/features/toolkits', () => ({
  ToolkitsHelpers: { genToolkitName: vi.fn() },
}));

const LOCAL_JIRA = { id: 7, type: 'jira', name: 'My Jira', meta: { local_mcp: true } };
const LEGACY_LOCAL_JIRA = { id: 8, type: 'jira', name: 'Old Jira', meta: { mcp: true, categories: ['MCP'] } };
const BUILT_IN_JIRA = { id: 9, type: 'jira', name: 'Jira', meta: {} };

describe('buildToolkitAttachment meta', () => {
  afterEach(() => cleanup());

  it('marks a local MCP toolkit and keeps mcp as passed', () => {
    expect(buildToolkitAttachment(LOCAL_JIRA, { mcp: true }).meta).toEqual({ mcp: true, local_mcp: true });
  });

  it('marks a legacy local MCP row', () => {
    expect(buildToolkitAttachment(LEGACY_LOCAL_JIRA, { mcp: true }).meta).toEqual({
      mcp: true,
      local_mcp: true,
    });
  });

  it('leaves a built-in toolkit with mcp only', () => {
    expect(buildToolkitAttachment(BUILT_IN_JIRA).meta).toEqual({ mcp: false });
  });

  it('lets the attached local jira resolve the tools of its MCP schema', () => {
    const attachment = buildToolkitAttachment(LOCAL_JIRA, { mcp: true });
    const { getSelectedTools } = renderHook(() => useGetToolkitNameFromSchema()).result.current;

    expect(getSelectedTools(attachment.type, attachment.meta)).toEqual(['jira_search']);
  });
});
