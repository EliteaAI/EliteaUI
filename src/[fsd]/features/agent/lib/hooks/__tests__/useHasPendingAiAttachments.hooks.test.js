// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useHasPendingAiAttachments } from '../useHasPendingAiAttachments.hooks';

const mocks = vi.hoisted(() => ({ state: {} }));

vi.mock('react-redux', () => ({ useSelector: selector => selector(mocks.state) }));
vi.mock('@/[fsd]/features/agent/model', () => ({
  selectAppliedAttachmentsOfVersion: (state, versionId) =>
    (state.agent || []).filter(entry => entry.versionId === versionId),
  selectRemovedAttachmentsOfVersion: (state, versionId) =>
    (state.removed || []).filter(entry => entry.versionId === versionId),
}));
vi.mock('@/[fsd]/features/pipelines/model', () => ({
  selectAttachedSkillsOfVersion: (state, versionId) =>
    (state.pipelineSkills || []).filter(entry => entry.versionId === versionId),
}));

beforeEach(() => {
  mocks.state = { agent: [], removed: [], pipelineSkills: [] };
});

describe('useHasPendingAiAttachments', () => {
  it('is false when nothing was attached by Edit with AI', () => {
    const { result } = renderHook(() => useHasPendingAiAttachments(10));
    expect(result.current).toBe(false);
  });

  it('is true when tools or skills were attached to the open agent version', () => {
    mocks.state.agent = [{ kind: 'toolkit', versionId: 10 }];
    const { result } = renderHook(() => useHasPendingAiAttachments(10));
    expect(result.current).toBe(true);
  });

  it('is true when Apply removed tools from the open agent version', () => {
    mocks.state.removed = [{ kind: 'toolkit', versionId: 10 }];
    const { result } = renderHook(() => useHasPendingAiAttachments(10));
    expect(result.current).toBe(true);
  });

  it('ignores what was attached to another version', () => {
    mocks.state.agent = [{ kind: 'toolkit', versionId: 99 }];
    const { result } = renderHook(() => useHasPendingAiAttachments(10));
    expect(result.current).toBe(false);
  });

  it('is true when skills were attached to the open pipeline version', () => {
    mocks.state.pipelineSkills = [{ skillId: 1, versionId: 10 }];
    const { result } = renderHook(() => useHasPendingAiAttachments(10));
    expect(result.current).toBe(true);
  });

  it('ignores skills attached to another pipeline version', () => {
    mocks.state.pipelineSkills = [{ skillId: 1, versionId: 99 }];
    const { result } = renderHook(() => useHasPendingAiAttachments(10));
    expect(result.current).toBe(false);
  });

  it('is false without a version', () => {
    mocks.state.pipelineSkills = [{ skillId: 1, versionId: 10 }];
    const { result } = renderHook(() => useHasPendingAiAttachments());
    expect(result.current).toBe(false);
  });
});
