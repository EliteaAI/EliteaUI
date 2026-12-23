// @vitest-environment jsdom
import { createPortal } from 'react-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import AnalyticsBreakdownTable from '../components/AnalyticsBreakdownTable';
import { AnalyticsTestWrapper as Wrapper } from './_testHelpers';

vi.mock('@/[fsd]/shared/ui/tooltip', () => ({ InfoTooltip: () => null }));

const COLUMNS = [
  { key: 'name', label: 'Name', render: row => row.name.toUpperCase() },
  { key: 'runs', label: 'Runs', render: row => `${row.runs} runs` },
];

const ROWS = [
  { key: 'a', name: 'alpha', runs: 9 },
  { key: 'b', name: 'bravo', runs: 100 },
  { key: 'c', name: 'charlie', runs: 10 },
];

const TEST_ID = 'breakdown';

const renderTable = props =>
  render(
    <AnalyticsBreakdownTable
      title="Breakdown"
      columns={COLUMNS}
      rows={ROWS}
      testId={TEST_ID}
      {...props}
    />,
    { wrapper: Wrapper },
  );

const rowTexts = () => screen.getAllByTestId(`${TEST_ID}-row`).map(row => row.textContent);

describe('AnalyticsBreakdownTable', () => {
  afterEach(() => cleanup());

  it('renders rows in the given order with plain headers when it cannot sort', () => {
    renderTable();

    expect(rowTexts()).toEqual(['ALPHA9 runs', 'BRAVO100 runs', 'CHARLIE10 runs']);
    expect(screen.queryByTestId(`${TEST_ID}-sort-runs`)).toBeNull();
  });

  it('leaves the order to its owner and reports the clicked column', () => {
    const onSort = vi.fn();
    renderTable({ sortBy: 'runs', sortOrder: 'desc', onSort });

    fireEvent.click(screen.getByTestId(`${TEST_ID}-sort-name`));

    expect(rowTexts()).toEqual(['ALPHA9 runs', 'BRAVO100 runs', 'CHARLIE10 runs']);
    expect(onSort).toHaveBeenCalledWith('name');
  });

  it('reports a column sort key instead of its row key', () => {
    const onSort = vi.fn();
    renderTable({
      columns: [COLUMNS[0], { ...COLUMNS[1], sortKey: 'run_count' }],
      sortBy: 'run_count',
      sortOrder: 'desc',
      onSort,
    });

    fireEvent.click(screen.getByTestId(`${TEST_ID}-sort-runs`));

    expect(onSort).toHaveBeenCalledWith('run_count');
    expect(screen.getByTestId(`${TEST_ID}-sort-runs`)).toHaveClass('Mui-active');
  });

  it('shows a spinner instead of rows while loading', () => {
    renderTable({ loading: true });

    expect(screen.getByTestId(`${TEST_ID}-loading`)).toBeInTheDocument();
    expect(screen.queryByTestId(`${TEST_ID}-row`)).toBeNull();
  });

  it('renders the footer under the table', () => {
    renderTable({ footer: <span data-testid="breakdown-footer" /> });

    expect(screen.getByTestId('breakdown-footer')).toBeInTheDocument();
  });

  describe('rows that open below', () => {
    const openRows = () => screen.getAllByTestId(`${TEST_ID}-row`);

    it('draws rows that cannot open as before: no button role, no keyboard stop', () => {
      renderTable();

      openRows().forEach(row => {
        expect(row).not.toHaveAttribute('role');
        expect(row).not.toHaveAttribute('tabindex');
      });
    });

    it('opens a row by a click and reports that row', () => {
      const onRowClick = vi.fn();
      renderTable({ onRowClick });

      fireEvent.click(openRows()[1]);

      expect(onRowClick).toHaveBeenCalledTimes(1);
      expect(onRowClick.mock.calls[0][0]).toBe(ROWS[1]);
    });

    it('makes a row a button for the keyboard: Enter and Space open it, other keys do not', () => {
      const onRowClick = vi.fn();
      renderTable({ onRowClick });
      const [first] = openRows();

      expect(first).toHaveAttribute('role', 'button');
      expect(first).toHaveAttribute('tabindex', '0');
      fireEvent.keyDown(first, { key: 'Enter' });
      fireEvent.keyDown(first, { key: ' ' });
      fireEvent.keyDown(first, { key: 'a' });

      expect(onRowClick).toHaveBeenCalledTimes(2);
    });

    it('opens only the rows canOpenRow allows', () => {
      const onRowClick = vi.fn();
      renderTable({ onRowClick, canOpenRow: row => row.key !== 'b' });
      const rows = openRows();

      expect(rows[0]).toHaveAttribute('role', 'button');
      expect(rows[1]).not.toHaveAttribute('role');
      fireEvent.click(rows[1]);
      expect(onRowClick).not.toHaveBeenCalled();
    });

    it('draws what opens under its row, only while the row is open, and says so to assistive tools', () => {
      renderTable({
        onRowClick: vi.fn(),
        isRowOpen: row => row.key === 'b',
        renderExpanded: row => <div data-testid="band">{`more of ${row.name}`}</div>,
      });

      expect(screen.getAllByTestId('band')).toHaveLength(1);
      expect(screen.getByTestId('band')).toHaveTextContent('more of bravo');
      const rows = openRows();
      expect(rows[0]).toHaveAttribute('aria-expanded', 'false');
      expect(rows[1]).toHaveAttribute('aria-expanded', 'true');
      // the band sits right below its row
      expect(rows[1].nextElementSibling).toBe(screen.getByTestId('band'));
    });

    it('leaves a click on a link or button inside the row to that control', () => {
      const onRowClick = vi.fn();
      const columns = [
        { key: 'name', label: 'Name', render: row => <a href="#x">{row.name}</a> },
        { key: 'runs', label: 'Runs', render: row => <button type="button">{row.runs}</button> },
      ];
      renderTable({ columns, onRowClick });

      fireEvent.click(screen.getAllByRole('link')[0]);
      fireEvent.click(screen.getAllByRole('button', { name: '9' })[0]);

      expect(onRowClick).not.toHaveBeenCalled();
    });
  });

  describe('a click inside a portal that a cell opened', () => {
    it('does not open the row: the menu backdrop or a dialog body is not part of the row', () => {
      const onRowClick = vi.fn();
      const columns = [
        {
          key: 'name',
          label: 'Name',
          render: row => (
            <>
              {row.name}
              {createPortal(<div data-testid={`portal-${row.key}`}>popup</div>, document.body)}
            </>
          ),
        },
      ];
      renderTable({ columns, onRowClick });

      fireEvent.click(screen.getByTestId('portal-a'));
      expect(onRowClick).not.toHaveBeenCalled();

      // a click on the row's own text still opens it
      fireEvent.click(screen.getAllByTestId(`${TEST_ID}-row`)[0]);
      expect(onRowClick).toHaveBeenCalledTimes(1);
    });
  });

  it('keeps every column and value when drawn dense', () => {
    renderTable({ dense: true });

    expect(rowTexts()).toEqual(['ALPHA9 runs', 'BRAVO100 runs', 'CHARLIE10 runs']);
  });
});
