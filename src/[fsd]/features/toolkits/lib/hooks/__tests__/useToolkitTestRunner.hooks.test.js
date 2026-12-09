// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

const handleClearChat = vi.fn();
const handleClearActiveConversation = vi.fn();
const getModalProps = vi.fn(() => ({ open: false }));
const handleMcpAuthRequired = vi.fn();
const appendAssistantMessage = vi.fn();
let toolSchema = null;
let chatOptions = null;
let loginAccess = { isBlocked: false, hint: '', isChecking: false };
let accessCalls = [];

vi.mock('@/[fsd]/features/mcp', () => ({
  useMcpAuthModal: () => ({ handleMcpAuthRequired, getModalProps }),
}));

vi.mock('@/[fsd]/features/credentials/lib/hooks', () => ({
  useTeamLoginAccess: args => {
    accessCalls.push(args);
    return loginAccess;
  },
}));

vi.mock('@/[fsd]/features/toolkits/lib/constants', () => ({
  ToolkitChatModesEnum: { testTools: 'testTools' },
}));

vi.mock('@/[fsd]/features/toolkits/lib/helpers', () => ({
  ToolkitChatHelpers: { validateToolkitForm: () => true },
}));

vi.mock('@/common/constants', () => ({ WELCOME_MESSAGE_ID: 'welcome_message_id' }));

vi.mock('@/pages/Applications/Components/Tools/consts', () => ({
  ToolTypes: { custom: { value: 'custom' } },
}));

vi.mock('@/hooks/toolkit/useGetSelectedToolSchema', () => ({
  useGetSelectedToolSchema: () => toolSchema,
}));

vi.mock('../useToolkitChat.hooks', () => ({
  useToolkitChat: options => {
    chatOptions = options;
    return {
      appendAssistantMessage,
      chatHistory: [{ id: 'welcome_message_id' }],
      handleRunTool: vi.fn(),
      handleClearChat,
      handleClearActiveConversation,
      isRunning: false,
      retryLastRun: vi.fn(),
      modelList: [],
      onSelectModel: vi.fn(),
      onSetLLMSettings: vi.fn(),
      selectedModel: null,
      llmSettings: {},
    };
  },
}));

const { useToolkitTestRunner } = await import('../useToolkitTestRunner.hooks');

const renderRunner = () =>
  renderHook(() => useToolkitTestRunner({ toolkitId: '1', values: { type: 'jira', settings: {} } }));

const selectTool = (result, tool) => act(() => result.current.onChangeTool(tool));

beforeEach(() => {
  vi.clearAllMocks();
  toolSchema = null;
  chatOptions = null;
  accessCalls = [];
  loginAccess = { isBlocked: false, hint: '', isChecking: false };
});

describe('useToolkitTestRunner default seeding', () => {
  it('seeds one default per schema type without sharing object or array references', () => {
    toolSchema = {
      properties: {
        payload: { type: 'object' },
        tags: { type: 'array' },
        other_payload: { type: 'object' },
        enabled: { type: 'boolean' },
        title: { type: 'string' },
        limit: { type: 'integer' },
        ratio: { type: 'number' },
        unknown: {},
      },
    };

    const { result } = renderRunner();
    selectTool(result, 'create_issue');

    const seeded = result.current.toolInputVariables;

    expect(seeded).toEqual({
      payload: {},
      tags: [],
      other_payload: {},
      enabled: false,
      title: '',
      limit: null,
      ratio: null,
      unknown: '',
    });
    expect(seeded.payload).not.toBe(seeded.other_payload);
  });

  it('prefers an explicit default, then an anyOf array default, then a nullable anyOf', () => {
    toolSchema = {
      properties: {
        status: { type: 'string', default: 'open' },
        whitelist: { anyOf: [{ type: 'array', default: ['a'] }, { type: 'null' }] },
        blacklist: { anyOf: [{ type: 'array' }, { type: 'null' }] },
      },
    };

    const { result } = renderRunner();
    selectTool(result, 'search_issues');

    expect(result.current.toolInputVariables).toEqual({
      status: 'open',
      whitelist: ['a'],
      blacklist: null,
    });
  });

  it('does not re-seed over values entered after the tool was initialized', () => {
    toolSchema = { properties: { title: { type: 'string' }, status: { type: 'string', default: 'open' } } };

    const { result } = renderRunner();
    selectTool(result, 'create_issue');

    act(() => result.current.onChangeInputVariables({ title: 'typed', status: 'closed' }));

    expect(result.current.toolInputVariables).toEqual({ title: 'typed', status: 'closed' });
  });

  it('keeps the parameters object identity while the user edits an initialized tool', () => {
    toolSchema = { properties: { title: { type: 'string' } } };

    const { result } = renderRunner();
    selectTool(result, 'create_issue');

    act(() => result.current.onChangeInputVariables({ title: 'a' }));
    const afterFirstEdit = result.current.toolInputVariables;

    act(() => result.current.onChangeInputVariables({ title: 'ab' }));

    expect(result.current.toolInputVariables).toEqual({ title: 'ab' });
    expect(result.current.toolInputVariables).not.toBe(afterFirstEdit);
  });

  it('replaces a schema-supplied function when a late schema finally seeds the tool', () => {
    toolSchema = null;

    const { result, rerender } = renderRunner();
    selectTool(result, 'create_issue');

    // No schema yet, so nothing is seeded and a schema-supplied function survives.
    act(() => result.current.onChangeInputVariables({ title: 'typed', filter: () => {} }));
    expect(result.current.toolInputVariables.filter).toBeTypeOf('function');

    toolSchema = { properties: { title: { type: 'string' }, filter: { type: 'string' } } };
    act(() => rerender());

    expect(result.current.toolInputVariables.title).toBe('typed');
    expect(result.current.toolInputVariables.filter).toBe('');
  });
});

describe('useToolkitTestRunner tool changes', () => {
  it('clears parameters and results so output is never attributed to the previous tool', () => {
    toolSchema = { properties: { title: { type: 'string' } } };

    const { result } = renderRunner();
    selectTool(result, 'create_issue');

    act(() => result.current.onChangeInputVariables({ title: 'typed' }));
    expect(result.current.toolInputVariables.title).toBe('typed');

    selectTool(result, 'search_issues');

    expect(result.current.selectedTool).toBe('search_issues');
    expect(result.current.toolInputVariables.title).toBe('');
    expect(handleClearChat).toHaveBeenCalled();
  });

  it('drops the conversation so the next run is stamped with the tool that was actually picked', () => {
    const { result } = renderRunner();
    selectTool(result, 'search_index');
    selectTool(result, 'stepback_search_index');

    expect(handleClearActiveConversation).toHaveBeenCalledTimes(2);
  });

  it('treats a cleared selection as no tool', () => {
    const { result } = renderRunner();
    selectTool(result, 'create_issue');
    selectTool(result, null);

    expect(result.current.selectedTool).toBeNull();
  });

  it('re-seeds defaults when the tool that was just cleared is picked again', () => {
    toolSchema = { properties: { status: { type: 'string', default: 'open' } } };

    const { result } = renderRunner();
    selectTool(result, 'create_issue');
    expect(result.current.toolInputVariables).toEqual({ status: 'open' });

    selectTool(result, null);
    expect(result.current.toolInputVariables).toEqual({});

    selectTool(result, 'create_issue');
    expect(result.current.toolInputVariables).toEqual({ status: 'open' });
  });
});

describe('useToolkitTestRunner clear chat', () => {
  it('clears the results and the conversation without touching the tool or its parameters', () => {
    toolSchema = { properties: { status: { type: 'string', default: 'open' } } };

    const { result } = renderRunner();
    selectTool(result, 'create_issue');
    vi.clearAllMocks();

    act(() => result.current.onClearChat());

    expect(handleClearChat).toHaveBeenCalledTimes(1);
    expect(handleClearActiveConversation).toHaveBeenCalledTimes(1);
    expect(result.current.selectedTool).toBe('create_issue');
    expect(result.current.toolInputVariables).toEqual({ status: 'open' });
  });
});

describe('useToolkitTestRunner sign-in request', () => {
  const authMessage = {
    response_metadata: {
      resource_metadata: { configuration_uuid: 'cred-1', configuration_project_id: 7 },
    },
  };
  const renderOutlookRunner = () =>
    renderHook(() => useToolkitTestRunner({ toolkitId: '1', values: { type: 'outlook', settings: {} } }));

  it('opens the login modal when the user may sign in', () => {
    renderOutlookRunner();

    act(() => chatOptions.onMcpAuthRequired(authMessage));

    expect(handleMcpAuthRequired).toHaveBeenCalledWith(authMessage);
    expect(appendAssistantMessage).not.toHaveBeenCalled();
    expect(accessCalls).toContainEqual({
      toolkitType: 'outlook',
      credentialUuid: 'cred-1',
      credentialProjectId: 7,
    });
  });

  it('shows the reason in the chat instead of the login modal when the user may not sign in', () => {
    loginAccess = {
      isBlocked: true,
      hint: 'Only project admins can log in or out on a team credential',
      isChecking: false,
    };
    renderOutlookRunner();

    act(() => chatOptions.onMcpAuthRequired(authMessage));

    expect(handleMcpAuthRequired).not.toHaveBeenCalled();
    expect(appendAssistantMessage).toHaveBeenCalledTimes(1);
    expect(appendAssistantMessage.mock.calls[0][0]).toContain(
      'Only project admins can log in or out on a team credential',
    );
  });

  it('waits for the credential lookup before deciding', () => {
    loginAccess = { isBlocked: true, hint: 'blocked', isChecking: true };
    const { rerender } = renderOutlookRunner();

    act(() => chatOptions.onMcpAuthRequired(authMessage));
    expect(handleMcpAuthRequired).not.toHaveBeenCalled();
    expect(appendAssistantMessage).not.toHaveBeenCalled();

    loginAccess = { isBlocked: false, hint: '', isChecking: false };
    rerender();

    expect(handleMcpAuthRequired).toHaveBeenCalledWith(authMessage);
  });
});
