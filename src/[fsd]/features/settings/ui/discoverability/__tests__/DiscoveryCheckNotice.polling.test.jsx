// @vitest-environment jsdom
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import '@testing-library/jest-dom/vitest';
import { act, cleanup, render, screen } from '@testing-library/react';

// The real `@/api` barrel boots the app store; a self-contained base keeps the real endpoints,
// cache and refetch behaviour under test
vi.mock('@/api', () => {
  const eliteaApi = createApi({
    reducerPath: 'eliteaApi',
    baseQuery: fetchBaseQuery({ baseUrl: 'http://test.local' }),
    tagTypes: [],
    endpoints: () => ({}),
  });
  return { eliteaApi };
});
vi.mock('@/[fsd]/shared/config/store', () => ({ default: {} }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useToast: () => ({ toastError: vi.fn() }) }));
vi.mock('@/[fsd]/entities/edit-entity-with-ai', () => ({
  EditEntityComparisonLayout: () => null,
  TextDiffHighlight: () => null,
}));

const { configureStore } = await import('@reduxjs/toolkit');
const { eliteaApi } = await import('@/api');
const { default: DiscoveryCheckNotice } = await import('../components/DiscoveryCheckNotice');

const CHECK_URL = 'http://test.local/elitea_core/discovery_check/prompt_lib/2/application/7';

// The store batches subscriber notifications on an animation frame, which fake timers hold back
const STORE_NOTIFY_MS = 50;

const theme = createTheme({ palette: lightPalette });

const checkResponse = state =>
  new Response(JSON.stringify({ state, kind: 'agent', duplicates: [], duplicates_total: 0 }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });

const renderNotice = () => {
  const store = configureStore({
    reducer: {
      [eliteaApi.reducerPath]: eliteaApi.reducer,
      settings: (state = { project: { id: 2 } }) => state,
    },
    middleware: getDefault => getDefault().concat(eliteaApi.middleware),
  });
  render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <MemoryRouter>
          <DiscoveryCheckNotice
            projectId={2}
            entityType="application"
            entityId={7}
          />
        </MemoryRouter>
      </ThemeProvider>
    </Provider>,
  );
};

const advance = async milliseconds => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
};

describe('a pending discovery check', () => {
  let fetchSpy;
  let checkStates;

  const requestedUrls = () =>
    fetchSpy.mock.calls.map(([request]) => (request instanceof Request ? request.url : String(request)));

  beforeEach(() => {
    vi.useFakeTimers();
    fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() => Promise.resolve(checkResponse(checkStates.shift() ?? 'pending')));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('re-reads only its own endpoint after about 3, 6 and 12 seconds, then every 6 seconds for a minute', async () => {
    checkStates = [];
    renderNotice();
    await advance(STORE_NOTIFY_MS);
    expect(screen.getByTestId('discovery-check-pending')).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await advance(2900);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    await advance(200);
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    await advance(3100);
    expect(fetchSpy).toHaveBeenCalledTimes(3);

    await advance(5000);
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    await advance(1200);
    expect(fetchSpy).toHaveBeenCalledTimes(4);

    // One step per re-read: React applies the update that schedules the next one between the steps
    for (let fetchCount = 5; fetchCount <= 12; fetchCount += 1) {
      await advance(6100);
      expect(fetchSpy).toHaveBeenCalledTimes(fetchCount);
    }

    await advance(120000);
    expect(fetchSpy).toHaveBeenCalledTimes(12);
    expect(new Set(requestedUrls())).toEqual(new Set([CHECK_URL]));
    expect(screen.getByTestId('discovery-check-pending')).toBeInTheDocument();
  });

  it('stops at the first state that is not pending', async () => {
    checkStates = ['pending', 'needs_rework'];
    renderNotice();
    await advance(STORE_NOTIFY_MS);
    expect(screen.getByTestId('discovery-check-pending')).toBeInTheDocument();

    await advance(3100);
    expect(screen.getByTestId('discovery-check-rework')).toBeInTheDocument();
    expect(screen.queryByTestId('discovery-check-pending')).not.toBeInTheDocument();

    await advance(60000);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(requestedUrls()).toEqual([CHECK_URL, CHECK_URL]);
  });

  it('is not re-read at all when the first state is settled', async () => {
    checkStates = ['needs_rework'];
    renderNotice();
    await advance(STORE_NOTIFY_MS);
    expect(screen.getByTestId('discovery-check-rework')).toBeInTheDocument();

    await advance(60000);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});
