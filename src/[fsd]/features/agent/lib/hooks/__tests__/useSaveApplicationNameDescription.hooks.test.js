// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useSaveApplicationNameDescription } from '../useSaveApplicationNameDescription.hooks';

const mocks = vi.hoisted(() => ({
  editApplication: vi.fn(),
  toastError: vi.fn(),
  syncParticipant: vi.fn(),
}));

vi.mock('@/api/applications', () => ({ useApplicationEditMutation: () => [mocks.editApplication] }));
vi.mock('@/common/utils', () => ({ buildErrorMessage: () => 'request failed' }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 3,
  useToast: () => ({ toastError: mocks.toastError }),
}));
vi.mock('@/[fsd]/features/chat/participants/lib/hooks', () => ({
  useSyncChatConfigParticipant: () => ({ syncParticipant: mocks.syncParticipant }),
}));

const save = async args => {
  const { result } = renderHook(() => useSaveApplicationNameDescription());
  let outcome;
  await act(async () => {
    outcome = await result.current(args);
  });
  return outcome;
};

describe('useSaveApplicationNameDescription', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.editApplication.mockResolvedValue({ data: {} });
  });

  it('sends only the name and description, never a version', async () => {
    const outcome = await save({ applicationId: 45, name: ' New name ', description: 'New description' });

    expect(outcome).toBe(true);
    expect(mocks.editApplication).toHaveBeenCalledWith({
      projectId: 3,
      id: 45,
      name: 'New name',
      description: 'New description',
    });
    expect(mocks.editApplication.mock.calls[0][0]).not.toHaveProperty('version');
  });

  it('keeps the chat participant name in step with the new name', async () => {
    await save({ applicationId: 45, name: 'New name', agentType: 'pipeline' });

    expect(mocks.syncParticipant).toHaveBeenCalledWith({
      applicationId: 45,
      newName: 'New name',
      newAgentType: 'pipeline',
    });
  });

  it('sends nothing when there is nothing to save', async () => {
    expect(await save({ applicationId: 45, name: '   ' })).toBe(true);
    expect(mocks.editApplication).not.toHaveBeenCalled();
  });

  it('allows an empty description', async () => {
    await save({ applicationId: 45, description: '' });

    expect(mocks.editApplication).toHaveBeenCalledWith({ projectId: 3, id: 45, description: '' });
  });

  it('toasts and reports false when the request fails', async () => {
    mocks.editApplication.mockResolvedValue({ error: { status: 400 } });

    expect(await save({ applicationId: 45, name: 'New name' })).toBe(false);
    expect(mocks.toastError).toHaveBeenCalledWith('request failed');
    expect(mocks.syncParticipant).not.toHaveBeenCalled();
  });
});
