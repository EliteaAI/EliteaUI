// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import RunHistoryList from '../RunHistoryList';

vi.mock('@/[fsd]/entities/run-history/ui', async () => ({
  RunHistoryListItem: (await vi.importActual('../RunHistoryListItem')).default,
  RunHistoryTooltipCell: ({ text }) => <span>{text}</span>,
  RunHistorySortableHeader: ({ headerItems, onSort }) => (
    <div>
      <div data-testid="header">{headerItems.map(item => item.label).join('|')}</div>
      {headerItems.map(item => (
        <button
          key={item.type}
          onClick={() => onSort(item.type)}
        >
          {`sort ${item.label}`}
        </button>
      ))}
    </div>
  ),
}));

vi.mock('../RunHistoryRowActions', () => ({ default: () => null }));

vi.mock('@/pages/Common', () => ({ ContentContainer: ({ children }) => <div>{children}</div> }));
vi.mock('@/ComponentsLib/ListInfiniteMoreLoader', () => ({
  default: () => <div data-testid="load-more" />,
}));

afterEach(cleanup);

const theme = createTheme({
  palette: {
    background: {
      surface: { interactive: { default: '#eee' } },
      selectedItem: { default: '#dde', hover: '#ccd' },
    },
    border: { lines: '#ccc' },
  },
});

const renderList = props =>
  render(
    <ThemeProvider theme={theme}>
      <RunHistoryList
        hasEvent
        versions={null}
        {...props}
      />
    </ThemeProvider>,
  );

const rowTexts = () =>
  screen.getAllByTestId('run-history-list-item').map(row => within(row).getAllByText(/./)[1].textContent);

const RUNS = [
  { id: 1, created_at: 1786693433, duration: 1, event_label: 'Schedule', event_sort: 'b' },
  { id: 2, created_at: 1786693434, duration: 2, event_label: 'Chat', event_sort: 'a' },
];

it('keeps the load-more trigger when a filtered page has no visible rows', () => {
  renderList({ conversations: [], listCurrentSize: 20, totalAvailableCount: 40, onLoadMore: vi.fn() });

  expect(screen.getByTestId('load-more')).toBeInTheDocument();
});

it('loads filtered pages only when requested, including when no rows match yet', () => {
  const onLoadMore = vi.fn();
  renderList({
    conversations: [],
    listCurrentSize: 20,
    totalAvailableCount: 1000,
    manualLoadMore: true,
    onLoadMore,
  });

  expect(screen.queryByTestId('load-more')).not.toBeInTheDocument();
  expect(onLoadMore).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
  expect(onLoadMore).toHaveBeenCalledTimes(1);
});

it('disables manual paging while a page is loading', () => {
  renderList({
    listCurrentSize: 20,
    totalAvailableCount: 40,
    manualLoadMore: true,
    isLoadingMore: true,
    onLoadMore: vi.fn(),
  });

  expect(screen.getByRole('button', { name: 'Load more' })).toBeDisabled();
});

describe('RunHistoryList event column title', () => {
  it('shows the given event column title', () => {
    render(
      <RunHistoryList
        hasEvent
        eventColumnLabel="Trigger Type"
      />,
    );

    expect(screen.getByTestId('header')).toHaveTextContent('Date|Trigger Type|Version|Duration');
  });

  it('keeps the Event title when no title is given', () => {
    render(<RunHistoryList hasEvent />);

    expect(screen.getByTestId('header')).toHaveTextContent('Date|Event|Version|Duration');
  });
});

describe('RunHistoryList event column rows', () => {
  it('sorts rows by the event label when the title is clicked', () => {
    renderList({ conversations: RUNS, eventColumnLabel: 'Trigger Type' });

    fireEvent.click(screen.getByText('sort Trigger Type'));

    expect(rowTexts()).toEqual(['Chat', 'Schedule']);

    fireEvent.click(screen.getByText('sort Trigger Type'));

    expect(rowTexts()).toEqual(['Schedule', 'Chat']);
  });

  it('shows "—" and keeps a row without an event selectable', () => {
    const onSelect = vi.fn();

    renderList({
      conversations: [{ id: 3, created_at: 1786693435, duration: 3 }],
      handleHistoryItemSelect: onSelect,
    });

    const row = screen.getByTestId('run-history-list-item');

    expect(rowTexts()).toEqual(['—']);

    fireEvent.click(row);

    expect(onSelect).toHaveBeenCalledWith(3);
  });
});

describe('RunHistoryList extra columns', () => {
  const COLUMNS = [
    {
      id: 'schedule',
      label: 'Schedule',
      width: '9rem',
      render: row => row.schedule_run?.schedule_name ?? '-',
    },
    { id: 'status', label: 'Status', width: '7rem', render: row => (row.schedule_run ? 'Success' : '-') },
  ];

  it('shows Schedule and Status columns with - for a chat row', () => {
    renderList({
      extraColumns: COLUMNS,
      conversations: [
        {
          id: 1,
          created_at: 1786693433,
          duration: 1,
          event_label: 'Scheduled',
          schedule_run: { schedule_name: 'Daily' },
        },
        { id: 2, created_at: 1786693434, duration: 2, event_label: 'Chat', schedule_run: null },
      ],
    });

    expect(screen.getByTestId('header')).toHaveTextContent('Date|Event|Schedule|Status|Duration');
    const [chat, run] = screen.getAllByTestId('run-history-list-item');
    expect(within(run).getByText('Daily')).toBeInTheDocument();
    expect(within(run).getByText('Success')).toBeInTheDocument();
    expect(within(chat).getAllByText('-')).toHaveLength(2);
  });

  it('no extra column without extraColumns', () => {
    renderList({ conversations: RUNS });

    expect(screen.getByTestId('header')).toHaveTextContent('Date|Event|Duration');
  });
});

describe('RunHistoryList sorts the extra columns', () => {
  const SORTABLE_COLUMNS = [
    {
      id: 'schedule',
      label: 'Schedule',
      width: '9rem',
      render: row => row.schedule_run?.schedule_name ?? '-',
    },
    {
      id: 'status',
      label: 'Status',
      width: '7rem',
      render: row => row.schedule_run?.status ?? row.run_status ?? '-',
    },
    {
      id: 'complexity',
      label: 'Complexity',
      width: '7.5rem',
      render: () => '-',
      // low < medium < high < extreme; a run with no score sorts last
      sortValue: row =>
        ['low', 'medium', 'high', 'extreme'].indexOf(row.label) === -1
          ? 4
          : ['low', 'medium', 'high', 'extreme'].indexOf(row.label),
    },
  ];

  const ROWS = [
    {
      id: 1,
      created_at: 1786693433,
      duration: 1,
      event_label: 'Chat',
      run_status: 'failed',
      label: 'high',
      schedule_run: null,
    },
    {
      id: 2,
      created_at: 1786693434,
      duration: 2,
      event_label: 'Chat',
      run_status: 'success',
      label: 'low',
      schedule_run: { schedule_name: 'Nightly', status: 'skipped' },
    },
    {
      id: 3,
      created_at: 1786693435,
      duration: 3,
      event_label: 'Chat',
      run_status: 'running',
      label: null,
      schedule_run: { schedule_name: 'Daily', status: 'running' },
    },
  ];

  it('sorts by the Schedule name when its header is clicked', () => {
    renderList({ extraColumns: SORTABLE_COLUMNS, conversations: ROWS });

    fireEvent.click(screen.getByText('sort Schedule'));

    // Ascending by name: no schedule first (empty name), then Daily, then Nightly
    const rows = screen.getAllByTestId('run-history-list-item');
    expect(rows[1]).toHaveTextContent('Daily');
    expect(rows[2]).toHaveTextContent('Nightly');
  });

  it('sorts by the status it shows when its header is clicked', () => {
    renderList({ extraColumns: SORTABLE_COLUMNS, conversations: ROWS });

    fireEvent.click(screen.getByText('sort Status'));

    // Ascending by the status shown: failed, running, skipped (the schedule status) then success
    const rows = screen.getAllByTestId('run-history-list-item');
    expect(rows[0]).toHaveTextContent('failed');
    expect(rows[1]).toHaveTextContent('running');
  });

  it('sorts by the complexity label order, with an unscored run last', () => {
    renderList({ extraColumns: SORTABLE_COLUMNS, conversations: ROWS });

    fireEvent.click(screen.getByText('sort Complexity'));
    expect(screen.getAllByTestId('run-history-list-item')[0]).toHaveTextContent('Chat');
  });
});
