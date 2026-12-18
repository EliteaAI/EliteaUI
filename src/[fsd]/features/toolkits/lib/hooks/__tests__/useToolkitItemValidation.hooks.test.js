// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useToolkitItemValidation } from '../useToolkitItemValidation.hooks';

const shared = vi.hoisted(() => ({ result: {}, query: vi.fn() }));

vi.mock('@/api/toolkits', () => ({
  useValidateToolkitQuery: (...args) => {
    shared.query(...args);
    return shared.result;
  },
}));
vi.mock('@/[fsd]/features/mcp/lib/helpers', () => ({ McpAuthHelpers: { getAllTokens: () => ({}) } }));

const run = (args = { projectId: 1, toolkitId: 5 }) =>
  renderHook(() => useToolkitItemValidation(args)).result.current;

describe('useToolkitItemValidation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    shared.result = {};
  });

  it('reports nothing for a valid toolkit', () => {
    expect(run().validationInfo).toBe('');
  });

  it('asks the validation API for the toolkit, and not at all without a toolkit id', () => {
    run({ projectId: 1, toolkitId: 5 });
    expect(shared.query).toHaveBeenLastCalledWith(
      { projectId: 1, toolkitId: 5, mcpTokens: {} },
      { skip: false },
    );

    run({ projectId: 1, toolkitId: undefined });
    expect(shared.query).toHaveBeenLastCalledWith(expect.anything(), { skip: true });
  });

  it('turns the settings errors of a 400 into one message', () => {
    shared.result = {
      error: {
        status: 400,
        data: { settings_errors: [{ loc: ['settings', 'jira_configuration'], msg: 'Field required' }] },
      },
    };

    expect(run().validationInfo).toBe('Field required');
  });

  it('shows a connection error and keeps the refusal code of a governed one', () => {
    shared.result = {
      error: {
        status: 400,
        data: { connection_errors: [{ message: 'Refused by governance', code: 'GOV-1' }] },
      },
    };

    const result = run();
    expect(result.validationInfo).toBe('Refused by governance');
    expect(result.governedRefusal).toEqual({ message: 'Refused by governance', code: 'GOV-1' });
  });

  it('shows the plain error text of the validator', () => {
    shared.result = { error: { status: 400, data: { error: 'Toolkit not found' } } };

    expect(run().validationInfo).toBe('Toolkit not found');
  });

  it('ignores a failed request that is not a validation result', () => {
    shared.result = { error: { status: 500, data: { error: 'boom' } } };

    expect(run().validationInfo).toBe('');
  });
});
