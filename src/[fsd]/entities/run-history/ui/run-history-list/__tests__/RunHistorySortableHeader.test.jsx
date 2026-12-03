// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

import RunHistorySortableHeader from '../RunHistorySortableHeader';

// The shared EllipsisTypography measures its text with ResizeObserver, which jsdom does not provide
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

afterEach(cleanup);

const theme = createTheme({
  palette: { background: { surface: { interactive: { default: '#eee' } } }, border: { lines: '#ccc' } },
});

describe('RunHistorySortableHeader', () => {
  it('pads the header like the rows, so header and value columns start at the same x', () => {
    render(
      <ThemeProvider theme={theme}>
        <RunHistorySortableHeader
          headerItems={[{ label: 'Date', type: 'date' }]}
          sortConfig={{ type: 'date', direction: 'asc' }}
          onSort={vi.fn()}
          gridTemplateColumns="1fr"
        />
      </ThemeProvider>,
    );

    // 1 px border + 15 px padding = the 16 px row padding
    expect(screen.getByTestId('run-history-header')).toHaveStyle({
      paddingLeft: '0.9375rem',
      paddingRight: '0.9375rem',
      borderWidth: '0.0625rem',
    });
  });

  const renderSortedHeader = () =>
    render(
      <ThemeProvider theme={theme}>
        <RunHistorySortableHeader
          headerItems={[
            { label: 'Date', type: 'date' },
            { label: 'Duration', type: 'duration' },
            { label: 'Schedule', type: 'schedule', sortable: false },
          ]}
          sortConfig={{ type: 'duration', direction: 'desc' }}
          onSort={vi.fn()}
          gridTemplateColumns="1fr 1fr 1fr"
        />
      </ThemeProvider>,
    );

  it('says "Sorted among loaded runs" in one tooltip on the sorted header only', async () => {
    renderSortedHeader();

    fireEvent.mouseOver(screen.getByText('Duration'));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Sorted among loaded runs');
    expect(screen.getAllByRole('tooltip')).toHaveLength(1);

    fireEvent.mouseLeave(screen.getByText('Duration'));
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());

    fireEvent.mouseOver(screen.getByText('Date'));
    await new Promise(resolve => setTimeout(resolve, 150));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('keeps the column name as the cell name, and gives the sort note as its description', async () => {
    renderSortedHeader();

    fireEvent.mouseOver(screen.getByText('Duration'));
    await screen.findByRole('tooltip');

    const cell = screen.getByRole('button', { name: 'Sort by Duration, sorted descending' });
    expect(cell).toHaveAccessibleDescription('Sorted among loaded runs');
  });
});

describe('RunHistorySortableHeader keyboard access', () => {
  const HEADER_ITEMS = [
    { label: 'Date', type: 'date' },
    { label: 'Status', type: 'status' },
    { label: 'Event', type: 'event', sortable: false },
  ];

  const renderHeader = (props = {}) => {
    const onSort = vi.fn();

    render(
      <ThemeProvider theme={theme}>
        <RunHistorySortableHeader
          headerItems={HEADER_ITEMS}
          sortConfig={{ type: 'date', direction: 'desc' }}
          onSort={onSort}
          gridTemplateColumns="1fr 1fr 1fr"
          {...props}
        />
      </ThemeProvider>,
    );

    return onSort;
  };

  it('makes each sortable column a focusable button and leaves a plain column out of the Tab order', () => {
    renderHeader();

    const dateHeader = screen.getByRole('button', { name: /^Sort by Date/ });

    expect(dateHeader).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('button', { name: /^Sort by Status/ })).toHaveAttribute('tabindex', '0');
    expect(screen.queryByRole('button', { name: /Event/ })).not.toBeInTheDocument();
  });

  it('announces the direction of the active column only', () => {
    renderHeader();

    expect(screen.getByRole('button', { name: 'Sort by Date, sorted descending' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sort by Status' })).toBeInTheDocument();
  });

  it('announces an ascending sort', () => {
    renderHeader({ sortConfig: { type: 'status', direction: 'asc' } });

    expect(screen.getByRole('button', { name: 'Sort by Status, sorted ascending' })).toBeInTheDocument();
  });

  it('sorts on Enter and on Space', () => {
    const onSort = renderHeader();
    const statusHeader = screen.getByRole('button', { name: /^Sort by Status/ });

    fireEvent.keyDown(statusHeader, { key: 'Enter' });
    fireEvent.keyDown(statusHeader, { key: ' ' });

    expect(onSort).toHaveBeenCalledTimes(2);
    expect(onSort).toHaveBeenCalledWith('status');
  });

  it('ignores other keys', () => {
    const onSort = renderHeader();

    fireEvent.keyDown(screen.getByRole('button', { name: /^Sort by Status/ }), { key: 'Tab' });

    expect(onSort).not.toHaveBeenCalled();
  });

  it('still sorts on a mouse click', () => {
    const onSort = renderHeader();

    fireEvent.click(screen.getByRole('button', { name: /^Sort by Date/ }));

    expect(onSort).toHaveBeenCalledWith('date');
  });
});
