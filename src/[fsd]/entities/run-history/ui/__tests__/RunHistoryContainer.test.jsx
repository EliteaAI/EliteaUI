// @vitest-environment jsdom
import { Provider } from 'react-redux';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Box, ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import { store } from '@/[fsd]/shared/config';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import RunHistoryContainer from '../RunHistoryContainer';

vi.hoisted(() => {
  const entries = new Map();

  globalThis.localStorage = {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, String(value)),
    removeItem: key => entries.delete(key),
    clear: () => entries.clear(),
  };
});

const CONVERSATION_ID = 1234;

// One mutable result object with a stable identity: RTK Query hands back stable references, and a
// fresh literal per render would loop the effect that mirrors `data` into state.
const { fetchRunList, queryResult } = vi.hoisted(() => ({
  fetchRunList: vi.fn(),
  queryResult: {
    data: undefined,
    isUninitialized: false,
    isLoading: false,
    isFetching: false,
    isError: false,
    error: undefined,
  },
}));

vi.mock('@/[fsd]/entities/run-history/api', () => {
  const queryTuple = [fetchRunList, queryResult];

  return {
    RunHistoryApi: {
      useLazyGetRunHistoryListQuery: () => queryTuple,
      // The shared row actions menu (reused in the run header) deletes through this mutation
      useDeleteRunHistoryItemMutation: () => [vi.fn(), { isLoading: false }],
    },
  };
});

const CONVERSATION_ROWS = [
  { id: 1234, created_at: '2026-08-01T10:00:00', duration: 5, entry: {} },
  { id: 5678, created_at: '2026-07-01T10:00:00', duration: 5, entry: {} },
];

beforeEach(() => {
  vi.clearAllMocks();
  receivedRowSets.length = 0;
  receivedListProps.length = 0;
  queryResult.data = { rows: CONVERSATION_ROWS, total: CONVERSATION_ROWS.length };
  queryResult.isUninitialized = false;
  queryResult.isLoading = false;
  queryResult.isFetching = false;
  queryResult.isError = false;
  queryResult.error = undefined;
});

const receivedRowSets = [];
const receivedListProps = [];
vi.mock('@/[fsd]/entities/run-history/ui', () => ({
  RunHistoryList: props => {
    receivedRowSets.push(props.conversations);
    receivedListProps.push(props);

    return (
      <Box data-testid="list">
        {props.conversations.map(row => (
          <button
            key={row.id}
            data-testid={`select-${row.id}`}
            data-run-id={row.id}
            onClick={() => props.handleHistoryItemSelect(row.id)}
          />
        ))}
        <button
          data-testid="delete-selected"
          onClick={() => props.handleHistoryItemSelect(null)}
        />
        {props.manualLoadMore && props.onLoadMore && props.listCurrentSize < props.totalAvailableCount && (
          <button
            data-testid="manual-load-more"
            onClick={props.onLoadMore}
          />
        )}
      </Box>
    );
  },
}));

vi.mock('@/[fsd]/shared/lib/hooks/useSelectedProject.hooks', () => ({ useSelectedProjectId: () => 7 }));

vi.mock('@/[fsd]/shared/lib/hooks/useIsSmallWindow.hooks', () => ({
  useIsSmallWindow: () => ({ isSmallWindow: false }),
}));

afterEach(() => cleanup());

const theme = createTheme(getDesignTokens('light'));

const LocationProbe = () => {
  const { pathname, search, state } = useLocation();

  return (
    <>
      <Box data-testid="pathname">{pathname}</Box>
      <Box data-testid="search">{search}</Box>
      <Box data-testid="state">{JSON.stringify(state)}</Box>
    </>
  );
};

const containerTree = (search, containerProps = {}) => (
  <Provider store={store}>
    <MemoryRouter initialEntries={[`/agents/1${search}`]}>
      <ThemeProvider theme={theme}>
        <RunHistoryContainer
          entityId={1}
          source="agent"
          versions={[]}
          {...containerProps}
        />
        <LocationProbe />
      </ThemeProvider>
    </MemoryRouter>
  </Provider>
);

const renderContainer = (search, containerProps = {}) => render(containerTree(search, containerProps));

describe('RunHistoryContainer owner project', () => {
  it('asks for the runs of the owner project it is given', () => {
    renderContainer('', { source: 'skill', entityProjectId: 1 });

    expect(fetchRunList).toHaveBeenCalledWith(expect.objectContaining({ entityId: 1, entityProjectId: 1 }));
  });

  it('asks again when the owner project changes', () => {
    const { rerender } = renderContainer('', { source: 'skill', entityProjectId: 7 });
    rerender(containerTree('', { source: 'skill', entityProjectId: 1 }));

    expect(fetchRunList).toHaveBeenLastCalledWith(expect.objectContaining({ entityProjectId: 1 }));
  });
});

describe('RunHistoryContainer query params', () => {
  it('does not fetch or offer more conversation pages when conversations are skipped', () => {
    renderContainer('', { skipConversations: true, additionalRows: [{ id: 'scheduled' }] });

    expect(fetchRunList).not.toHaveBeenCalled();
    expect(screen.getByTestId('select-scheduled')).toBeInTheDocument();
    expect(receivedListProps.at(-1).onLoadMore).toBeUndefined();
  });

  it('fetches one additional page only when manually requested', () => {
    queryResult.data = { rows: CONVERSATION_ROWS, total: 1000 };
    renderContainer('', { manualLoadMore: true, filterRow: () => false });

    expect(fetchRunList).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('manual-load-more'));
    expect(fetchRunList).toHaveBeenCalledTimes(2);
    expect(fetchRunList).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 }));
  });

  it('merges the query params into the run list request', () => {
    renderContainer('', { queryParams: { schedule_id: 42 } });

    expect(fetchRunList).toHaveBeenCalledWith(
      expect.objectContaining({ entityId: 1, page: 0, schedule_id: 42 }),
    );
  });

  describe('RunHistoryContainer row filtering', () => {
    it('filters decorated conversations and additional rows together', () => {
      renderContainer('', {
        decorateRow: row => ({ ...row, run_status: row.id === 1234 ? 'partial' : 'success' }),
        additionalRows: [{ id: 'index-run', run_status: 'partial' }],
        filterRow: row => row.run_status === 'partial',
      });

      expect(screen.getByTestId('select-1234')).toBeInTheDocument();
      expect(screen.getByTestId('select-index-run')).toBeInTheDocument();
      expect(screen.queryByTestId('select-5678')).not.toBeInTheDocument();
    });
  });

  it('sends no extra params when none are given', () => {
    renderContainer('');

    expect(fetchRunList).toHaveBeenCalledWith(
      expect.not.objectContaining({ schedule_id: expect.anything() }),
    );
  });

  it('asks again when the query params change', () => {
    const { rerender } = renderContainer('', { queryParams: { schedule_id: 1 } });
    rerender(containerTree('', { queryParams: { schedule_id: 2 } }));

    expect(fetchRunList).toHaveBeenLastCalledWith(expect.objectContaining({ schedule_id: 2 }));
  });
});

describe('RunHistoryContainer height', () => {
  // A height from the viewport ignored the filters above the list, which cut off its bottom rows and
  // the load-more trigger, so older runs never loaded (EL-7422)
  it('fills the space the page leaves instead of guessing from the viewport', () => {
    renderContainer('');

    const layout = screen.getByTestId('run-history-layout');

    expect(layout).toHaveStyle({ flexGrow: '1', minHeight: '0' });
    expect(layout.style.height).toBe('');
    expect(getComputedStyle(layout).height).not.toMatch(/100vh/);
  });

  it('lets its root grow inside the page, so the layout gets that height', () => {
    renderContainer('');

    expect(screen.getByTestId('run-history-layout').parentElement).toHaveStyle({
      display: 'flex',
      flexDirection: 'column',
      flexGrow: '1',
      minHeight: '0',
    });
  });
});

describe('RunHistoryContainer list column width', () => {
  // Beside the chat the table takes two thirds of the width from the flex split, not a fixed width (ticket #7682)
  it('does not cap the list at a fixed width with schedule and status columns', () => {
    renderContainer('', {
      extraColumns: [
        { id: 'schedule', label: 'Schedule/Webhook', width: '10rem', render: () => '—' },
        { id: 'status', label: 'Status', width: '9.5rem', render: () => '—' },
      ],
    });

    expect(screen.getByTestId('run-history-list-column')).not.toHaveStyle({ maxWidth: '48rem' });
  });

  it('does not cap the list at a fixed width with a Complexity column either', () => {
    renderContainer('', {
      extraColumns: [
        { id: 'schedule', label: 'Schedule/Webhook', width: '10rem', render: () => '—' },
        { id: 'status', label: 'Status', width: '9.5rem', render: () => '—' },
        { id: 'complexity', label: 'Complexity', width: '7.5rem', render: () => '—' },
      ],
    });

    expect(screen.getByTestId('run-history-list-column')).not.toHaveStyle({ maxWidth: '55.5rem' });
  });

  it('does not cap the list at 32 rem for the other histories', () => {
    renderContainer('');

    expect(screen.getByTestId('run-history-list-column')).not.toHaveStyle({ maxWidth: '32rem' });
  });
});

describe('RunHistoryContainer list error', () => {
  it('shows the server text of a refused filter and retries on request', () => {
    queryResult.isError = true;
    queryResult.error = { status: 400, data: { code: 'invalid_input', error: 'Unknown trigger type' } };
    renderContainer('');
    fetchRunList.mockClear();

    expect(screen.getByTestId('run-history-error')).toHaveTextContent('Unknown trigger type');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(fetchRunList).toHaveBeenCalledTimes(1);
  });

  it('says the Complexity labels are unavailable on that 503, not a plain failure', () => {
    queryResult.isError = true;
    queryResult.error = {
      status: 503,
      data: { code: 'complexity_unavailable', error: 'Traceback: usage down' },
    };
    renderContainer('');

    expect(screen.getByTestId('run-history-error')).toHaveTextContent('Complexity labels are not available');
    expect(screen.getByTestId('run-history-error')).not.toHaveTextContent('Traceback');
  });

  it('shows the plain text for a 503 that is not the Complexity one', () => {
    queryResult.isError = true;
    queryResult.error = { status: 503, data: { error: 'Traceback: db down' } };
    renderContainer('');

    expect(screen.getByTestId('run-history-error')).toHaveTextContent('Failed to load the run history.');
  });

  it('tells the user when the Complexity filter returned only the newest runs', () => {
    queryResult.data = { ...queryResult.data, complexityTruncated: true };
    renderContainer('');

    expect(screen.getByTestId('run-history-complexity-truncated')).toHaveTextContent(
      'Showing the newest ones',
    );
  });

  it('shows no truncation note for a complete answer', () => {
    renderContainer('');

    expect(screen.queryByTestId('run-history-complexity-truncated')).not.toBeInTheDocument();
  });

  it('hides the server text of a server error and shows the plain text', () => {
    queryResult.isError = true;
    queryResult.error = { status: 500, data: { error: 'Traceback: db down' } };
    renderContainer('');

    expect(screen.getByTestId('run-history-error')).toHaveTextContent('Failed to load the run history.');
    expect(screen.getByTestId('run-history-error')).not.toHaveTextContent('Traceback');
  });

  it('shows a plain text when the answer has no message', () => {
    queryResult.isError = true;
    queryResult.error = { status: 500 };
    renderContainer('');

    expect(screen.getByTestId('run-history-error')).toHaveTextContent('Failed to load the run history.');
  });

  it('shows no error text for a good answer', () => {
    renderContainer('');

    expect(screen.queryByTestId('run-history-error')).not.toBeInTheDocument();
  });
});

describe('RunHistoryContainer opening a run', () => {
  it('opens the run on its own page, not in the list', () => {
    renderContainer('?destTab=History');

    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    expect(screen.getByTestId('pathname')).toHaveTextContent(`/agents/1/${CONVERSATION_ID}`);
    // the list's own search (its filters) travels with the reader
    expect(screen.getByTestId('search')).toHaveTextContent('destTab=History');
  });

  it('hands the run page the rows in the list order, so previous and next follow it', () => {
    renderContainer('');

    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    const { runs, fromList } = JSON.parse(screen.getByTestId('state').textContent);

    expect(runs.map(row => row.id)).toEqual([1234, 5678]);
    expect(fromList).toBe(true);
  });

  it('keeps an index run entry out of the navigation state', () => {
    renderContainer('');

    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    const { runs } = JSON.parse(screen.getByTestId('state').textContent);

    expect(runs.every(row => row.entry === undefined)).toBe(true);
  });

  it('opens nothing when the list reports no run, as after a deletion', () => {
    renderContainer('');

    fireEvent.click(screen.getByTestId('delete-selected'));

    expect(screen.getByTestId('pathname').textContent).toBe('/agents/1');
  });
});

describe('RunHistoryContainer links made before runs had their own page', () => {
  it('sends history_run_id to the run page, replacing the list entry so Back skips it', () => {
    renderContainer(`?history_run_id=${CONVERSATION_ID}&destTab=History`);

    expect(screen.getByTestId('pathname')).toHaveTextContent(`/agents/1/${CONVERSATION_ID}`);
    expect(screen.getByTestId('search').textContent).not.toContain('history_run_id');
    expect(screen.getByTestId('search')).toHaveTextContent('destTab=History');
  });

  it('marks the run as not opened from the list, so its close button opens the list', () => {
    renderContainer(`?history_run_id=${CONVERSATION_ID}`);

    expect(JSON.parse(screen.getByTestId('state').textContent).fromList).toBe(false);
  });

  it('keeps an index run id intact', () => {
    renderContainer(`?history_run_id=${encodeURIComponent('index-run:docs:404')}`);

    expect(decodeURIComponent(screen.getByTestId('pathname').textContent)).toContain('index-run:docs:404');
  });

  it('leaves the list alone when there is no run id', () => {
    renderContainer('');

    expect(screen.getByTestId('pathname')).toHaveTextContent('/agents/1');
  });
});
