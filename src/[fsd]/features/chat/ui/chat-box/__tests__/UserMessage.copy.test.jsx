// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import darkPalette from '@/darkPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

import UserMessage from '../UserMessage';

vi.mock('@/[fsd]/features/chat/participants/lib/hooks', () => ({ useParticipantName: () => 'Agent' }));
vi.mock('@/[fsd]/features/chat/ui', () => ({
  ChatButton: { AttachmentButton: () => null },
  InputGuardrailNotice: () => null,
}));
vi.mock('@/components/Chat/CreatedTimeInfo', () => ({ default: () => null }));
vi.mock('@/components/Chat/MessageAttachmentList', () => ({ default: () => null }));
vi.mock('@/components/UserAvatar', () => ({ default: () => null }));
vi.mock('@/hooks/chat/useHighlightUserMessage', () => ({ default: () => ({ highLightMe: false }) }));
vi.mock('../MessageMentionInput', async () => {
  const { forwardRef, useImperativeHandle } = await import('react');
  return {
    default: forwardRef(({ value, onChange }, ref) => {
      useImperativeHandle(ref, () => ({ getMentionedUserIds: () => [] }));
      return (
        <input
          data-testid="mention-input"
          value={value}
          onChange={event => onChange(event.target.value)}
        />
      );
    }),
  };
});

const theme = createTheme({ palette: darkPalette });

const renderMessage = props =>
  render(
    <ThemeProvider theme={theme}>
      <UserMessage
        verticalMode
        messageId="m1"
        name="Ann"
        content="Hello"
        message_items={[]}
        {...props}
      />
    </ThemeProvider>,
  );

describe('UserMessage copy actions (#5838)', () => {
  afterEach(() => cleanup());

  it('offers Copy markdown and Copy text, as an answer does', () => {
    const onCopy = vi.fn();
    renderMessage({ onCopy });

    fireEvent.click(screen.getByRole('button', { name: 'Copy markdown' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy text' }));

    expect(onCopy.mock.calls).toEqual([['markdown'], ['text']]);
  });

  it('shows no copy action without a copy handler', () => {
    renderMessage();
    expect(screen.queryByRole('button', { name: 'Copy markdown' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy text' })).not.toBeInTheDocument();
  });

  it('keeps an unsuccessful edit open so it can be retried', async () => {
    const onSubmit = vi.fn().mockResolvedValue(false);
    renderMessage({
      onSubmit,
      mentionContext: {},
      message_items: [{ uuid: 'text-1', item_type: 'text_message', item_details: { content: 'Hello' } }],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Edit the message and regenerate answer' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Edited' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save and apply' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save and apply' })).not.toBeDisabled());
    expect(screen.getByRole('textbox')).toHaveValue('Edited');
  });

  it('treats @ text as plain text when user mentions are unavailable', async () => {
    const onSubmit = vi.fn();
    renderMessage({
      onSubmit,
      message_items: [{ uuid: 'text-1', item_type: 'text_message', item_details: { content: 'Hello' } }],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Edit the message and regenerate answer' }));
    expect(screen.queryByTestId('mention-input')).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Hello @Ben' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save and apply' }));
    expect(onSubmit).toHaveBeenCalledWith(
      'm1',
      [{ uuid: 'text-1', content: 'Hello @Ben', item_type: 'text_message' }],
      [],
    );
  });

  it('keeps a failed edit open when user mentions are unavailable', async () => {
    const onSubmit = vi.fn().mockResolvedValue(false);
    renderMessage({
      onSubmit,
      message_items: [{ uuid: 'text-1', item_type: 'text_message', item_details: { content: 'Hello' } }],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Edit the message and regenerate answer' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Edited' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save and apply' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save and apply' })).not.toBeDisabled());
    expect(screen.getByRole('textbox')).toHaveValue('Edited');
  });
});
