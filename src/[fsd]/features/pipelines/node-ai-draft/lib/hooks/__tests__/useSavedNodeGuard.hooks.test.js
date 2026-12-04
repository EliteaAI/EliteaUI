// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { act, cleanup, renderHook } from '@testing-library/react';

import { useSavedNodeGuard } from '../useSavedNodeGuard.hooks';

const { mocks } = vi.hoisted(() => ({ mocks: { fetchVersion: vi.fn() } }));

vi.mock('@/api/applications', async importOriginal => ({
  ...(await importOriginal()),
  useLazyGetApplicationVersionDetailQuery: () => [mocks.fetchVersion],
}));

const ARGS = { projectId: 2, applicationId: 5, versionId: 50, nodeId: 'summarize' };

const versionWith = system => ({
  instructions: [
    'entry_point: summarize',
    'nodes:',
    '  - id: other',
    '    type: llm',
    '    transition: END',
    '  - id: summarize',
    '    type: llm',
    `    input_mapping: { system: { type: fixed, value: "${system}" } }`,
    '    transition: END',
  ].join('\n'),
});

const resolves = detail => ({ unwrap: () => Promise.resolve(detail) });
const rejects = () => ({ unwrap: () => Promise.reject(new Error('network')) });

const setup = async (args = ARGS) => {
  const hook = renderHook(() => useSavedNodeGuard(args));
  await act(async () => {}); // let the baseline fetch finish
  return hook;
};

describe('useSavedNodeGuard (AC-1, AC-3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchVersion.mockReset();
  });
  afterEach(() => cleanup());

  it('is not changed when the saved node is the same as when the modal opened', async () => {
    mocks.fetchVersion.mockReturnValue(resolves(versionWith('Be nice.')));
    const { result } = await setup();

    let changed;
    await act(async () => {
      changed = await result.current.isChanged();
    });
    expect(changed).toBe(false);
  });

  it('is changed when the node was saved with other content in another tab', async () => {
    mocks.fetchVersion
      .mockReturnValueOnce(resolves(versionWith('Be nice.')))
      .mockReturnValueOnce(resolves(versionWith('Be nice. Be concise.')));
    const { result } = await setup();

    let changed;
    await act(async () => {
      changed = await result.current.isChanged();
    });
    expect(changed).toBe(true);
  });

  it('ignores a change to another node of the same version', async () => {
    const edited = versionWith('Be nice.');
    edited.instructions = edited.instructions.replace(
      'id: other\n    type: llm',
      'id: other\n    type: code',
    );
    mocks.fetchVersion
      .mockReturnValueOnce(resolves(versionWith('Be nice.')))
      .mockReturnValueOnce(resolves(edited));
    const { result } = await setup();

    let changed;
    await act(async () => {
      changed = await result.current.isChanged();
    });
    expect(changed).toBe(false);
  });

  it('never blocks when the saved version can not be loaded at Apply', async () => {
    mocks.fetchVersion.mockReturnValueOnce(resolves(versionWith('Be nice.'))).mockReturnValueOnce(rejects());
    const { result } = await setup();

    let changed;
    await act(async () => {
      changed = await result.current.isChanged();
    });
    expect(changed).toBe(false);
  });

  it('never blocks when there was no baseline (the first fetch failed)', async () => {
    mocks.fetchVersion.mockReturnValueOnce(rejects()).mockReturnValueOnce(resolves(versionWith('Other')));
    const { result } = await setup();

    let changed;
    await act(async () => {
      changed = await result.current.isChanged();
    });
    expect(changed).toBe(false);
  });

  it('does nothing for a pipeline that was never saved (no version id)', async () => {
    const { result } = await setup({ ...ARGS, versionId: undefined });

    let changed;
    await act(async () => {
      changed = await result.current.isChanged();
    });
    expect(changed).toBe(false);
    expect(mocks.fetchVersion).not.toHaveBeenCalled();
  });

  it('reads the saved version under its own cache key, not the editor cache (review: shared cache)', async () => {
    mocks.fetchVersion.mockReturnValue(resolves(versionWith('Be nice.')));
    await setup();
    expect(mocks.fetchVersion).toHaveBeenCalledWith({
      projectId: 2,
      applicationId: 5,
      versionId: 50,
      guard: true,
    });
  });

  it('waits for a baseline that is still loading when Apply is clicked (review: slow open)', async () => {
    let resolveBaseline;
    const baseline = new Promise(resolve => (resolveBaseline = resolve));
    mocks.fetchVersion
      .mockReturnValueOnce({ unwrap: () => baseline })
      .mockReturnValueOnce(resolves(versionWith('Be nice. Be concise.')));
    const { result } = await setup();

    let pending;
    act(() => {
      pending = result.current.isChanged();
    });
    await act(async () => {
      resolveBaseline(versionWith('Be nice.'));
    });
    expect(await pending).toBe(true);
  });

  it('is changed when the node was not saved at open but another tab saved it since', async () => {
    const without = {
      instructions: 'entry_point: other\nnodes:\n  - id: other\n    type: llm\n    transition: END',
    };
    mocks.fetchVersion
      .mockReturnValueOnce(resolves(without))
      .mockReturnValueOnce(resolves(versionWith('Be nice.')));
    const { result } = await setup();

    let changed;
    await act(async () => {
      changed = await result.current.isChanged();
    });
    expect(changed).toBe(true);
  });

  it('is not changed for a node that is still not saved (added in this tab only)', async () => {
    const without = {
      instructions: 'entry_point: other\nnodes:\n  - id: other\n    type: llm\n    transition: END',
    };
    mocks.fetchVersion.mockReturnValue(resolves(without));
    const { result } = await setup();

    let changed;
    await act(async () => {
      changed = await result.current.isChanged();
    });
    expect(changed).toBe(false);
  });

  it('keeps answering changed once the node was saved elsewhere, so Regenerate can not clear the conflict', async () => {
    mocks.fetchVersion
      .mockReturnValueOnce(resolves(versionWith('Be nice.')))
      .mockReturnValue(resolves(versionWith('Be nice. Be concise.')));
    const { result } = await setup();

    const answers = [];
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await act(async () => {
        answers.push(await result.current.isChanged());
      });
    }
    expect(answers).toEqual([true, true, true]);
  });
});
