// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useApplicationAnswerState } from '../useApplicationAnswerState.hooks';
import { useAutoOpenCanvasFile } from '../useAutoOpenCanvasFile.hooks';

// (elitea_issues#7590) the agent opens a file in the Canvas by calling the tool in 'open' mode

let counter = 0;
const openAction = (overrides = {}) => ({
  id: `open-${(counter += 1)}`,
  name: 'open_artifact_files',
  status: 'complete',
  toolOutputs: JSON.stringify({
    type: 'artifact_file_refs',
    mode: 'open',
    files: [{ bucket: 'docs', path: 'reports/summary.html', name: 'summary.html', canvas_compatible: true }],
    total: 1,
    shown: 1,
    truncated: false,
    open_canvas: true,
  }),
  ...overrides,
});

describe('useAutoOpenCanvasFile', () => {
  let onOpen;
  beforeEach(() => {
    onOpen = vi.fn();
  });

  it('opens the Canvas when the tool finishes while the run streams', () => {
    renderHook(() => useAutoOpenCanvasFile({ toolActions: [openAction()], isStreaming: true, onOpen }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith(
      expect.objectContaining({ bucket: 'docs', key: 'reports/summary.html' }),
    );
  });

  it('waits for the tool to finish and then opens it once', () => {
    const running = openAction({ status: 'processing', toolOutputs: undefined });
    const { rerender } = renderHook(
      ({ actions }) => useAutoOpenCanvasFile({ toolActions: actions, isStreaming: true, onOpen }),
      { initialProps: { actions: [running] } },
    );
    expect(onOpen).not.toHaveBeenCalled();

    const done = openAction({ id: running.id });
    rerender({ actions: [done] });
    rerender({ actions: [{ ...done }] });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('opens even when no answer text has been written (the hook reads the tool actions, not the answer)', () => {
    renderHook(() => useAutoOpenCanvasFile({ toolActions: [openAction()], isStreaming: true, onOpen }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('never opens for a finished conversation that is reloaded', () => {
    renderHook(() => useAutoOpenCanvasFile({ toolActions: [openAction()], isStreaming: false, onOpen }));
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('does not open a tool call that listed files or that the tool could not open', () => {
    const listed = openAction({
      toolOutputs: JSON.stringify({
        type: 'artifact_file_refs',
        mode: 'list',
        files: [{ bucket: 'd', path: 'a.md' }],
      }),
    });
    const failed = openAction({
      toolOutputs: JSON.stringify({
        type: 'artifact_file_refs',
        mode: 'open',
        open_canvas: false,
        files: [{ bucket: 'd', path: 'a.md', error: 'denied', error_code: 'permission_denied' }],
      }),
    });
    renderHook(() => useAutoOpenCanvasFile({ toolActions: [listed, failed], isStreaming: true, onOpen }));
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('ignores other tools', () => {
    renderHook(() =>
      useAutoOpenCanvasFile({
        toolActions: [openAction({ name: 'something_else' })],
        isStreaming: true,
        onOpen,
      }),
    );
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('does nothing without a place to open it', () => {
    expect(() =>
      renderHook(() => useAutoOpenCanvasFile({ toolActions: [openAction()], isStreaming: true })),
    ).not.toThrow();
  });
});

describe('the answer block with only file tiles', () => {
  const state = toolActions =>
    renderHook(() =>
      useApplicationAnswerState({ answer: '', message_items: [], toolActions, isStreaming: true }),
    ).result.current;

  it('renders when the agent only called the tool and wrote nothing', () => {
    expect(state([openAction()]).shouldRenderAnswerBlock).toBe(true);
  });

  it('does not render for a tool that is still running', () => {
    expect(state([openAction({ status: 'processing' })]).shouldRenderAnswerBlock).toBe(false);
  });

  it('does not render for an unrelated tool', () => {
    expect(state([openAction({ name: 'other' })]).shouldRenderAnswerBlock).toBe(false);
  });
});
