// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { getSavedEditContent, resolveMessageMentions, saveChatEdit } from '../chatEdit.helpers';

describe('chat message edits', () => {
  it('resends only a missing message, not a blocked edit', async () => {
    const retry = vi.fn().mockReturnValue({ resent: true });
    const toastError = vi.fn();
    const edit = vi.fn().mockResolvedValue({
      error: { status: 422, data: { error: 'input_guardrail_blocked', message: 'Blocked' } },
    });

    expect(await saveChatEdit({ edit, retry, toastError })).toBeNull();
    expect(retry).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Blocked');

    edit.mockResolvedValue({ error: { status: 404, data: { error: 'Message group was not found' } } });
    expect(await saveChatEdit({ edit, retry, toastError })).toEqual({ resent: true });
    expect(retry).toHaveBeenCalledOnce();
  });

  it('uses the edited mention selection rather than the composer draft', () => {
    const options = {
      isMentioningEveryone: true,
      selectedUsers: [{ user: { participant: { entity_meta: { id: 8 } } } }],
      everyoneUserIds: [1, 2, 8],
      participants: [],
      userId: 1,
    };
    expect(resolveMessageMentions({ ...options, override: [] })).toEqual([]);
    expect(resolveMessageMentions({ ...options, override: [2] })).toEqual([2]);
    expect(resolveMessageMentions(options)).toEqual([2, 8]);
  });

  it('displays the saved redacted content and verdict rather than the submitted text', () => {
    const savedMessage = {
      message_items: [{ item_type: 'text_message', item_details: { content: '[redacted]' } }],
      meta: { input_guardrail: { action: 'redact' } },
    };
    expect(getSavedEditContent(savedMessage, { content: 'secret' })).toEqual({
      content: '[redacted]',
      inputGuardrail: { action: 'redact' },
    });
  });
});
