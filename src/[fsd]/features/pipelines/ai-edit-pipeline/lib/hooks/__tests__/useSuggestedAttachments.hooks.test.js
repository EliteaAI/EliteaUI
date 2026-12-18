// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useSuggestedAttachments } from '../useSuggestedAttachments.hooks';

const mocks = vi.hoisted(() => ({ fetchApplicationDetails: vi.fn(), fetchToolkitDetails: vi.fn() }));

vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 3 }));
vi.mock('@/api', () => ({
  useLazyApplicationDetailsQuery: () => [mocks.fetchApplicationDetails],
  useLazyToolkitsDetailsQuery: () => [mocks.fetchToolkitDetails],
}));

const NONE = { toolkitIds: new Set(), mcpIds: new Set(), agentIds: new Set(), pipelineIds: new Set() };

const DRAFT = {
  suggested_toolkits: [
    { id: 1, name: 'jira', type: 'jira' },
    { id: 2, name: 'github', type: 'github', project_id: 9 },
  ],
  suggested_mcp: [{ id: 5, name: 'docs-mcp', type: 'mcp' }],
  suggested_agents: [{ id: 20, name: 'helper' }],
  suggested_pipelines: [{ id: 30, name: 'flow' }],
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchToolkitDetails.mockImplementation(async ({ toolkitId }) => ({
    data: {
      id: toolkitId,
      name: `toolkit-${toolkitId}`,
      type: 'custom',
      settings: { selected_tools: ['a'] },
    },
  }));
  mocks.fetchApplicationDetails.mockImplementation(async ({ applicationId }) => ({
    data: { version_details: { id: applicationId * 10, agent_type: 'pipeline' } },
  }));
});

const build = (draft, ids) => renderHook(() => useSuggestedAttachments()).result.current(draft, ids);

describe('useSuggestedAttachments', () => {
  it('builds nothing and reads nothing when no suggestion is ticked', async () => {
    expect(await build(DRAFT, NONE)).toEqual([]);
    expect(mocks.fetchToolkitDetails).not.toHaveBeenCalled();
    expect(mocks.fetchApplicationDetails).not.toHaveBeenCalled();
  });

  it('reads only the ticked toolkits, from their own project or the selected one', async () => {
    const result = await build(DRAFT, { ...NONE, toolkitIds: new Set([1, 2]) });

    expect(mocks.fetchToolkitDetails).toHaveBeenCalledWith({ projectId: 3, toolkitId: 1 });
    expect(mocks.fetchToolkitDetails).toHaveBeenCalledWith({ projectId: 9, toolkitId: 2 });
    expect(result.map(item => item.id)).toEqual([1, 2]);
    expect(result[0].settings.available_tools).toEqual(['a']);
    expect(result[0].meta.mcp).toBe(false);
  });

  it('marks a ticked MCP server as an MCP toolkit', async () => {
    const result = await build(DRAFT, { ...NONE, mcpIds: new Set([5]) });

    expect(result).toHaveLength(1);
    expect(result[0].meta.mcp).toBe(true);
  });

  it('builds agent and pipeline entries bound to the version that was read', async () => {
    const result = await build(DRAFT, { ...NONE, agentIds: new Set([20]), pipelineIds: new Set([30]) });

    expect(result.map(item => item.settings)).toEqual([
      { application_id: 20, application_version_id: 200 },
      { application_id: 30, application_version_id: 300 },
    ]);
  });

  it('leaves out a suggestion that cannot be read and keeps the others', async () => {
    mocks.fetchToolkitDetails.mockImplementation(async ({ toolkitId }) => {
      if (toolkitId === 1) throw new Error('not found');
      return { data: { id: toolkitId, name: 'github', type: 'github' } };
    });

    const result = await build(DRAFT, { ...NONE, toolkitIds: new Set([1, 2]) });

    expect(result.map(item => item.id)).toEqual([2]);
  });
});
