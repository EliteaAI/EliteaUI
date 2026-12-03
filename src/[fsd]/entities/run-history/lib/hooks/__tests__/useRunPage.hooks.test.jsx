// @vitest-environment jsdom
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import { formatRunTimestamp } from '../../helpers';
import { useRunPage } from '../useRunPage.hooks';

const LIST_ROUTE = '/agents/:tab/:agentId/history';
const RUN_ROUTE = '/agents/:tab/:agentId/history/:runId';

const { toastInfo, detailsResult, listResult, detailsQuery, listQuery } = vi.hoisted(() => ({
  toastInfo: vi.fn(),
  detailsResult: { data: undefined, isError: false },
  listResult: { data: undefined, isError: false },
  detailsQuery: vi.fn(),
  listQuery: vi.fn(),
}));

vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 2,
  useToast: () => ({ toastInfo }),
}));

vi.mock('@/[fsd]/entities/run-history/api', () => ({
  RunHistoryApi: {
    useGetRunHistoryDetailsQuery: (...args) => {
      detailsQuery(...args);
      return detailsResult;
    },
    useGetRunHistoryListQuery: (...args) => {
      listQuery(...args);
      return listResult;
    },
  },
}));

const RUNS = [
  { id: 1234, created_at: '2026-08-01T10:00:00', duration: 5 },
  { id: 5678, created_at: '2026-07-01T10:00:00', duration: 5 },
];
// The run date reads in the viewer's time zone, so the expectation is built the same way
const FIRST_RUN_DATE = formatRunTimestamp(RUNS[0].created_at);

const INDEX_RUN = {
  id: 'index-run:docs:1787028832',
  created_at: '2026-06-01T10:00:00',
  entry: { state: 'success' },
};

const ENTITY = { source: 'agent', entityId: 3 };

const Probe = props => {
  const { pathname, search } = useLocation();
  const page = useRunPage({ entity: ENTITY, ...props });

  return (
    <>
      <span data-testid="location">{`${pathname}${search}`}</span>
      <span data-testid="label">{page.currentLabel ?? 'none'}</span>
      <span data-testid="row">{page.row ? String(page.row.id) : 'none'}</span>
      <span data-testid="status">{page.row?.run_status ?? 'none'}</span>
      <span data-testid="position">{`${page.runViewProps.openRunIndex}/${page.runViewProps.totalRuns}`}</span>
      <button
        data-testid="next"
        onClick={page.runViewProps.onNext}
      />
      <button
        data-testid="close"
        onClick={page.runViewProps.onCloseRun}
      />
    </>
  );
};

const treeAt = (entry, hookProps = {}) => (
  <MemoryRouter initialEntries={[entry]}>
    <Routes>
      <Route
        path={RUN_ROUTE}
        element={<Probe {...hookProps} />}
      />
      <Route
        path={LIST_ROUTE}
        element={<span data-testid="location-list">list</span>}
      />
    </Routes>
  </MemoryRouter>
);

const renderAt = (entry, hookProps = {}) => render(treeAt(entry, hookProps));

const fromList = (runs = RUNS, id = 1234) => ({
  pathname: `/agents/all/1/history/${id}`,
  state: { runs, fromList: true },
});

beforeEach(() => {
  vi.clearAllMocks();
  detailsResult.data = undefined;
  detailsResult.isError = false;
  listResult.data = undefined;
  listResult.isError = false;
});

const skipOf = query => query.mock.calls.at(-1)[1].skip;

afterEach(() => cleanup());

describe('useRunPage opened from the list', () => {
  it('has the row at once and names the crumb after its date', () => {
    renderAt(fromList());

    expect(screen.getByTestId('row')).toHaveTextContent('1234');
    expect(screen.getByTestId('label')).toHaveTextContent(FIRST_RUN_DATE);
  });

  it('knows the position of the run in the list order', () => {
    renderAt(fromList());

    expect(screen.getByTestId('position')).toHaveTextContent('0/2');
  });

  it('opens the next run by replacing the page, so Back still leaves for the list', () => {
    renderAt(fromList());

    fireEvent.click(screen.getByTestId('next'));

    expect(screen.getByTestId('location')).toHaveTextContent('/agents/all/1/history/5678');
    expect(screen.getByTestId('position')).toHaveTextContent('1/2');
  });

  it('goes to the list from the close button', () => {
    renderAt({ ...fromList(), state: { runs: RUNS, fromList: false } });

    fireEvent.click(screen.getByTestId('close'));

    expect(screen.getByTestId('location-list')).toBeInTheDocument();
  });

  it('closes on Escape, but not while a menu is open', () => {
    renderAt({ ...fromList(), state: { runs: RUNS, fromList: false } });
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    document.body.appendChild(menu);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('location-list')).not.toBeInTheDocument();

    menu.remove();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('location-list')).toBeInTheDocument();
  });
});

describe('useRunPage opened from the list, after a decision on a waiting run', () => {
  const WAITING = { id: 1234, created_at: '2026-08-01T10:00:00', run_status: 'waiting_for_approval' };
  const waitingState = () => fromList([WAITING, RUNS[1]]);

  it('subscribes to the list although the state holds the row, so the invalidation of a decision reaches it', () => {
    renderAt(waitingState());

    expect(listQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: 'agent', entityId: 3, page: 0 }),
      expect.objectContaining({ skip: false }),
    );
  });

  it('shows the snapshot of the state until the list answers', () => {
    renderAt(waitingState());

    expect(screen.getByTestId('status')).toHaveTextContent('waiting_for_approval');
  });

  it('shows the refetched row once the list has it, not the frozen state row', () => {
    listResult.data = { rows: [{ ...WAITING, run_status: 'success' }], total: 1 };

    renderAt(waitingState());

    expect(screen.getByTestId('status')).toHaveTextContent('success');
  });

  it('follows the list when it changes under an open page', () => {
    const view = renderAt(waitingState());
    expect(screen.getByTestId('status')).toHaveTextContent('waiting_for_approval');

    listResult.data = { rows: [{ ...WAITING, run_status: 'failed' }], total: 1 };
    view.rerender(treeAt(waitingState()));

    expect(screen.getByTestId('status')).toHaveTextContent('failed');
  });

  it('keeps the state row for a run the first page of the list does not hold', () => {
    listResult.data = { rows: [RUNS[1]], total: 80 };

    renderAt(waitingState());

    expect(screen.getByTestId('status')).toHaveTextContent('waiting_for_approval');
    expect(skipOf(detailsQuery)).toBe(true);
  });

  it('keeps the position in the list order while the row refreshes', () => {
    listResult.data = { rows: [{ ...WAITING, run_status: 'success' }], total: 1 };

    renderAt(waitingState());

    expect(screen.getByTestId('position')).toHaveTextContent('0/2');
  });
});

describe('useRunPage opened by a link', () => {
  const LISTED_ROW = {
    id: 1234,
    created_at: '2026-08-01T10:00:00',
    duration: 5,
    run_status: 'waiting_for_approval',
    schedule_run: { status: 'waiting_for_approval', decider_id: 9 },
  };

  it('has no list order, so there is no position to walk', () => {
    listResult.data = { rows: [LISTED_ROW], total: 1 };

    renderAt('/agents/all/1/history/1234');

    expect(screen.getByTestId('position')).toHaveTextContent('-1/0');
  });

  it('takes the row from the list, which carries the status and the schedule run the details lack', () => {
    listResult.data = { rows: [LISTED_ROW], total: 1 };
    const Row = () => {
      const page = useRunPage({ entity: ENTITY });

      return (
        <span data-testid="status">{`${page.row?.run_status}/${page.row?.schedule_run?.decider_id}`}</span>
      );
    };
    render(
      <MemoryRouter initialEntries={['/agents/all/1/history/1234']}>
        <Routes>
          <Route
            path={RUN_ROUTE}
            element={<Row />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('status')).toHaveTextContent('waiting_for_approval/9');
  });

  it('asks the list of the entity the page belongs to, for its first page', () => {
    renderAt('/agents/all/1/history/1234');

    expect(listQuery).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: 'agent', entityId: 3, projectId: 2, page: 0 }),
      expect.objectContaining({ skip: false }),
    );
  });

  it('names the crumb after the date of the listed run', () => {
    listResult.data = { rows: [LISTED_ROW], total: 1 };

    renderAt('/agents/all/1/history/1234');

    expect(screen.getByTestId('label')).toHaveTextContent(FIRST_RUN_DATE);
  });

  it('does not read the details while the list is still loading', () => {
    renderAt('/agents/all/1/history/1234');

    expect(skipOf(detailsQuery)).toBe(true);
  });

  it('does not read the details of a run the list holds', () => {
    listResult.data = { rows: [LISTED_ROW], total: 1 };

    renderAt('/agents/all/1/history/1234');

    expect(skipOf(detailsQuery)).toBe(true);
  });

  it('reads the details of a run an older page holds, with the number the chat asks for', () => {
    listResult.data = { rows: [], total: 80 };
    detailsResult.data = { id: 1234, created_at: '2026-08-01T10:00:00', duration: 5 };

    renderAt('/agents/all/1/history/1234');

    expect(detailsQuery).toHaveBeenLastCalledWith(
      { projectId: 2, conversationId: 1234 },
      expect.objectContaining({ skip: false }),
    );
    expect(screen.getByTestId('label')).toHaveTextContent(FIRST_RUN_DATE);
  });

  it('falls back to the details when the list cannot be read', () => {
    listResult.isError = true;
    detailsResult.data = { id: 1234, created_at: '2026-08-01T10:00:00', duration: 5 };

    renderAt('/agents/all/1/history/1234');

    expect(screen.getByTestId('row')).toHaveTextContent('1234');
  });

  it('keeps the plain crumb while the run has not loaded', () => {
    renderAt('/agents/all/1/history/1234');

    expect(screen.getByTestId('label')).toHaveTextContent('none');
  });

  it('says so and returns to the list, with its filters, once the server has no such run', () => {
    listResult.data = { rows: [], total: 0 };
    detailsResult.isError = true;

    renderAt('/agents/all/1/history/99999?run_outcome=failed');

    expect(toastInfo).toHaveBeenCalledWith('That run is no longer available.');
    expect(screen.getByTestId('location-list')).toBeInTheDocument();
  });

  it('reports a missing run once', () => {
    listResult.data = { rows: [], total: 0 };
    detailsResult.isError = true;

    renderAt('/agents/all/1/history/99999');

    expect(toastInfo).toHaveBeenCalledTimes(1);
  });
});

describe('useRunPage index runs', () => {
  const indexPath = `/agents/all/1/history/${encodeURIComponent(INDEX_RUN.id)}`;

  it('finds an index run among the additional rows', () => {
    renderAt(indexPath, { additionalRows: [INDEX_RUN] });

    expect(screen.getByTestId('row')).toHaveTextContent(INDEX_RUN.id);
  });

  it('waits for the index runs before calling an index run missing', () => {
    renderAt(indexPath, { additionalRows: [], additionalRowsLoading: true });

    expect(toastInfo).not.toHaveBeenCalled();
  });

  it('says so once the index runs have loaded without it', () => {
    renderAt(indexPath, { additionalRows: [], additionalRowsLoading: false });

    expect(toastInfo).toHaveBeenCalledWith('That run is no longer available.');
  });
});
