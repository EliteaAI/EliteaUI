// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useCreateSkillFromDraft } from '../useCreateSkillFromDraft.hooks';

const mocks = vi.hoisted(() => ({
  createSkill: vi.fn(),
  releaseCreateForm: vi.fn(),
  navigate: vi.fn(),
  search: '',
  order: [],
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => mocks.navigate,
  useSearchParams: () => [new URLSearchParams(mocks.search)],
}));
vi.mock('@/[fsd]/entities/edit-entity-with-ai/lib/hooks/useCreateFromDraftNavigation.hooks', () => ({
  useCreateFromDraftNavigation: () => ({ releaseCreateForm: mocks.releaseCreateForm }),
}));
vi.mock('@/[fsd]/entities/version/lib/constants', () => ({ LATEST_VERSION_NAME: 'latest' }));
vi.mock('@/[fsd]/features/skill/api', () => ({ useSkillCreateMutation: () => [mocks.createSkill] }));
vi.mock('../../helpers/skillRunSettings.helpers', () => ({
  toRunSettingsPayload: runSettings => (runSettings ? { ignore_project_context: true } : null),
}));
vi.mock('@/[fsd]/features/skill/lib/helpers', async () => ({
  buildCreateSkillPayload: (await import('../../helpers/skillCreatePayload.helpers')).buildCreateSkillPayload,
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 2 }));
vi.mock('@/common/constants', () => ({
  SearchParams: { ReturnUrl: 'returnUrl', SourceApplicationId: 'sourceApplicationId' },
  SkillsTabs: ['all'],
}));
vi.mock('@/routes', () => ({ default: { Skills: '/skills' } }));

const created = { id: 7, name: 'pdf-reader' };

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  mocks.search = '';
  mocks.order = [];
  mocks.createSkill.mockReturnValue({ unwrap: () => Promise.resolve(created) });
  mocks.releaseCreateForm.mockImplementation(() => mocks.order.push('release'));
  mocks.navigate.mockImplementation(() => mocks.order.push('navigate'));
});

const run = async (hookProps, args) => {
  const { result } = renderHook(() => useCreateSkillFromDraft(hookProps));
  await act(async () => {
    await result.current(args);
  });
  act(() => {
    vi.runAllTimers();
  });
};

describe('useCreateSkillFromDraft', () => {
  it('creates the skill with the merged values and keeps what was set on the create page', async () => {
    await run(undefined, {
      values: { name: '  pdf-reader ', description: ' Reads PDFs ', instructions: 'Read it' },
      formValues: {
        version_details: {
          tags: [{ id: 1 }],
          meta: { icon_meta: 'x' },
          run_settings: { ignore_project_context: 1 },
        },
      },
    });

    expect(mocks.createSkill).toHaveBeenCalledWith({
      projectId: 2,
      name: 'pdf-reader',
      description: 'Reads PDFs',
      versions: [
        {
          name: 'latest',
          instructions: 'Read it',
          tags: [{ id: 1 }],
          meta: { icon_meta: 'x' },
          run_settings: { ignore_project_context: true },
        },
      ],
    });
  });

  it('works without a create form (Skills list)', async () => {
    await run(undefined, {
      values: { name: 'a', description: 'b', instructions: 'c' },
      formValues: undefined,
    });

    const version = mocks.createSkill.mock.calls[0][0].versions[0];
    expect(version.tags).toEqual([]);
    expect(version.meta).toEqual({});
    expect(version.run_settings).toBeNull();
  });

  it('releases the create form, then opens the new skill', async () => {
    await run(undefined, { values: { name: 'a', description: 'b', instructions: 'c' } });

    expect(mocks.order).toEqual(['release', 'navigate']);
    expect(mocks.navigate).toHaveBeenCalledWith('/skills/all/7', expect.objectContaining({ replace: true }));
  });

  it('hands the skill to onSkillCreated and leaves navigation to it', async () => {
    const onSkillCreated = vi.fn();

    await run({ onSkillCreated }, { values: { name: 'a', description: 'b', instructions: 'c' } });

    expect(onSkillCreated).toHaveBeenCalledWith(created);
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(mocks.releaseCreateForm).not.toHaveBeenCalled();
  });

  it('goes back to the agent that asked for a new skill', async () => {
    mocks.search = `returnUrl=${encodeURIComponent('/agents/all/3?tab=skills')}&sourceApplicationId=3`;

    await run(undefined, { values: { name: 'a', description: 'b', instructions: 'c' } });

    expect(mocks.releaseCreateForm).toHaveBeenCalled();
    expect(mocks.navigate).toHaveBeenCalledWith(
      { pathname: '/agents/all/3', search: '?tab=skills&newSkillId=7' },
      { replace: true },
    );
  });

  it('rejects and does not navigate when creating fails', async () => {
    mocks.createSkill.mockReturnValue({ unwrap: () => Promise.reject(new Error('boom')) });
    const { result } = renderHook(() => useCreateSkillFromDraft());

    await expect(
      result.current({ values: { name: 'a', description: 'b', instructions: 'c' } }),
    ).rejects.toThrow('boom');
    expect(mocks.releaseCreateForm).not.toHaveBeenCalled();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});
