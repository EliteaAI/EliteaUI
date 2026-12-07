// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ChatParticipantType } from '@/common/constants';
import { cleanup, renderHook } from '@testing-library/react';

import { useSlashMention } from '../useSlashMention.hooks';

const BUILT_IN_JIRA_SCHEMA = { title: 'built-in Jira' };
const LOCAL_JIRA_SCHEMA = { title: 'local jira MCP' };

vi.mock('@/[fsd]/features/toolkits', () => ({
  useGetCurrentToolkitSchemas: () => ({
    toolkitSchemas: { jira: BUILT_IN_JIRA_SCHEMA },
    mcpSchemas: { jira: LOCAL_JIRA_SCHEMA },
  }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useIsMcpVisible: () => true }));
vi.mock('@/common/toolkitUtils', () => ({
  getToolIconByType: (type, theme, { toolSchema }) => toolSchema?.title,
}));
vi.mock('../useSlashCommandHandler.hooks', () => ({ useSlashCommandHandler: () => ({}) }));
vi.mock('../useSlashHighlights.hooks', () => ({ useSlashHighlights: () => ({}) }));

const iconOf = meta =>
  renderHook(() =>
    useSlashMention({
      chatInput: { current: null },
      activeConversation: {
        participants: [
          {
            entity_name: ChatParticipantType.Toolkits,
            entity_meta: { id: 1, project_id: 2 },
            entity_settings: { toolkit_type: 'jira' },
            meta,
          },
        ],
      },
    }),
  ).result.current.participantToolkits[0].icon_meta.component;

describe('useSlashMention participant toolkit icons', () => {
  afterEach(() => cleanup());

  it('uses the MCP schema icon for a local jira MCP participant', () => {
    expect(iconOf({ mcp: true, local_mcp: true, name: 'My Jira' })).toBe(LOCAL_JIRA_SCHEMA.title);
  });

  it('uses the built-in schema icon for a built-in jira participant', () => {
    expect(iconOf({ name: 'Jira' })).toBe(BUILT_IN_JIRA_SCHEMA.title);
  });
});
