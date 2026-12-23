// @vitest-environment jsdom
import { createElement } from 'react';

import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import reducer, {
  actions,
  name,
  selectAttachedSkills,
} from '@/[fsd]/features/pipelines/model/pipelineSkillAttachments.slice';
import { configureStore } from '@reduxjs/toolkit';
import { act, renderHook } from '@testing-library/react';

import { useDetachAppliedSkills } from '../useDetachAppliedSkills.hooks';

const mocks = vi.hoisted(() => ({ detachSkills: vi.fn() }));

vi.mock('@/[fsd]/features/skill/lib/hooks/useDetachSkills.hooks', () => ({
  useDetachSkills: () => mocks.detachSkills,
}));
vi.mock('@/[fsd]/shared/config/reducerRegistry', () => ({ registerReducer: vi.fn() }));

const ENTRIES = [
  { skillId: 1, skillProjectId: 6, versionId: 10 },
  { skillId: 2, skillProjectId: 1, versionId: 10 },
];

const setup = (versionId = 10) => {
  const store = configureStore({ reducer: { [name]: reducer } });
  store.dispatch(actions.addAttachedSkills(ENTRIES));
  const hook = renderHook(({ id }) => useDetachAppliedSkills(id), {
    initialProps: { id: versionId },
    wrapper: ({ children }) => createElement(Provider, { store }, children),
  });
  return { store, hook };
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.detachSkills.mockResolvedValue(0);
});

describe('useDetachAppliedSkills', () => {
  it('detaches exactly the skills the Apply attached and forgets them', async () => {
    const { store, hook } = setup();

    await act(async () => {
      await hook.result.current.detachAppliedSkills();
    });

    expect(mocks.detachSkills).toHaveBeenCalledWith(ENTRIES);
    expect(selectAttachedSkills(store.getState())).toEqual([]);
  });

  it('does nothing when no skill was attached by an Apply', async () => {
    const { store, hook } = setup();
    store.dispatch(actions.clearAttachedSkills());

    await act(async () => {
      await hook.result.current.detachAppliedSkills();
    });

    expect(mocks.detachSkills).not.toHaveBeenCalled();
  });

  it('keeps the skills on Save: this version is forgotten without detaching', () => {
    const { store, hook } = setup();

    act(() => hook.result.current.clearAppliedSkills());
    hook.unmount();

    expect(selectAttachedSkills(store.getState())).toEqual([]);
    expect(mocks.detachSkills).not.toHaveBeenCalled();
  });

  it('on Save, forgets only this version and leaves another pipeline skills tracked', () => {
    const { store, hook } = setup(10);
    const other = { skillId: 9, skillProjectId: 1, versionId: 11 };
    act(() => {
      store.dispatch(actions.addAttachedSkills([other]));
    });

    act(() => hook.result.current.clearAppliedSkills());

    expect(selectAttachedSkills(store.getState())).toEqual([other]);
    expect(mocks.detachSkills).not.toHaveBeenCalled();
  });

  it('does nothing without a version, so another pipeline skills are never touched', async () => {
    // null, not undefined: a default parameter would turn undefined into the usual version
    const { store, hook } = setup(null);

    act(() => hook.result.current.clearAppliedSkills());
    await act(async () => {
      await hook.result.current.detachAppliedSkills();
    });
    hook.unmount();

    expect(selectAttachedSkills(store.getState())).toEqual(ENTRIES);
    expect(mocks.detachSkills).not.toHaveBeenCalled();
  });

  it('detaches when the page is left without saving', () => {
    const { hook } = setup();

    hook.unmount();

    expect(mocks.detachSkills).toHaveBeenCalledWith(ENTRIES);
  });

  it('detaches once when Discard is followed by leaving the page', async () => {
    const { hook } = setup();

    await act(async () => {
      await hook.result.current.detachAppliedSkills();
    });
    hook.unmount();

    expect(mocks.detachSkills).toHaveBeenCalledTimes(1);
  });

  it('does not throw when the detach reports failures', async () => {
    mocks.detachSkills.mockResolvedValue(2);
    const { hook } = setup();

    await expect(
      act(async () => {
        await hook.result.current.detachAppliedSkills();
      }),
    ).resolves.not.toThrow();
  });

  describe('when another version of the same pipeline is opened', () => {
    it('detaches the skills of the version that was open and forgets only those', () => {
      const { store, hook } = setup(10);
      const other = { skillId: 9, skillProjectId: 1, versionId: 11 };
      act(() => {
        store.dispatch(actions.addAttachedSkills([other]));
      });

      hook.rerender({ id: 11 });

      expect(mocks.detachSkills).toHaveBeenCalledTimes(1);
      expect(mocks.detachSkills).toHaveBeenCalledWith(ENTRIES);
      expect(selectAttachedSkills(store.getState())).toEqual([other]);
    });

    it('does not detach twice when the page is left right after', () => {
      const { hook } = setup(10);

      hook.rerender({ id: 11 });
      hook.unmount();

      expect(mocks.detachSkills).toHaveBeenCalledTimes(1);
    });

    it('does not treat a version that is still loading as a change', () => {
      const { hook } = setup(10);

      hook.rerender({ id: undefined });
      hook.rerender({ id: 10 });

      expect(mocks.detachSkills).not.toHaveBeenCalled();
    });

    it('does nothing when the version that was open had no attached skills', () => {
      const { hook } = setup(12);

      hook.rerender({ id: 13 });

      expect(mocks.detachSkills).not.toHaveBeenCalled();
    });
  });
});
