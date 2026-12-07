// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import useChangeParticipantSettings from '../useChangeParticipantSettings';

const shared = vi.hoisted(() => ({ result: {}, update: null }));

vi.mock('@/api', () => ({
  useUpdateParticipantSettingsMutation: () => [shared.update, { isError: false }],
}));
vi.mock('@/common/utils', () => ({ buildErrorMessage: () => '' }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 2,
}));

const participant = { id: 7, entity_settings: { version_id: 2 } };

const renderSettings = () => {
  shared.update = vi.fn(async () => shared.result);
  const setActiveParticipant = vi.fn();
  const { result } = renderHook(() =>
    useChangeParticipantSettings({
      setActiveConversation: vi.fn(),
      setConversations: vi.fn(),
      activeConversation: { id: 3, participants: [participant] },
      activeParticipant: participant,
      setActiveParticipant,
      toastError: vi.fn(),
    }),
  );
  return { change: result.current.onChangeParticipantSettings, setActiveParticipant };
};

describe('useChangeParticipantSettings result', () => {
  it('reports a saved change and applies it', async () => {
    shared.result = { data: {} };
    const { change, setActiveParticipant } = renderSettings();
    let saved;
    await act(async () => {
      saved = await change(participant, true);
    });
    expect(saved).toBe(true);
    expect(setActiveParticipant).toHaveBeenCalledWith(participant);
  });

  it('reports a rejected change without applying it', async () => {
    shared.result = { error: { status: 400 } };
    const { change, setActiveParticipant } = renderSettings();
    let saved;
    await act(async () => {
      saved = await change(participant, true);
    });
    expect(saved).toBe(false);
    expect(setActiveParticipant).not.toHaveBeenCalled();
  });

  it('applies a change kept in the page without writing it to the server', async () => {
    shared.result = { error: { status: 400 } };
    const { change, setActiveParticipant } = renderSettings();
    const refreshed = { ...participant, meta: { user_invocable: false } };
    let saved;
    await act(async () => {
      saved = await change(refreshed, true, { persist: false });
    });
    expect(shared.update).not.toHaveBeenCalled();
    expect(saved).toBe(true);
    expect(setActiveParticipant).toHaveBeenCalledWith(refreshed);
  });

  it('writes a change to the server by default', async () => {
    shared.result = { data: {} };
    const { change } = renderSettings();
    await act(async () => {
      await change(participant, true);
    });
    expect(shared.update).toHaveBeenCalledWith({
      projectId: 2,
      conversationId: 3,
      participantId: 7,
      version_id: 2,
    });
  });

  it('reports nothing saved when nothing changed', async () => {
    const { change } = renderSettings();
    let saved;
    await act(async () => {
      saved = await change(participant, false);
    });
    expect(saved).toBe(false);
  });
});
