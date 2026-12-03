// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { mergeChatSocketMessage } from '@/[fsd]/features/chat/lib/helpers/chatSocket.helpers';
import { mentionSkillActions } from '@/[fsd]/features/chat/lib/helpers/mentionSkillTrace.helpers';
import { ROLES, TOOL_ACTION_TYPES, ToolActionStatus } from '@/common/constants';
import { renderHook } from '@testing-library/react';

import { useApplicationAnswerState } from '../useApplicationAnswerState.hooks';

const restoredStep = {
  id: 'trace_step_1',
  name: 'waitSeconds',
  type: TOOL_ACTION_TYPES.Tool,
  status: ToolActionStatus.complete,
  toolMeta: { toolkit_name: 'PRF Postman Echo delay' },
};

const liveStep = {
  id: 'run-2',
  name: 'getUser',
  type: TOOL_ACTION_TYPES.Tool,
  status: ToolActionStatus.processing,
  toolMeta: { toolkit_name: 'PRF JSONPlaceholder' },
};

const renderAnswerState = message =>
  renderHook(
    ({ msg }) =>
      useApplicationAnswerState({
        answer: msg.content,
        message_items: [],
        toolActions: msg.toolActions,
        isStreaming: msg.isStreaming,
        isLoading: msg.isLoading,
      }),
    { initialProps: { msg: message } },
  );

describe('useApplicationAnswerState after returning to a running chat (#7763)', () => {
  it('shows a step that starts after the return', () => {
    // A running reply loaded from REST carries the '...' placeholder as its answer
    const message = {
      id: 'reply-1',
      role: ROLES.Assistant,
      content: '...',
      isStreaming: true,
      isLoading: true,
      toolActions: [restoredStep],
    };
    const { result, rerender } = renderAnswerState(message);
    expect(result.current.nonSwarmChildActions).toHaveLength(1);

    // agent_tool_start pushes into the stored array, then the frame is merged into history
    message.toolActions.push(liveStep);
    const [merged] = mergeChatSocketMessage([message], message, { messageId: 'reply-1' });
    rerender({ msg: merged });

    expect(result.current.nonSwarmChildActions.map(action => action.id)).toEqual(['trace_step_1', 'run-2']);
    expect(result.current.nonSwarmChildActions[1].status).toBe(ToolActionStatus.processing);
  });
});

describe('useApplicationAnswerState ~mention chip around a skill load (#7864)', () => {
  it('hides the chip while the load runs and shows it again when the load is refused', () => {
    const message = {
      id: 'reply-2',
      role: ROLES.Assistant,
      content: '...',
      isStreaming: true,
      isLoading: true,
      toolActions: mentionSkillActions([], [{ name: 'style-demo' }], '2026-12-03'),
    };
    const { result, rerender } = renderAnswerState(message);
    const ids = () => result.current.nonSwarmChildActions.map(action => action.id);
    const visibleIds = () =>
      result.current.nonSwarmChildActions
        .filter(action => !action.hiddenBySkillCall)
        .map(action => action.id);
    expect(visibleIds()).toEqual(['mention-skill-style-demo']);

    const load = {
      id: 'run-3',
      name: 'load_skill',
      type: TOOL_ACTION_TYPES.Tool,
      status: ToolActionStatus.processing,
      toolInputs: { skill: 'style-demo' },
      toolMeta: { toolkit_name: 'skills', toolkit_type: 'internal' },
    };
    message.toolActions.push(load);
    rerender({ msg: mergeChatSocketMessage([message], message, { messageId: 'reply-2' })[0] });
    expect(visibleIds()).toEqual(['run-3']);
    expect(ids()).toEqual(['mention-skill-style-demo', 'run-3']);

    Object.assign(load, {
      status: ToolActionStatus.complete,
      toolOutputs: 'No skill named "style-demo" is available to this agent.',
    });
    rerender({ msg: mergeChatSocketMessage([message], message, { messageId: 'reply-2' })[0] });
    expect(visibleIds()).toEqual(['mention-skill-style-demo', 'run-3']);
  });
});

describe('useApplicationAnswerState thought duration (#7864)', () => {
  it('leaves out a ~mention chip hidden by a load of its skill', () => {
    const [chip] = mentionSkillActions([], [{ name: 'style-demo' }], '2026-12-03T10:00:00Z');
    const load = {
      id: 'run-4',
      name: 'load_skill',
      type: TOOL_ACTION_TYPES.Tool,
      status: ToolActionStatus.complete,
      toolInputs: { skill: 'style-demo' },
      toolOutputs: 'Skill "style-demo" is now active.',
      toolMeta: { toolkit_name: 'skills', toolkit_type: 'internal' },
      created_at: '2026-12-03T10:00:05Z',
    };
    const { result } = renderAnswerState({ id: 'reply-3', content: 'done', toolActions: [chip, load] });
    expect(result.current.thoughtDurationActions.map(action => action.id)).toEqual(['run-4']);
  });
});
