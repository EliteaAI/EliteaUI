// @vitest-environment jsdom
import { Provider } from 'react-redux';
import { MemoryRouter, useLocation, useSearchParams } from 'react-router-dom';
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
const { fetchRunList, queryResult, toastInfo } = vi.hoisted(() => ({
  fetchRunList: vi.fn(),
  toastInfo: vi.fn(),
  queryResult: {
    data: undefined,
    isUninitialized: false,
    isLoading: false,
    isFetching: false,
    isError: false,
    error: undefined,
  },
}));

vi.mock('@/[fsd]/shared/lib/hooks/useToast.hooks', () => ({
  useToast: () => ({ toastSuccess: vi.fn(), toastError: vi.fn(), toastInfo }),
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
  receivedChatProps.length = 0;
  queryResult.data = { rows: CONVERSATION_ROWS, total: CONVERSATION_ROWS.length };
  queryResult.isUninitialized = false;
  queryResult.isLoading = false;
  queryResult.isFetching = false;
  queryResult.isError = false;
  queryResult.error = undefined;
});

const receivedRowSets = [];
const receivedChatProps = [];

vi.mock('@/[fsd]/entities/run-history/ui', () => ({
  RunHistoryList: props => {
    receivedRowSets.push(props.conversations);

    return (
      <Box
        data-testid="selection"
        data-value={String(props.selectedHistoryItem)}
        data-type={typeof props.selectedHistoryItem}
      >
        {props.conversations.map(row => (
          <button
            key={row.id}
            data-testid={`select-${row.id}`}
            data-run-id={row.id}
            onClick={() => props.handleHistoryItemSelect(row.id)}
          />
        ))}
      </Box>
    );
  },
  RunHistoryChat: props => {
    receivedChatProps.push(props);

    return null;
  },
}));

const DetailComponent = props => <Box data-testid="detail">{String(props.row.id)}</Box>;

const INDEX_RUN_ROW = {
  id: 'index-run:docs:1787028832.4885912',
  created_at: '2026-06-01T10:00:00',
  duration: 2,
  hasConversation: false,
  canShare: true,
  entry: {},
};

vi.mock('@/[fsd]/shared/lib/hooks/useSelectedProject.hooks', () => ({ useSelectedProjectId: () => 7 }));

vi.mock('@/[fsd]/shared/lib/hooks/useIsSmallWindow.hooks', () => ({
  useIsSmallWindow: () => ({ isSmallWindow: false }),
}));

afterEach(() => cleanup());

const theme = createTheme(getDesignTokens('light'));

const LocationProbe = () => <Box data-testid="search">{useLocation().search}</Box>;

const ReshareControl = () => {
  const [, setSearchParams] = useSearchParams();

  return (
    <>
      <button
        data-testid="reshare"
        onClick={() => setSearchParams({ history_run_id: String(CONVERSATION_ID) })}
      />
      <button
        data-testid="open-gone-link"
        onClick={() => setSearchParams({ history_run_id: '404' })}
      />
      {/* What the browser Back button does to the address bar: the open run's id is gone */}
      <button
        data-testid="back"
        onClick={() =>
          setSearchParams(
            params => {
              params.delete('history_run_id');
              return params;
            },
            { replace: true },
          )
        }
      />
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
          DetailComponent={DetailComponent}
          {...containerProps}
        />
        <LocationProbe />
        <ReshareControl />
      </ThemeProvider>
    </MemoryRouter>
  </Provider>
);

const renderContainer = (search, containerProps = {}) => render(containerTree(search, containerProps));

describe('RunHistoryContainer shared-link restore', () => {
  it('restores a shared run as a number so it matches a conversation id', () => {
    renderContainer(`?history_run_id=${CONVERSATION_ID}`);

    const selection = screen.getByTestId('selection');

    expect(selection).toHaveAttribute('data-value', '1234');
    expect(selection).toHaveAttribute('data-type', 'number');
    expect(screen.getByTestId('detail')).toHaveTextContent('1234');
  });

  it('opens no run when none is named', () => {
    renderContainer('');

    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', 'null');
  });

  it('lets the reader pick another run once the shared one is open', () => {
    renderContainer(`?history_run_id=${CONVERSATION_ID}`);

    fireEvent.click(screen.getByTestId('select-5678'));

    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', '5678');
  });

  it('drops the consumed run id so a reload does not re-pin the selection', () => {
    renderContainer(`?history_run_id=${CONVERSATION_ID}&destTab=History`);

    expect(screen.getByTestId('search')).toHaveTextContent('destTab=History');
    expect(screen.getByTestId('search').textContent).not.toContain('history_run_id');
  });

  it('restores an index run whose id is not a number', () => {
    renderContainer(`?history_run_id=${encodeURIComponent(INDEX_RUN_ROW.id)}`, {
      additionalRows: [INDEX_RUN_ROW],
    });

    const selection = screen.getByTestId('selection');

    expect(selection).toHaveAttribute('data-value', INDEX_RUN_ROW.id);
    expect(selection).toHaveAttribute('data-type', 'string');
    expect(screen.getByTestId('detail')).toHaveTextContent(INDEX_RUN_ROW.id);
  });

  it('waits for the index runs before giving up on a shared run', () => {
    renderContainer(`?history_run_id=${encodeURIComponent(INDEX_RUN_ROW.id)}`, {
      additionalRows: [],
      additionalRowsLoading: true,
    });

    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', 'null');
    expect(screen.getByTestId('search').textContent).toContain('history_run_id');
  });

  it('waits for the conversations query to start before giving up on a shared run', () => {
    queryResult.data = undefined;
    queryResult.isUninitialized = true;

    renderContainer(`?history_run_id=${CONVERSATION_ID}`, { additionalRows: [INDEX_RUN_ROW] });

    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', 'null');
    expect(screen.getByTestId('search').textContent).toContain('history_run_id');
  });

  it('opens a conversation the list has not paged to yet', () => {
    queryResult.data = { rows: CONVERSATION_ROWS, total: 40 };

    renderContainer('?history_run_id=99999');

    const selection = screen.getByTestId('selection');

    expect(selection).toHaveAttribute('data-value', '99999');
    expect(selection).toHaveAttribute('data-type', 'number');
    expect(toastInfo).not.toHaveBeenCalled();
  });

  it('says so rather than silently opening another run once the list is complete', () => {
    renderContainer('?history_run_id=99999');

    expect(toastInfo).toHaveBeenCalledWith('That run is not in this list.');
    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', 'null');
  });

  it('does not treat an index run as a run on an unfetched page', () => {
    queryResult.data = { rows: CONVERSATION_ROWS, total: 40 };

    renderContainer(`?history_run_id=${encodeURIComponent('index-run:docs:404')}`);

    expect(toastInfo).toHaveBeenCalledWith('That run is not in this list.');
    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', 'null');
  });

  it('does not walk the pagination looking for a run it cannot see', () => {
    queryResult.data = { rows: CONVERSATION_ROWS, total: 40 };

    renderContainer('?history_run_id=99999');

    expect(fetchRunList).toHaveBeenCalledTimes(1);
    expect(fetchRunList).toHaveBeenCalledWith(expect.objectContaining({ page: 0 }));
  });

  it('reports a missing run once, not on every render', () => {
    renderContainer('?history_run_id=99999');

    fireEvent.click(screen.getByTestId('select-5678'));
    fireEvent.click(screen.getByTestId('select-1234'));

    expect(toastInfo).toHaveBeenCalledTimes(1);
  });

  it('honours the same link again when it is re-opened without a remount', () => {
    renderContainer(`?history_run_id=${CONVERSATION_ID}`);

    fireEvent.click(screen.getByTestId('select-5678'));
    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', '5678');

    fireEvent.click(screen.getByTestId('reshare'));

    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', '1234');
    expect(screen.getByTestId('search').textContent).not.toContain('history_run_id');
  });

  it('resolves a shared run when a refetch returns the rows it already had', () => {
    const { rerender } = renderContainer('?history_run_id=99999', { additionalRowsLoading: true });

    expect(screen.getByTestId('search').textContent).toContain('history_run_id');

    queryResult.data = { rows: CONVERSATION_ROWS, total: CONVERSATION_ROWS.length };
    rerender(containerTree('?history_run_id=99999', { additionalRowsLoading: false }));

    expect(screen.getByTestId('search').textContent).not.toContain('history_run_id');
  });

  it('consumes the run id when the query settles without data', () => {
    queryResult.data = undefined;

    renderContainer('?history_run_id=99999');

    expect(toastInfo).toHaveBeenCalledWith('That run is not in this list.');
    expect(screen.getByTestId('search').textContent).not.toContain('history_run_id');
  });

  it('consumes the run id even when the entity has no runs at all', () => {
    queryResult.data = { rows: [], total: 0 };

    renderContainer('?history_run_id=99999');

    expect(toastInfo).toHaveBeenCalledWith('That run is not in this list.');
    expect(screen.getByTestId('search').textContent).not.toContain('history_run_id');
  });

  it('opens no run when the shared run is gone, so the table shows', () => {
    renderContainer('?history_run_id=404', { openInPlace: true });

    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', 'null');
    expect(screen.queryByTestId('run-history-run-view')).not.toBeInTheDocument();
    expect(screen.getByTestId('search').textContent).not.toContain('history_run_id');
  });

  it('reports a gone run once per link', () => {
    renderContainer('?history_run_id=404', { openInPlace: true });

    expect(toastInfo).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('open-gone-link'));

    expect(toastInfo).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('search').textContent).not.toContain('history_run_id');
  });

  it('opens nothing for a run on an unloaded page, so no id stays in the address', () => {
    queryResult.data = { rows: CONVERSATION_ROWS, total: 40 };
    const onRunOpenChange = vi.fn();

    renderContainer('?history_run_id=99999', { openInPlace: true, onRunOpenChange });

    expect(toastInfo).toHaveBeenCalledWith('That run is not in this list.');
    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', 'null');
    expect(screen.getByTestId('search').textContent).not.toContain('history_run_id');
    expect(onRunOpenChange).not.toHaveBeenCalledWith(true);
  });

  it('keeps history_run_id in the address while a shared run is open in place', () => {
    renderContainer(`?history_run_id=${CONVERSATION_ID}&viewMode=owner`, { openInPlace: true });

    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', '1234');
    expect(screen.getByTestId('search').textContent).toContain(`history_run_id=${CONVERSATION_ID}`);
    expect(screen.getByTestId('search').textContent).toContain('viewMode=owner');
  });

  it('closes a shared run opened in place with Back, as it does a run opened by a click', () => {
    renderContainer(`?history_run_id=${CONVERSATION_ID}`, { openInPlace: true });

    fireEvent.click(screen.getByTestId('back'));

    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', 'null');
  });
});

describe('RunHistoryContainer initial selection', () => {
  const NEWER_INDEX_RUN_ROW = { ...INDEX_RUN_ROW, id: 'index-run:docs:1', created_at: '2026-08-20T10:00:00' };

  it('keeps no run open while the index runs load, and opens none when they arrive', () => {
    const { rerender } = renderContainer('', { additionalRows: [], additionalRowsLoading: true });

    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', 'null');

    rerender(containerTree('', { additionalRows: [NEWER_INDEX_RUN_ROW], additionalRowsLoading: false }));

    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', 'null');
  });

  it('orders the rows newest first even when there are no index runs', () => {
    queryResult.data = { rows: [...CONVERSATION_ROWS].reverse(), total: CONVERSATION_ROWS.length };

    renderContainer('');

    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', 'null');
    // the list still shows the newest run first, though nothing opens
    expect(receivedRowSets[receivedRowSets.length - 1][0].id).toBe(1234);
  });

  it('hands the list the same rows when nothing about them changed', () => {
    const { rerender } = renderContainer('');

    const rowsBeforeRerender = receivedRowSets[receivedRowSets.length - 1];
    rerender(containerTree(''));

    expect(receivedRowSets[receivedRowSets.length - 1]).toBe(rowsBeforeRerender);
  });

  it('leaves a run the reader picked alone when later rows arrive', () => {
    const { rerender } = renderContainer('', { additionalRows: [], additionalRowsLoading: true });

    rerender(containerTree('', { additionalRows: [], additionalRowsLoading: false }));
    fireEvent.click(screen.getByTestId('select-5678'));

    rerender(containerTree('', { additionalRows: [NEWER_INDEX_RUN_ROW], additionalRowsLoading: false }));

    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', '5678');
  });
});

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
  it('merges the query params into the run list request', () => {
    renderContainer('', { queryParams: { schedule_id: 42 } });

    expect(fetchRunList).toHaveBeenCalledWith(
      expect.objectContaining({ entityId: 1, page: 0, schedule_id: 42 }),
    );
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

describe('RunHistoryContainer stacked layout', () => {
  it('puts the run detail below the list with the full width and its own height', () => {
    renderContainer('', { layout: 'stacked' });

    const wrapper = screen.getByTestId('run-history-layout');
    const panel = screen.getByTestId('run-history-detail-panel');

    expect(wrapper).toHaveStyle({ flexDirection: 'column' });
    expect(panel).toHaveStyle({ width: '100%', height: '32rem' });
    // no run is open until the reader picks one, so the panel is there but empty
    expect(panel).toBeEmptyDOMElement();
    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', 'null');
    expect(screen.getByTestId('selection').compareDocumentPosition(panel)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('keeps the list and the detail side by side by default', () => {
    renderContainer('');

    expect(screen.getByTestId('run-history-layout')).toHaveStyle({ flexDirection: 'row' });
    expect(screen.queryByTestId('run-history-detail-panel')).not.toBeInTheDocument();
  });

  it('keeps its own height in the stacked layout', () => {
    renderContainer('', { layout: 'stacked' });

    expect(screen.getByTestId('run-history-layout')).toHaveStyle({ height: 'auto' });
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

describe('RunHistoryContainer in-place run view (AC-13 to AC-15, AC-17)', () => {
  it('opens no run until a row is clicked, and shows the table, not the run view', () => {
    renderContainer('', { openInPlace: true });

    expect(screen.queryByTestId('run-history-run-view')).not.toBeInTheDocument();
    expect(screen.getByTestId('selection').dataset.value).toBe('null');
  });

  it('clicking a row opens it in place of the table and writes history_run_id into the URL', () => {
    renderContainer('', { openInPlace: true });

    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    expect(screen.getByTestId('run-history-run-view')).toBeInTheDocument();
    expect(screen.getByTestId('run-history-run-header')).toBeInTheDocument();
    expect(screen.getByTestId('search').textContent).toContain(`history_run_id=${CONVERSATION_ID}`);
  });

  it('names the run\'s version in the header, "—" when that version is gone', () => {
    queryResult.data = {
      rows: [
        { ...CONVERSATION_ROWS[0], version_id: 7, version_name: null },
        { ...CONVERSATION_ROWS[1], version_id: 8, version_name: null },
      ],
      total: 2,
    };
    renderContainer('', { openInPlace: true, versions: [{ id: 7, name: 'base' }] });

    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));
    expect(screen.getByTestId('run-history-run-meta')).toHaveTextContent('Versionbase');

    fireEvent.click(screen.getByTestId('run-history-run-next-button'));
    expect(screen.getByTestId('run-history-run-meta')).toHaveTextContent('Version—');
  });

  it('shows no Version in the header when the entity has no versions', () => {
    renderContainer('', { openInPlace: true, versions: null });

    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    expect(screen.getByTestId('run-history-run-meta')).not.toHaveTextContent('Version');
  });

  it('the open run is a named region with the run date', () => {
    renderContainer('', { openInPlace: true });

    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    const region = screen.getByTestId('run-history-run-view');
    expect(region).toHaveAttribute('role', 'region');
    expect(region.getAttribute('aria-label')).toMatch(/^Run /);
  });

  it('browser Back removes the open run id, and the run closes so the table returns', () => {
    renderContainer('', { openInPlace: true });
    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));
    expect(screen.getByTestId('search').textContent).toContain(`history_run_id=${CONVERSATION_ID}`);

    fireEvent.click(screen.getByTestId('back'));

    expect(screen.queryByTestId('run-history-run-view')).not.toBeInTheDocument();
    expect(screen.getByTestId('selection').dataset.value).toBe('null');
  });

  it('the close button closes the run and removes history_run_id, so the table returns', () => {
    renderContainer('', { openInPlace: true });
    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    fireEvent.click(screen.getByTestId('run-history-run-close-button'));

    expect(screen.queryByTestId('run-history-run-view')).not.toBeInTheDocument();
    expect(screen.getByTestId('selection').dataset.value).toBe('null');
    expect(screen.getByTestId('search').textContent).not.toContain('history_run_id');
  });

  it('closing the run returns focus to the row of that run', () => {
    renderContainer('', { openInPlace: true });
    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    fireEvent.click(screen.getByTestId('run-history-run-close-button'));

    expect(screen.getByTestId(`select-${CONVERSATION_ID}`)).toHaveFocus();
  });

  it('closing the run returns focus to the row of the run last viewed with next and previous', () => {
    renderContainer('', { openInPlace: true });
    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));
    fireEvent.click(screen.getByTestId('run-history-run-next-button'));

    fireEvent.click(screen.getByTestId('run-history-run-close-button'));

    expect(screen.getByTestId('select-5678')).toHaveFocus();
  });

  it('does not move focus on first render, before any run was opened', () => {
    renderContainer('', { openInPlace: true });

    expect(screen.getByTestId(`select-${CONVERSATION_ID}`)).not.toHaveFocus();
  });

  it('Escape closes an open run', () => {
    renderContainer('', { openInPlace: true });
    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(screen.queryByTestId('run-history-run-view')).not.toBeInTheDocument();
  });

  it('Escape does not close the run while a menu or dialog is open', () => {
    renderContainer('', { openInPlace: true });
    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    document.body.appendChild(menu);

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(screen.getByTestId('run-history-run-view')).toBeInTheDocument();
    menu.remove();
  });

  it('the next and previous buttons move between loaded runs and show the position', () => {
    renderContainer('', { openInPlace: true });
    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    expect(screen.getByText('1 of 2')).toBeInTheDocument();
    expect(screen.getByTestId('run-history-run-prev-button')).toBeDisabled();

    fireEvent.click(screen.getByTestId('run-history-run-next-button'));

    expect(screen.getByText('2 of 2')).toBeInTheDocument();
    expect(screen.getByTestId('run-history-run-next-button')).toBeDisabled();
    expect(screen.getByTestId('search').textContent).toContain('history_run_id=5678');
  });

  it('the list stays mounted while a run is open, so its rows and state survive closing', () => {
    renderContainer('', { openInPlace: true });
    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    // The list is hidden behind the run view, not unmounted: the row buttons are still in the tree
    expect(screen.getByTestId(`select-${CONVERSATION_ID}`)).toBeInTheDocument();
  });

  it('without openInPlace a row click keeps the old side-by-side detail (skill, toolkit and index pages)', () => {
    renderContainer('', { openInPlace: false });

    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    expect(screen.queryByTestId('run-history-run-view')).not.toBeInTheDocument();
    expect(screen.getByTestId('detail')).toBeInTheDocument();
  });
});

describe('RunHistoryContainer open run for the parent', () => {
  it('reports the open row, and null when no run is open', () => {
    const onSelectedRunChange = vi.fn();
    renderContainer('', { openInPlace: true, onSelectedRunChange });

    expect(onSelectedRunChange).toHaveBeenLastCalledWith(null);

    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));
    expect(onSelectedRunChange).toHaveBeenLastCalledWith(expect.objectContaining({ id: CONVERSATION_ID }));

    fireEvent.click(screen.getByTestId('run-history-run-next-button'));
    expect(onSelectedRunChange).toHaveBeenLastCalledWith(expect.objectContaining({ id: 5678 }));

    fireEvent.click(screen.getByTestId('run-history-run-close-button'));
    expect(onSelectedRunChange).toHaveBeenLastCalledWith(null);
  });

  it('reports no row for a link to a run the list has not loaded, so it gets no decision', () => {
    queryResult.data = { rows: CONVERSATION_ROWS, total: 40 };
    const onSelectedRunChange = vi.fn();

    renderContainer('?history_run_id=99999', { openInPlace: true, onSelectedRunChange });

    expect(screen.getByTestId('selection')).toHaveAttribute('data-value', 'null');
    expect(onSelectedRunChange).toHaveBeenLastCalledWith(null);
  });

  it('reports nothing when the run does not open in place', () => {
    const onSelectedRunChange = vi.fn();
    renderContainer('', { openInPlace: false, onSelectedRunChange });

    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    expect(onSelectedRunChange).not.toHaveBeenCalled();
  });

  it('reports the row again only when the row changes, not on each render', () => {
    const onSelectedRunChange = vi.fn();
    const view = renderContainer('', { openInPlace: true, onSelectedRunChange });
    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));
    const calls = onSelectedRunChange.mock.calls.length;

    view.rerender(containerTree('', { openInPlace: true, onSelectedRunChange }));

    expect(onSelectedRunChange).toHaveBeenCalledTimes(calls);
  });

  it('does not report again when a list reload rebuilds the open row with the same fields', () => {
    const onSelectedRunChange = vi.fn();
    const onRunOpenChange = vi.fn();
    const props = { openInPlace: true, onSelectedRunChange, onRunOpenChange };
    const view = renderContainer('', props);
    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));
    const rowCalls = onSelectedRunChange.mock.calls.length;
    const openCalls = onRunOpenChange.mock.calls.length;

    queryResult.data = { rows: CONVERSATION_ROWS.map(row => ({ ...row })), total: CONVERSATION_ROWS.length };
    view.rerender(containerTree('', props));

    expect(onSelectedRunChange).toHaveBeenCalledTimes(rowCalls);
    expect(onRunOpenChange).toHaveBeenCalledTimes(openCalls);
  });

  it('reports the open row again when its status or its caller changes in a list reload', () => {
    const onSelectedRunChange = vi.fn();
    const props = { openInPlace: true, onSelectedRunChange };
    const view = renderContainer('', props);
    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));
    const withFields = fields => ({
      rows: CONVERSATION_ROWS.map(row => (row.id === CONVERSATION_ID ? { ...row, ...fields } : { ...row })),
      total: CONVERSATION_ROWS.length,
    });

    queryResult.data = withFields({ run_status: 'running', author_id: 5 });
    view.rerender(containerTree('', props));
    expect(onSelectedRunChange).toHaveBeenLastCalledWith(expect.objectContaining({ run_status: 'running' }));

    queryResult.data = withFields({ run_status: 'failed', author_id: 5 });
    view.rerender(containerTree('', props));
    expect(onSelectedRunChange).toHaveBeenLastCalledWith(expect.objectContaining({ run_status: 'failed' }));

    queryResult.data = withFields({ run_status: 'failed', author_id: 6, schedule_run: { decider_id: 7 } });
    view.rerender(containerTree('', props));
    expect(onSelectedRunChange).toHaveBeenLastCalledWith(expect.objectContaining({ author_id: 6 }));
  });

  it('gives the chat of the run the note and the decision handler', () => {
    const onHitlResume = vi.fn();
    renderContainer('', {
      openInPlace: true,
      DetailComponent: undefined,
      hitlNote: 'Only the owner can decide',
      onHitlResume,
    });

    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    expect(receivedChatProps.at(-1)).toMatchObject({
      hitlNote: 'Only the owner can decide',
      onHitlResume,
      selectedHistoryItem: CONVERSATION_ID,
    });
  });

  it('gives the chat no note when the parent has none', () => {
    renderContainer('', { openInPlace: true, DetailComponent: undefined });

    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    expect(receivedChatProps.at(-1).hitlNote).toBeUndefined();
  });
});

describe('RunHistoryContainer run header menu', () => {
  it('shows the ⋯ menu in the run header, with the same items as the row menu, without a row hover', () => {
    renderContainer('', { openInPlace: true });
    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    const header = screen.getByTestId('run-history-run-header');
    const trigger = header.querySelector('[data-testid="run-view-menu-menu-button"]');
    expect(trigger).not.toBeNull();
    expect(trigger).toBeVisible();

    fireEvent.click(trigger);

    expect(screen.getByRole('menuitem', { name: /Share link/ })).toBeInTheDocument();
  });

  it('lists Analytics once in the run header: the button, not the menu', () => {
    renderContainer('', { openInPlace: true });
    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    fireEvent.click(screen.getByTestId('run-view-menu-menu-button'));

    expect(screen.queryByRole('menuitem', { name: /Analytics/ })).toBeNull();
  });
});

describe('RunHistoryContainer run header Analytics (same as the table)', () => {
  it('the header Analytics button calls the table Analytics handler with the run id', () => {
    const handleOpenAnalytics = vi.fn();
    // Analytics only covers runs from the cutoff on, so this run is dated after it
    queryResult.data = {
      rows: [{ id: CONVERSATION_ID, created_at: '2026-10-01T10:00:00', duration: 5, entry: {} }],
      total: 1,
    };
    renderContainer('', { openInPlace: true, handleOpenAnalytics });
    fireEvent.click(screen.getByTestId(`select-${CONVERSATION_ID}`));

    fireEvent.click(screen.getByTestId('run-history-run-analytics-button'));

    expect(handleOpenAnalytics).toHaveBeenCalledWith(CONVERSATION_ID);
  });
});
