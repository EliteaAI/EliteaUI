// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useSuggestedApplicationValidation } from '../useSuggestedApplicationValidation.hooks';

const shared = vi.hoisted(() => ({ details: undefined, detailsQuery: vi.fn(), validate: vi.fn() }));

vi.mock('@/api/applications', () => ({
  useApplicationDetailsQuery: (...args) => {
    shared.detailsQuery(...args);
    return { data: shared.details };
  },
}));
vi.mock('@/hooks/application/useValidateApplicationVersion', () => ({
  default: args => shared.validate(args),
}));

const run = args => renderHook(() => useSuggestedApplicationValidation(args)).result.current;

describe('useSuggestedApplicationValidation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    shared.details = { id: 77, version_details: { id: 40 } };
  });

  it('validates the version the agent would be attached with and describes it as an agent tool', () => {
    const tool = run({ projectId: 1, applicationId: 77, entityType: 'agent', item: { name: 'A' } });

    expect(shared.validate).toHaveBeenCalledWith({
      projectId: 1,
      applicationId: 77,
      versionId: 40,
      forceSkip: false,
    });
    expect(tool).toMatchObject({
      name: 'A',
      type: 'application',
      agent_type: 'agent',
      id: null,
      settings: { application_id: 77, application_version_id: 40 },
    });
  });

  it('describes a pipeline as a pipeline tool', () => {
    expect(run({ projectId: 1, applicationId: 5, entityType: 'pipeline', item: {} }).agent_type).toBe(
      'pipeline',
    );
  });

  it('requests and validates nothing without an application id', () => {
    const tool = run({ projectId: 1, applicationId: undefined, entityType: 'agent', item: {} });

    expect(tool).toBeNull();
    expect(shared.detailsQuery).toHaveBeenCalledWith(expect.anything(), { skip: true });
    expect(shared.validate).toHaveBeenCalledWith(expect.objectContaining({ forceSkip: true }));
  });
});
