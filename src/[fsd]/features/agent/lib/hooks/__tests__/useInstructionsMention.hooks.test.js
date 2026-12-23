// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useInstructionsMention } from '../useInstructionsMention.hooks';

const mocks = vi.hoisted(() => ({
  toolsValidationInfo: {},
  createMentionCmExtension: vi.fn(() => []),
  parseMentionRanges: vi.fn(() => []),
}));

vi.mock('@mui/material', () => ({ useTheme: () => ({ palette: { text: { info: '#000' } } }) }));
vi.mock('@/[fsd]/features/mcp', () => ({
  McpAuthConstants: { MCP_TOKEN_CHANGE_EVENT: 'mcp-token-change' },
  McpAuthHelpers: { getAccessToken: () => null, isPrebuildMcpType: () => false },
}));
vi.mock('@/[fsd]/shared/lib/constants', () => ({
  MentionConstants: { MentionPhase: { Idle: 'idle', Items: 'items', Tools: 'tools' } },
}));
vi.mock('@/[fsd]/shared/lib/utils', () => ({
  createMentionCmExtension: mocks.createMentionCmExtension,
  getItemDescription: tool => tool.description || '',
  isToolkitItem: tool => tool.type !== 'application',
  parseMentionRanges: mocks.parseMentionRanges,
}));
vi.mock('@/hooks/application/useValidateApplicationVersion', () => ({
  useToolsValidationInfo: () => ({ toolsValidationInfo: mocks.toolsValidationInfo }),
}));
vi.mock('../useInstructionsSlashCommand.hooks', () => ({
  useInstructionsSlashCommand: () => ({
    phase: 'idle',
    itemQuery: '',
    toolQuery: '',
    selectedItem: null,
    committedMentions: [],
    onKeyDown: vi.fn(),
    syncWithValue: vi.fn(),
    selectItem: vi.fn(),
    commitMention: vi.fn(),
    resetSlash: vi.fn(),
    initCommittedMentions: vi.fn(),
    mentionAnchorRef: { current: null },
  }),
}));

const renderMention = tools =>
  renderHook(() =>
    useInstructionsMention({
      fileReaderRef: { current: null },
      applicationId: 1,
      projectId: 2,
      versionDetails: { id: 10, instructions: '', tools },
    }),
  );

describe('useInstructionsMention mentionable items', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.toolsValidationInfo = {};
  });

  it('lists the named tools sorted by name', () => {
    const { result } = renderMention([
      { id: 2, name: 'Zeta toolkit', type: 'github' },
      { id: 1, name: 'Alpha toolkit', type: 'jira' },
    ]);

    expect(result.current.mentionableItems.map(item => item.name)).toEqual(['Alpha toolkit', 'Zeta toolkit']);
  });

  it('leaves out a tool that is still only an id, instead of crashing on its missing name', () => {
    // What the version cache holds for a toolkit attached before its details are known
    const { result } = renderMention([
      { id: 8, type: undefined, name: undefined, description: undefined, settings: undefined },
      { id: 4, type: undefined, name: undefined, description: undefined, settings: undefined },
    ]);

    expect(result.current.mentionableItems).toEqual([]);
  });

  it('keeps the named tools when nameless ones sit between them', () => {
    const { result } = renderMention([
      { id: 8 },
      { id: 2, name: 'Zeta toolkit', type: 'github' },
      { id: 4 },
      { id: 1, name: 'Alpha toolkit', type: 'jira' },
    ]);

    expect(result.current.mentionableItems.map(item => item.name)).toEqual(['Alpha toolkit', 'Zeta toolkit']);
  });

  it('leaves out a null entry in the tool list', () => {
    const { result } = renderMention([null, { id: 1, name: 'Alpha toolkit', type: 'jira' }]);

    expect(result.current.mentionableItems.map(item => item.name)).toEqual(['Alpha toolkit']);
  });

  it('still leaves out a tool that failed validation', () => {
    mocks.toolsValidationInfo = { 1: { errors: ['broken'] } };
    const { result } = renderMention([
      { id: 1, name: 'Alpha toolkit', type: 'jira' },
      { id: 2, name: 'Zeta toolkit', type: 'github' },
    ]);

    expect(result.current.mentionableItems.map(item => item.name)).toEqual(['Zeta toolkit']);
  });

  it('is empty when the version has no tools yet', () => {
    expect(renderMention(undefined).result.current.mentionableItems).toEqual([]);
  });
});
