// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { getStoredLoginLookupKey, useStoredLoginCredentials } from '../useStoredLoginCredentials.hooks';

// #7494: a credential is read by its exact title, so one on a later page of the list is still found
const mocks = vi.hoisted(() => ({ dispatch: vi.fn(), unsubscribe: vi.fn(), cache: {} }));

vi.mock('react-redux', () => ({
  useDispatch: () => mocks.dispatch,
  useSelector: selector => selector({}),
}));
vi.mock('@/api/configurations', () => ({
  configurationsApi: {
    endpoints: {
      getConfigurationsByType: {
        initiate: args => ({ initiated: args }),
        select: args => () => ({ data: mocks.cache[JSON.stringify(args)] }),
      },
    },
  },
}));

const ARGS = { projectId: 5, type: 'outlook', params: { elitea_title: 'mail' } };
const LOOKUP = { projectId: 5, type: 'outlook', title: 'mail' };

describe('useStoredLoginCredentials (#7494)', () => {
  beforeEach(() => {
    mocks.cache = {};
    mocks.dispatch.mockReset().mockReturnValue({ unsubscribe: mocks.unsubscribe });
    mocks.unsubscribe.mockReset();
  });

  it('requests each credential by its exact title', () => {
    renderHook(() => useStoredLoginCredentials([LOOKUP]));

    expect(mocks.dispatch).toHaveBeenCalledWith({ initiated: ARGS });
  });

  it('returns the credential with the title, whichever others the answer holds', () => {
    const wanted = { uuid: 'u1', elitea_title: 'mail' };
    mocks.cache[JSON.stringify(ARGS)] = { items: [{ uuid: 'u0', elitea_title: 'other' }, wanted] };

    const { result } = renderHook(() => useStoredLoginCredentials([LOOKUP]));

    expect(result.current[getStoredLoginLookupKey(LOOKUP)]).toBe(wanted);
  });

  it('returns nothing for a credential not answered yet', () => {
    const { result } = renderHook(() => useStoredLoginCredentials([LOOKUP]));

    expect(result.current[getStoredLoginLookupKey(LOOKUP)]).toBeUndefined();
  });

  it('asks nothing for no lookups and lets go of the requests on unmount', () => {
    renderHook(() => useStoredLoginCredentials([]));
    expect(mocks.dispatch).not.toHaveBeenCalled();

    renderHook(() => useStoredLoginCredentials([LOOKUP])).unmount();
    expect(mocks.unsubscribe).toHaveBeenCalledTimes(1);
  });
});
