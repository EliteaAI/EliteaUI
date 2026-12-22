import { describe, expect, it } from 'vitest';

import {
  buildTraceListParams,
  convertMessagesToChatHistory,
  convertToAIAnswer,
  convertToUserQuestion,
  traceRowToStep,
} from './convertChatConversationMessages';

describe('normalized trace rows', () => {
  it('restores canonical hierarchy for a lazy thinking pin', () => {
    const parentPath = [{ name: 'Full Name resolver', call_id: 'root-1', sibling_ordinal: 1 }];
    const step = traceRowToStep({
      id: 42,
      message_group_id: 7,
      kind: 'thinking_step',
      model_name: 'model',
      parent_agent_name: 'Name Resolver',
      parent_agent_call_id: 'leaf-1',
      attrs: {
        parent_agent_path: parentPath,
        response_metadata: { tool_name: 'Name LLM' },
      },
    });

    expect(step).toMatchObject({
      parent_agent_name: 'Name Resolver',
      parent_agent_call_id: 'leaf-1',
      parent_agent_path: parentPath,
      _traceStepId: 42,
      _traceMessageGroupId: 7,
    });
    expect(step.message.response_metadata.tool_name).toBe('Name LLM');
  });

  it('scopes trace-list reads to unique loaded message groups', () => {
    expect(buildTraceListParams([{ id: 9 }, { id: 7 }, { id: 9 }, null])).toEqual({
      message_group_ids: '9,7',
      limit: 2000,
    });
    expect(buildTraceListParams([])).toBeUndefined();
  });

  it('restores promoted tool-call ownership when attrs are sparse', () => {
    const step = traceRowToStep({
      id: 43,
      message_group_id: 7,
      kind: 'tool_call',
      tool_name: 'read_file',
      parent_agent_name: 'Name Resolver',
      parent_agent_call_id: 'leaf-1',
      attrs: {},
    });

    expect(step).toMatchObject({
      parent_agent_name: 'Name Resolver',
      parent_agent_call_id: 'leaf-1',
      _traceMessageGroupId: 7,
    });
  });
});

describe('pipeline HITL history conversion', () => {
  const promptItem = {
    id: 11,
    item_type: 'text_message',
    item_details: { content: 'Review this joke' },
    meta: { kind: 'pipeline_hitl_prompt', interrupt_id: 'hitl-1' },
  };
  const answerItem = {
    id: 12,
    item_type: 'text_message',
    item_details: { content: 'Earlier assistant output' },
    meta: {},
  };
  const baseGroup = {
    id: 2,
    uuid: 'assistant-1',
    author_participant_id: 20,
    reply_to_id: 1,
    content: '',
    message_items: [promptItem, answerItem],
    created_at: '2026-08-27 10:00:00',
    updated_at: '2026-08-27 10:00:00',
    is_streaming: false,
    meta: {},
  };
  const question = { id: 1, uuid: 'user-1' };

  it('hides the persisted prompt only while its matching interrupt card is active', () => {
    const active = convertToAIAnswer(
      {
        ...baseGroup,
        meta: {
          hitl_interrupt: {
            interaction_type: 'pipeline_hitl_node',
            history_contract_version: 1,
            interrupt_id: 'hitl-1',
            message: 'Review this joke',
          },
        },
      },
      [question, baseGroup],
      [],
    );

    expect(active.message_items).toEqual([answerItem]);
    expect(active.hitlInterrupt?.interrupt_id).toBe('hitl-1');

    const resolved = convertToAIAnswer(baseGroup, [question, baseGroup], []);
    expect(resolved.message_items).toEqual([promptItem, answerItem]);
    expect(resolved.hitlInterrupt).toBeUndefined();
  });
});

describe('continuation error history conversion', () => {
  it('restores the structured error after a conversation reload', () => {
    const question = { id: 1, uuid: 'user-1' };
    const continuationError = {
      code: 'output_continuation_exhausted',
      user_message: 'The model response is incomplete.',
      partial_output: '# Partial response',
      attempts: 4,
    };
    const answer = convertToAIAnswer(
      {
        id: 2,
        uuid: 'assistant-1',
        author_participant_id: 20,
        reply_to_id: 1,
        content: 'The model response is incomplete.',
        message_items: [],
        created_at: '2026-09-01 10:00:00',
        updated_at: '2026-09-01 10:00:00',
        is_streaming: false,
        meta: {
          is_error: true,
          error: 'technical trace',
          continuation_error: continuationError,
        },
      },
      [question],
      [],
    );

    expect(answer.continuationError).toEqual(continuationError);
    expect(answer.exception).toBe('technical trace');
  });
});

describe('imported chat authors', () => {
  const importer = { id: 1, entity_meta: { id: 3 }, meta: { user_name: 'Me', user_avatar: 'me.png' } };
  const group = importedAuthor => ({
    author_participant_id: 1,
    message_items: [],
    created_at: '2026-10-16T00:00:00',
    uuid: 'g1',
    meta: { imported_author: importedAuthor },
  });

  it('shows the avatar of the original author the import resolved', () => {
    const question = convertToUserQuestion(group({ name: 'Jane', avatar: 'jane.png' }), [importer], []);
    expect(question.name).toBe('Jane');
    expect(question.avatar).toBe('jane.png');
  });

  it('shows no avatar for an original author that was not found', () => {
    expect(convertToUserQuestion(group({ name: 'Jane' }), [importer], []).avatar).toBe('');
  });

  it("keeps the importer's avatar on their own messages", () => {
    expect(convertToUserQuestion(group({ name: 'Me', avatar: 'old.png' }), [importer], []).avatar).toBe(
      'me.png',
    );
  });
});

describe('deleted participant authors (#7332)', () => {
  const answer = importedAuthor =>
    convertToAIAnswer(
      {
        author_participant_id: 2,
        message_items: [],
        created_at: '2026-11-03T00:00:00',
        uuid: 'a1',
        is_streaming: false,
        meta: { imported_author: importedAuthor },
      },
      [],
      [],
    );

  it('keeps the name and type of the participant that wrote the answer', () => {
    const converted = answer({ entity_name: 'application', name: 'flow', agent_type: 'pipeline' });

    expect(converted.importedAuthorName).toBe('flow');
    expect(converted.importedAuthorParticipant).toEqual({
      entity_name: 'application',
      entity_meta: {},
      entity_settings: { agent_type: 'pipeline' },
      meta: { name: 'flow' },
    });
  });

  it('has no author participant when only a name was kept', () => {
    expect(answer({ name: 'Jane' }).importedAuthorParticipant).toBeUndefined();
    expect(answer(undefined).importedAuthorParticipant).toBeUndefined();
  });
});

describe('input guardrail history conversion (#6886)', () => {
  it('carries a stored redaction verdict on the user message', () => {
    const verdict = { action: 'redact', categories: ['credentials'], rules: ['github_pat'] };
    const question = convertToUserQuestion(
      {
        author_participant_id: 1,
        message_items: [],
        created_at: '2026-10-20T00:00:00',
        uuid: 'g1',
        meta: { input_guardrail: verdict },
      },
      [],
      [],
    );
    expect(question.inputGuardrail).toEqual(verdict);
  });

  it('carries a refused application run on the assistant message', () => {
    const verdict = {
      action: 'block',
      categories: ['credentials'],
      message_key: 'input_guardrail.blocked.credentials',
    };
    const answer = convertToAIAnswer(
      {
        id: 2,
        uuid: 'assistant-1',
        author_participant_id: 20,
        reply_to_id: 1,
        content: 'It was not sent to the model.',
        message_items: [],
        created_at: '2026-10-20 10:00:00',
        is_streaming: false,
        meta: { is_error: true, error: 'It was not sent to the model.', input_guardrail: verdict },
      },
      [{ id: 1, uuid: 'user-1' }],
      [],
    );
    expect(answer.inputGuardrail).toEqual(verdict);
    expect(answer.exception).toBe('It was not sent to the model.');
  });
});

describe('history action duration stamps', () => {
  const group = {
    id: 5,
    uuid: 'assistant-5',
    author_participant_id: 20,
    reply_to_id: 1,
    content: 'done',
    message_items: [],
    created_at: '2026-10-28 10:00:00',
    updated_at: '2026-10-28 10:00:05',
    is_streaming: false,
    meta: {},
  };

  it('carries started_at/finished_at onto tool and LLM actions', () => {
    const answer = convertToAIAnswer(
      group,
      [group],
      [],
      [
        {
          id: 1,
          message_group_id: 5,
          kind: 'thinking_step',
          model_name: 'model',
          started_at: '2026-10-28T10:00:00.100Z',
          finished_at: '2026-10-28T10:00:00.950Z',
          attrs: {},
        },
        {
          id: 2,
          message_group_id: 5,
          kind: 'tool_call',
          tool_name: 'list_issues',
          started_at: '2026-10-28T10:00:01.000Z',
          finished_at: '2026-10-28T10:00:03.400Z',
          attrs: {},
        },
      ],
    );
    const [llm, tool] = answer.toolActions;
    expect(llm).toMatchObject({
      startedAt: '2026-10-28T10:00:00.100Z',
      finishedAt: '2026-10-28T10:00:00.950Z',
    });
    expect(tool).toMatchObject({
      startedAt: '2026-10-28T10:00:01.000Z',
      finishedAt: '2026-10-28T10:00:03.400Z',
    });
  });

  it('leaves the stamps unset for a legacy row without times', () => {
    const answer = convertToAIAnswer(
      group,
      [group],
      [],
      [{ id: 3, message_group_id: 5, kind: 'tool_call', tool_name: 'list_issues', attrs: {} }],
    );
    const [tool] = answer.toolActions;
    expect(tool.created_at).toBeTruthy();
    expect(tool.startedAt).toBeUndefined();
    expect(tool.finishedAt).toBeUndefined();
  });
  it('marks a deferred (approval-paused) row for the tooltip without restoring hitl_deferred', () => {
    const answer = convertToAIAnswer(
      group,
      [group],
      [],
      [
        {
          id: 4,
          message_group_id: 5,
          kind: 'tool_call',
          tool_name: 'Sub',
          attrs: { metadata: { hitl_deferred: true } },
        },
        { id: 6, message_group_id: 5, kind: 'tool_call', tool_name: 'list_issues', attrs: {} },
      ],
    );
    const [deferred, plain] = answer.toolActions;
    expect(deferred.approvalWaited).toBe(true);
    expect(deferred.hitlDeferred).toBeUndefined();
    expect(plain.approvalWaited).toBe(false);
  });
});

// #7400: a schedule or webhook run writes its question and answer in one transaction, so both share one
// created_at. The answer must stay last, or the history has no pending approval card for a paused run.
describe('history order of messages with the same created_at', () => {
  const at = '2026-11-10T10:15:24.615690';
  const participants = [
    { id: 1, entity_name: 'user', entity_meta: { id: 3 }, meta: {} },
    { id: 1453, entity_name: 'application', entity_meta: { id: 15690 }, meta: {} },
  ];
  const question = {
    id: 15258,
    uuid: 'q',
    author_participant_id: 1,
    created_at: at,
    meta: {},
    message_items: [],
  };
  const answer = {
    id: 15259,
    uuid: 'a',
    author_participant_id: 1453,
    reply_to_id: 15258,
    created_at: at,
    is_streaming: false,
    message_items: [],
    meta: { hitl_interrupt: { type: 'hitl', guardrail_type: 'sensitive_tool', tool_name: 'create_file' } },
  };

  it.each([
    ['question first', [question, answer]],
    ['answer first', [answer, question]],
  ])('keeps the insert order whatever the API order (%s)', (_label, groups) => {
    const history = convertMessagesToChatHistory(groups, participants);
    expect(history.map(message => message.role)).toEqual(['user', 'assistant']);
    expect(history[1].hitlInterrupt?.guardrail_type).toBe('sensitive_tool');
  });
});

describe('Elitea Builder agent run after a reload', () => {
  it('keeps the name of the agent the step ran', () => {
    const answer = convertToAIAnswer(
      {
        id: 5,
        uuid: 'assistant-5',
        author_participant_id: 20,
        message_items: [],
        created_at: '2026-12-22 10:00:00',
        meta: {},
      },
      [],
      [],
      [
        {
          id: 10,
          message_group_id: 5,
          kind: 'tool_call',
          tool_name: 'post_elitea_core_builder_apply',
          attrs: { metadata: { toolkit_type: 'mcp', ran_agent: 'Deck Writer' } },
        },
      ],
    );
    expect(answer.toolActions[0].toolMeta.ran_agent).toBe('Deck Writer');
  });
});

describe('load_skill outcome after a reload (#7864)', () => {
  const skillRow = (id, skill) => ({
    id,
    message_group_id: 5,
    kind: 'tool_call',
    tool_name: 'load_skill',
    started_at: '2026-12-02 10:00:01',
    finished_at: '2026-12-02 10:00:02',
    attrs: {
      metadata: { toolkit_name: 'skills', toolkit_type: 'internal', display_name: 'Skills' },
      tool_meta: {
        name: 'load_skill',
        metadata: { toolkit_name: 'skills', toolkit_type: 'internal', display_name: 'Skills' },
        loaded_skill: skill,
      },
    },
  });
  const group = invokedSkills => ({
    id: 5,
    uuid: 'assistant-5',
    author_participant_id: 20,
    reply_to_id: 1,
    content: 'Please send ~deploy-demo-qa1 to start the skill.',
    message_items: [],
    created_at: '2026-12-02 10:00:00',
    updated_at: '2026-12-02 10:00:03',
    is_streaming: false,
    meta: { invoked_skills: invokedSkills },
  });
  const question = { id: 1, uuid: 'user-1' };
  const loadActions = answer => answer.toolActions.filter(action => action.name === 'load_skill');

  it('marks the refused load and keeps the applied one', () => {
    const answer = convertToAIAnswer(
      group([{ name: 'greet', skill_id: 4 }]),
      [question, group([])],
      [],
      [skillRow(10, 'deploy-demo-qa1'), skillRow(11, 'greet')],
    );
    const byName = Object.fromEntries(loadActions(answer).map(a => [a.toolMeta.loaded_skill, a]));
    expect(byName['deploy-demo-qa1'].skillNotApplied).toBe(true);
    expect(byName.greet.skillNotApplied).toBeUndefined();
  });

  it('still shows the chip of a ~mention next to a refused load', () => {
    const answer = convertToAIAnswer(
      group([{ name: 'style-demo', skill_id: 7 }]),
      [question, group([])],
      [],
      [skillRow(10, 'deploy-demo-qa1')],
    );
    const mention = answer.toolActions.find(a => a.id === 'mention-skill-style-demo');
    expect(mention).toBeDefined();
    expect(mention.skillNotApplied).toBeUndefined();
  });

  it('keeps the ~mention chip next to an errored load of the same skill', () => {
    const answer = convertToAIAnswer(
      group([{ name: 'style-demo', skill_id: 7 }]),
      [question, group([])],
      [],
      [{ ...skillRow(10, 'style-demo'), is_error: true }],
    );
    expect(answer.toolActions.map(a => a.id)).toContain('mention-skill-style-demo');
    expect(loadActions(answer).find(a => a.id === 'trace_step_10').isError).toBe(true);
  });
});
