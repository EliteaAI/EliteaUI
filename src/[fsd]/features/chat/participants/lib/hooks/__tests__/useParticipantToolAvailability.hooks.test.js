// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ChatParticipantType } from '@/common/constants';
import { cleanup, renderHook } from '@testing-library/react';

import { useParticipantToolAvailability } from '../useParticipantToolAvailability.hooks';

const LOCAL_JIRA_TOOLS = ['jira_search'];
const BUILT_IN_JIRA_TOOLS = ['get_issue'];

vi.mock('@/[fsd]/features/pipelines', () => ({
  useGetToolkitNameFromSchema: () => ({
    getSelectedTools: (type, meta) => (meta?.local_mcp === true ? LOCAL_JIRA_TOOLS : BUILT_IN_JIRA_TOOLS),
  }),
}));

vi.mock('@/[fsd]/features/toolkits', () => ({
  ToolkitsHelpers: { isToolkitTypeBlocked: () => false, getToolkitTypeLabel: type => type },
}));

const someToolsAreUnavailable = tool =>
  renderHook(() =>
    useParticipantToolAvailability({
      type: ChatParticipantType.Applications,
      originalDetails: { version_details: { tools: [tool] } },
    }),
  ).result.current.someToolsAreUnavailable;

describe('useParticipantToolAvailability', () => {
  afterEach(() => cleanup());

  it('checks a local jira MCP against its own tools', () => {
    expect(
      someToolsAreUnavailable({
        type: 'jira',
        meta: { local_mcp: true },
        settings: { selected_tools: ['jira_search'] },
      }),
    ).toBe(false);
  });

  it('flags a built-in jira toolkit whose tool is gone', () => {
    expect(
      someToolsAreUnavailable({ type: 'jira', meta: {}, settings: { selected_tools: ['jira_search'] } }),
    ).toBe(true);
  });
});
