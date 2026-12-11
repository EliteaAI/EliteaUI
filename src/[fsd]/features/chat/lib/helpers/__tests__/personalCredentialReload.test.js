import { describe, expect, it } from 'vitest';

import { convertToAIAnswer } from '@/common/convertChatConversationMessages';

const row = (id, attrs) => ({
  id,
  kind: 'tool_call',
  message_group_id: 11,
  tool_name: 'get_issue',
  started_at: '2026-12-09T10:00:00',
  finished_at: '2026-12-09T10:00:01',
  attrs,
});

const reloadedActions = rows =>
  convertToAIAnswer(
    {
      id: 11,
      author_participant_id: 62,
      reply_to_id: 10,
      uuid: 'reply-1',
      created_at: '2026-12-09T10:00:00',
      meta: {},
      message_items: [],
    },
    [{ id: 10, uuid: 'question-1', message_items: [] }],
    [{ id: 62, entity_name: 'llm', entity_meta: {}, meta: {} }],
    rows,
  ).toolActions;

describe('the personal-credential mark after a reload (EL-6748)', () => {
  it('is restored from the stored step metadata', () => {
    const [marked, nested, plain, bogus] = reloadedActions([
      row(1, { metadata: { personal_credential: true, toolkit_type: 'github' } }),
      row(2, { tool_meta: { metadata: { personal_credential: true } } }),
      row(3, { metadata: { toolkit_type: 'github' } }),
      row(4, { metadata: { personal_credential: 'true' } }),
    ]);

    expect(marked.toolMeta.personal_credential).toBe(true);
    expect(nested.toolMeta.personal_credential).toBe(true);
    expect(plain.toolMeta.personal_credential).toBe(false);
    expect(bogus.toolMeta.personal_credential).toBe(false);
  });
});
