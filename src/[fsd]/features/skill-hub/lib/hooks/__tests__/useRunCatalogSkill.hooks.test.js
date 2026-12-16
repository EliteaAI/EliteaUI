// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PUBLIC_PROJECT_ID } from '@/common/constants';
import { act, cleanup, renderHook } from '@testing-library/react';

import { useRunCatalogSkill } from '../useRunCatalogSkill.hooks';

const fixture = vi.hoisted(() => ({
  fetchSkillDetails: vi.fn(),
  createConversation: vi.fn(),
  dispatch: vi.fn(),
  navigate: vi.fn(),
  invalidateTags: vi.fn(tags => ({ type: 'invalidate', tags })),
  setLocalActiveParticipant: vi.fn(),
  toastError: vi.fn(),
  toastInfo: vi.fn(),
}));

vi.mock('react-redux', () => ({ useDispatch: () => fixture.dispatch }));
vi.mock('react-router-dom', () => ({ useNavigate: () => fixture.navigate }));
vi.mock('@/api', () => ({
  TAG_TYPE_FOLDERS: 'TAG_TYPE_FOLDERS',
  useConversationCreateMutation: () => [fixture.createConversation, { isLoading: false }],
}));
vi.mock('@/api/eliteaApi', () => ({ eliteaApi: { util: { invalidateTags: fixture.invalidateTags } } }));
vi.mock('@/[fsd]/features/skill-hub/api', () => ({
  useLazyGetPublicSkillDetailsQuery: () => [fixture.fetchSkillDetails, { isFetching: false }],
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 2,
  useToast: () => ({ toastError: fixture.toastError, toastInfo: fixture.toastInfo }),
}));
vi.mock('@/hooks/chat/useLocalActiveParticipant', () => ({
  default: () => ({ setLocalActiveParticipant: fixture.setLocalActiveParticipant }),
}));
vi.mock('@/common/utils', () => ({ buildErrorMessage: error => error?.message || '' }));
vi.mock('@/routes', async importOriginal => {
  const actual = await importOriginal();
  return { ...actual, default: { ...actual.default, Chat: '/chat' } };
});

const skill = { id: 10, name: 'reviewer', icon_meta: { url: 'i.png' } };

const versionWith = frontmatter => ({ data: { version_details: { id: 100, meta: { frontmatter } } } });

const createdChat = {
  id: 55,
  participants: [
    { id: 3, entity_name: 'dummy' },
    { id: 7, entity_name: 'skill', entity_meta: { id: 10, project_id: PUBLIC_PROJECT_ID } },
  ],
};

const run = async args => {
  const { result } = renderHook(() => useRunCatalogSkill());
  let started;
  await act(async () => {
    started = await result.current.runCatalogSkill(args);
  });
  return started;
};

describe('useRunCatalogSkill', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fixture.createConversation.mockResolvedValue({ data: createdChat });
  });

  afterEach(() => cleanup());

  it('opens a regular private chat pinned to the checked version, with the skill as the recipient', async () => {
    fixture.fetchSkillDetails.mockResolvedValue(versionWith({}));

    expect(await run({ skill })).toBe(true);

    expect(fixture.fetchSkillDetails).toHaveBeenCalledWith({ skillId: 10, versionName: undefined }, true);
    const sent = fixture.createConversation.mock.calls[0][0];
    expect(sent).toEqual({
      projectId: 2,
      name: 'Run reviewer',
      is_private: true,
      participants: [
        {
          entity_name: 'skill',
          entity_meta: { id: 10, project_id: PUBLIC_PROJECT_ID },
          entity_settings: { version_id: 100 },
        },
      ],
    });
    expect(sent).not.toHaveProperty('source');
    expect(sent).not.toHaveProperty('meta');
    expect(fixture.setLocalActiveParticipant).toHaveBeenCalledTimes(1);
    expect(fixture.setLocalActiveParticipant.mock.calls[0][0]).toBe(55);
    expect(fixture.toastInfo).not.toHaveBeenCalled();
    expect(fixture.navigate).toHaveBeenCalledWith('/chat/55');
  });

  it('refreshes the Chats list so the new chat shows without a reload', async () => {
    fixture.fetchSkillDetails.mockResolvedValue(versionWith({}));

    await run({ skill });

    expect(fixture.invalidateTags).toHaveBeenCalledWith(['TAG_TYPE_FOLDERS']);
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: 'invalidate', tags: ['TAG_TYPE_FOLDERS'] });
  });

  it('runs the version chosen in the modal', async () => {
    fixture.fetchSkillDetails.mockResolvedValue(versionWith({}));

    await run({ skill, versionName: 'v1' });

    expect(fixture.fetchSkillDetails).toHaveBeenCalledWith({ skillId: 10, versionName: 'v1' }, true);
  });

  it('leaves a user-only skill waiting for its name, with the model as the recipient', async () => {
    fixture.fetchSkillDetails.mockResolvedValue(versionWith({ 'disable-model-invocation': true }));

    expect(await run({ skill })).toBe(true);

    expect(fixture.createConversation).toHaveBeenCalledTimes(1);
    expect(fixture.setLocalActiveParticipant).not.toHaveBeenCalled();
    expect(fixture.toastInfo).toHaveBeenCalledWith('Type ~reviewer in your message to start this skill.');
    expect(fixture.navigate).toHaveBeenCalledWith('/chat/55');
  });

  it('starts nothing for an assistant-only skill', async () => {
    fixture.fetchSkillDetails.mockResolvedValue(versionWith({ 'user-invocable': false }));

    expect(await run({ skill })).toBe(false);

    expect(fixture.createConversation).not.toHaveBeenCalled();
    expect(fixture.toastInfo).toHaveBeenCalledWith(
      "reviewer is used by assistants and can't be run from Discover. Add it to an agent instead.",
    );
    expect(fixture.navigate).not.toHaveBeenCalled();
  });

  it('creates nothing when the version cannot be loaded', async () => {
    fixture.fetchSkillDetails.mockResolvedValue({ error: { message: 'Not found' } });

    expect(await run({ skill })).toBe(false);

    expect(fixture.createConversation).not.toHaveBeenCalled();
    expect(fixture.toastError).toHaveBeenCalledWith('Not found');
  });

  it('stays on Discover and reports the error when the chat cannot be created', async () => {
    fixture.fetchSkillDetails.mockResolvedValue(versionWith({}));
    fixture.createConversation.mockResolvedValue({ error: { message: 'Forbidden' } });

    expect(await run({ skill })).toBe(false);

    expect(fixture.toastError).toHaveBeenCalledWith('Forbidden');
    expect(fixture.dispatch).not.toHaveBeenCalled();
    expect(fixture.navigate).not.toHaveBeenCalled();
  });
});
