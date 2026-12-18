// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import useDiscardApplicationChanges from '../useDiscardApplicationChanges';

const mocks = vi.hoisted(() => ({ resetForm: vi.fn(), detach: vi.fn(), order: [] }));

vi.mock('formik', () => ({ useFormikContext: () => ({ resetForm: mocks.resetForm }) }));
vi.mock('@/[fsd]/features/agent/lib/hooks/useDetachAppliedAgentTools.hooks', () => ({
  useDetachAppliedAgentTools: () => mocks.detach,
}));

describe('useDiscardApplicationChanges', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.order = [];
    mocks.resetForm.mockImplementation(() => mocks.order.push('reset'));
    mocks.detach.mockImplementation(() => mocks.order.push('detach'));
  });

  it('resets the form, runs the other resets, and detaches what Edit with AI attached straight away', () => {
    const other = vi.fn(() => mocks.order.push('other'));
    const { result } = renderHook(() => useDiscardApplicationChanges(other));

    result.current.discardApplicationChanges();

    expect(mocks.order).toEqual(['reset', 'other', 'detach']);
  });

  it('works without other resets', () => {
    const { result } = renderHook(() => useDiscardApplicationChanges());

    result.current.discardApplicationChanges();

    expect(mocks.order).toEqual(['reset', 'detach']);
  });
});
