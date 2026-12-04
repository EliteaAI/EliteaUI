// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { act, cleanup, renderHook } from '@testing-library/react';

import { useGetCurrentMCPSchemas } from '../useGetCurrentMCPSchemas.hooks';
import { useGetCurrentToolkitSchemas } from '../useGetCurrentToolkitSchemas.hooks';

const PROJECT_ID = 2;
const UNANSWERED = { isSuccess: false, isError: false };
const SUCCEEDED = { isSuccess: true, isError: false };
const FAILED = { isSuccess: false, isError: true };

const shared = vi.hoisted(() => ({
  plainRequest: {},
  mcpRequest: {},
  toolkitSchemas: {},
  mcpSchemas: {},
  handlers: new Set(),
  trigger: null,
  plainFetching: false,
  mcpFetching: false,
}));

vi.mock('react-redux', () => ({
  useSelector: selector =>
    selector({ applications: { toolkitSchemas: shared.toolkitSchemas, mcpSchemas: shared.mcpSchemas } }),
}));

vi.mock('@/api/eliteaApi.js', () => ({
  eliteaApi: {
    endpoints: {
      toolkitTypes: {
        select: args => () => (args.params?.mcp ? shared.mcpRequest : shared.plainRequest),
      },
    },
  },
}));

vi.mock('@/api/toolkits', async () => {
  const { useRef } = await vi.importActual('react');
  return {
    useLazyToolkitTypesQuery: () => {
      const lastArgsRef = useRef();
      const trigger = args => {
        lastArgsRef.current = args;
        return shared.trigger(args);
      };
      const fetchingByKind = lastArgsRef.current?.params?.mcp ? shared.mcpFetching : shared.plainFetching;
      return [trigger, { isFetching: Boolean(lastArgsRef.current && fetchingByKind) }];
    },
  };
});

vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => PROJECT_ID,
}));

vi.mock('@/[fsd]/features/auth/lib/hooks/useSocket.hooks', async () => {
  const { useEffect } = await vi.importActual('react');
  return {
    useSocket: (event, handler) => {
      useEffect(() => {
        shared.handlers.add(handler);
        return () => shared.handlers.delete(handler);
      }, [handler]);
    },
  };
});

vi.mock('@/common/constants', () => ({ sioEvents: { mcp_status: 'mcp_status' } }));

const emitMcpStatus = payload => {
  [...shared.handlers].forEach(handler => handler(payload));
};

const plainFetches = () => shared.trigger.mock.calls.filter(([args]) => !args.params?.mcp);
const mcpFetches = () => shared.trigger.mock.calls.filter(([args]) => args.params?.mcp === true);

const renderInstances = options =>
  renderHook(() => [
    useGetCurrentToolkitSchemas(options),
    useGetCurrentToolkitSchemas(options),
    useGetCurrentToolkitSchemas(options),
  ]);

const flushPendingFetches = () => act(async () => {});

describe('useGetCurrentToolkitSchemas MCP schemas', () => {
  beforeEach(() => {
    shared.trigger = vi.fn(() => ({ unwrap: () => Promise.resolve({}) }));
    shared.plainRequest = SUCCEEDED;
    shared.mcpRequest = SUCCEEDED;
    shared.toolkitSchemas = { github: {} };
    shared.mcpSchemas = {};
  });

  afterEach(async () => {
    await flushPendingFetches();
    cleanup();
  });

  it('returns the MCP map next to the plain map', () => {
    shared.mcpSchemas = { jira: { title: 'jira' } };

    const { result } = renderHook(() => useGetCurrentToolkitSchemas());

    expect(result.current.mcpSchemas).toBe(shared.mcpSchemas);
  });

  it('fetches the MCP map once for every instance on the page', () => {
    shared.mcpRequest = UNANSWERED;

    renderInstances({});

    expect(mcpFetches()).toEqual([[{ projectId: PROJECT_ID, params: { mcp: true } }]]);
  });

  it('treats an empty MCP answer as answered and does not fetch again', () => {
    shared.mcpRequest = SUCCEEDED;
    shared.mcpSchemas = {};

    renderInstances({});

    expect(mcpFetches()).toHaveLength(0);
  });

  it('does not fetch the MCP map when skipped', () => {
    shared.mcpRequest = UNANSWERED;

    renderInstances({ skip: true });

    expect(mcpFetches()).toHaveLength(0);
  });

  it('refetches both maps once per mcp_status event, however many instances listen', () => {
    renderInstances({ isMCP: true });

    act(() => emitMcpStatus({ connected: true, project_id: PROJECT_ID, type: 'jira' }));

    expect(plainFetches()).toEqual([[{ projectId: PROJECT_ID }]]);
    expect(mcpFetches()).toEqual([[{ projectId: PROJECT_ID, params: { mcp: true } }]]);
  });

  it('refetches again for the next mcp_status event', () => {
    renderInstances({ isMCP: true });

    act(() => emitMcpStatus({ connected: true, project_id: PROJECT_ID, type: 'jira' }));
    act(() => emitMcpStatus({ connected: false, project_id: PROJECT_ID, type: 'jira' }));

    expect(plainFetches()).toHaveLength(2);
    expect(mcpFetches()).toHaveLength(2);
  });

  it('ignores mcp_status on pages that do not follow MCP servers', () => {
    renderInstances({});

    act(() => emitMcpStatus({ connected: true, project_id: PROJECT_ID, type: 'jira' }));

    expect(shared.trigger).not.toHaveBeenCalled();
  });
});

describe('useGetCurrentMCPSchemas refetch', () => {
  beforeEach(() => {
    shared.trigger = vi.fn(() => ({ unwrap: () => Promise.resolve({}) }));
    shared.mcpRequest = SUCCEEDED;
  });

  afterEach(async () => {
    await flushPendingFetches();
    cleanup();
  });

  it('refreshes the MCP map, not the plain one', () => {
    renderHook(() => useGetCurrentMCPSchemas({ refetch: true }));

    expect(shared.trigger.mock.calls).toEqual([[{ projectId: PROJECT_ID, params: { mcp: true } }]]);
  });
});

describe('useGetCurrentMCPSchemas after a failed request', () => {
  const unhandledRejections = [];
  const recordUnhandledRejection = reason => unhandledRejections.push(reason);

  beforeEach(() => {
    unhandledRejections.length = 0;
    globalThis.process.on('unhandledRejection', recordUnhandledRejection);
    shared.trigger = vi.fn(() => ({ unwrap: () => Promise.reject(new Error('mcp listing failed')) }));
    shared.mcpRequest = UNANSWERED;
  });

  afterEach(async () => {
    globalThis.process.off('unhandledRejection', recordUnhandledRejection);
    await flushPendingFetches();
    cleanup();
  });

  it('swallows the rejected fetch instead of leaving it unhandled', async () => {
    renderHook(() => useGetCurrentMCPSchemas({ isMCP: true }));
    await flushPendingFetches();
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(mcpFetches()).toHaveLength(1);
    expect(unhandledRejections).toEqual([]);
  });

  it('fetches again on the next mount once the request has failed', async () => {
    const firstMount = renderHook(() => useGetCurrentMCPSchemas({ isMCP: true }));
    await flushPendingFetches();
    firstMount.unmount();

    shared.mcpRequest = FAILED;
    renderHook(() => useGetCurrentMCPSchemas({ isMCP: true }));
    await flushPendingFetches();

    expect(mcpFetches()).toHaveLength(2);
  });
});

describe('useGetCurrentToolkitSchemas loading state with the MCP map', () => {
  beforeEach(() => {
    shared.trigger = vi.fn(() => ({ unwrap: () => Promise.resolve({}) }));
    shared.plainRequest = SUCCEEDED;
    shared.toolkitSchemas = { github: {} };
    shared.mcpSchemas = {};
    shared.plainFetching = false;
    shared.mcpFetching = false;
  });

  afterEach(async () => {
    await flushPendingFetches();
    cleanup();
  });

  const settledWhen = (mcpRequest, options = {}) => {
    shared.mcpRequest = mcpRequest;
    return renderHook(() => useGetCurrentToolkitSchemas(options)).result.current.isSettled;
  };

  it('is not settled while ?mcp=true is pending, even with the plain map loaded', () => {
    expect(settledWhen(UNANSWERED)).toBe(false);
  });

  it('settles once ?mcp=true succeeds', () => {
    expect(settledWhen(SUCCEEDED)).toBe(true);
  });

  it('settles when ?mcp=true fails, so the loader does not spin forever', () => {
    expect(settledWhen(FAILED)).toBe(true);
  });

  it('is not held back by ?mcp=true when skipped', () => {
    expect(settledWhen(UNANSWERED, { skip: true })).toBe(true);
  });

  it('reports fetching while only ?mcp=true is in flight', () => {
    shared.mcpRequest = UNANSWERED;
    shared.mcpFetching = true;

    const { result, rerender } = renderHook(() => useGetCurrentToolkitSchemas());
    rerender();

    expect(mcpFetches()).toHaveLength(1);
    expect(plainFetches()).toHaveLength(0);
    expect(result.current.isFetching).toBe(true);
  });
});
