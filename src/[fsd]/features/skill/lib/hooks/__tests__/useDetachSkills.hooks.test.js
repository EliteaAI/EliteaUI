// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useDetachSkills } from '../useDetachSkills.hooks';

const mocks = vi.hoisted(() => ({ updateRelation: vi.fn(), toastWarning: vi.fn() }));

vi.mock('@/[fsd]/features/skill/api', () => ({
  useUpdateSkillRelationMutation: () => [mocks.updateRelation],
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useToast: () => ({ toastWarning: mocks.toastWarning }) }));

const run = async entries => {
  const { result } = renderHook(() => useDetachSkills());
  let failed;
  await act(async () => {
    failed = await result.current(entries);
  });
  return failed;
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.updateRelation.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});

describe('useDetachSkills', () => {
  it('detaches each skill from its own version, using the skill project of that entry', async () => {
    const failed = await run([
      { skillId: 3, skillProjectId: 6, versionId: 55 },
      { skillId: 4, skillProjectId: 1, versionId: 55 },
    ]);

    expect(failed).toBe(0);
    expect(mocks.updateRelation).toHaveBeenCalledWith({
      projectId: 6,
      skillId: 3,
      entity_version_id: 55,
      has_relation: false,
    });
    expect(mocks.updateRelation).toHaveBeenCalledWith({
      projectId: 1,
      skillId: 4,
      entity_version_id: 55,
      has_relation: false,
    });
    expect(mocks.toastWarning).not.toHaveBeenCalled();
  });

  it('does nothing for an empty list', async () => {
    expect(await run([])).toBe(0);
    expect(await run(undefined)).toBe(0);
    expect(mocks.updateRelation).not.toHaveBeenCalled();
  });

  it('warns once and does not throw when some skills cannot be detached', async () => {
    mocks.updateRelation
      .mockReturnValueOnce({ unwrap: () => Promise.reject(new Error('no')) })
      .mockReturnValue({ unwrap: () => Promise.resolve({}) });

    const failed = await run([
      { skillId: 3, skillProjectId: 6, versionId: 55 },
      { skillId: 4, skillProjectId: 6, versionId: 55 },
    ]);

    expect(failed).toBe(1);
    expect(mocks.updateRelation).toHaveBeenCalledTimes(2);
    expect(mocks.toastWarning).toHaveBeenCalledTimes(1);
    expect(mocks.toastWarning).toHaveBeenCalledWith(expect.stringContaining('1 skill'));
  });
});
