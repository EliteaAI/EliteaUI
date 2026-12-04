// @vitest-environment jsdom
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { store } from '@/[fsd]/shared/config';
import '@testing-library/jest-dom/vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';

import { runHistoryApi } from '../../../api/runHistoryApi';
import { useRunPage } from '../useRunPage.hooks';

vi.hoisted(() => {
  const entries = new Map();
  globalThis.localStorage = {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, String(value)),
    removeItem: key => entries.delete(key),
    clear: () => entries.clear(),
  };
});

// An absolute base, so the real store can build its requests in jsdom
vi.mock('@/common/constants.js', async importOriginal => ({
  ...(await importOriginal()),
  VITE_SERVER_URL: 'http://localhost/api/v1',
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 2,
  useToast: () => ({ toastInfo: vi.fn() }),
}));

const server = { status: 'waiting_for_approval', listCalls: 0 };

const jsonResponse = body =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

beforeEach(() => {
  server.status = 'waiting_for_approval';
  server.listCalls = 0;
  // A fake server: deciding the run moves it on, and the list always reports where it is now
  globalThis.fetch = vi.fn(async input => {
    const url = input instanceof Request ? input.url : String(input);

    if (url.includes('/continue_predict/')) {
      server.status = 'success';
      return jsonResponse({ ok: true });
    }
    if (url.includes('/conversations/prompt_lib/')) {
      server.listCalls += 1;
      return jsonResponse({
        total: 1,
        rows: [
          { id: 1234, created_at: '2026-08-01T10:00:00', name: 'run', meta: {}, run_status: server.status },
        ],
      });
    }

    return jsonResponse({});
  });
});

afterEach(() => cleanup());

const Page = () => {
  const page = useRunPage({ entity: { source: 'agent', entityId: 3 } });

  return <span data-testid="status">{page.row?.run_status ?? 'none'}</span>;
};

// Runs against the real store and its tags, which the mocked-query tests cannot show
describe('useRunPage after a decision on a waiting run', () => {
  it('shows the new status of a run opened from the list, not its frozen snapshot', async () => {
    const snapshot = { id: 1234, created_at: '2026-08-01T10:00:00', run_status: 'waiting_for_approval' };
    render(
      <Provider store={store}>
        <MemoryRouter
          initialEntries={[
            { pathname: '/agents/all/3/history/1234', state: { runs: [snapshot], fromList: true } },
          ]}
        >
          <Routes>
            <Route
              path="/agents/:tab/:agentId/history/:runId"
              element={<Page />}
            />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );
    await waitFor(() => expect(server.listCalls).toBe(1));
    expect(screen.getByTestId('status')).toHaveTextContent('waiting_for_approval');

    await act(async () => {
      await store.dispatch(
        runHistoryApi.endpoints.decideWaitingRun.initiate({
          projectId: 2,
          conversationUuid: 'conversation-uuid',
          messageId: 'message-id',
          action: 'approve',
        }),
      );
    });

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('success'));
    expect(server.listCalls).toBe(2);
  });
});
