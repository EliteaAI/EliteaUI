// @vitest-environment jsdom
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import { useCloseRun, useOpenRun, useRunListPath } from '../useRunNavigation.hooks';

const Probe = () => {
  const { pathname, search, state } = useLocation();

  return (
    <>
      <span data-testid="pathname">{pathname}</span>
      <span data-testid="search">{search}</span>
      <span data-testid="state">{JSON.stringify(state)}</span>
    </>
  );
};

const Controls = () => {
  const openRun = useOpenRun();
  const closeRun = useCloseRun();

  return (
    <>
      <button
        data-testid="open"
        onClick={() => openRun(7, { runs: [{ id: 7 }] })}
      />
      <button
        data-testid="close"
        onClick={closeRun}
      />
      <span data-testid="list-path">{useRunListPath()}</span>
      <Probe />
    </>
  );
};

const renderAt = (entry, extraEntries = []) =>
  render(
    <MemoryRouter initialEntries={[...extraEntries, entry]}>
      <Routes>
        <Route
          path="/agents/:tab/:agentId/history"
          element={<Controls />}
        />
        <Route
          path="/agents/:tab/:agentId/history/:runId"
          element={<Controls />}
        />
      </Routes>
    </MemoryRouter>,
  );

afterEach(() => cleanup());

describe('useRunListPath', () => {
  it('is the current path on a list', () => {
    renderAt('/agents/all/3/history/');

    expect(screen.getByTestId('list-path')).toHaveTextContent('/agents/all/3/history');
  });

  it('is the parent path on a run, which sits one segment below its list', () => {
    renderAt('/agents/all/3/history/7');

    expect(screen.getByTestId('list-path')).toHaveTextContent('/agents/all/3/history');
  });
});

describe('useOpenRun', () => {
  it('opens the run page and keeps the list search but not a stale run id', () => {
    renderAt('/agents/all/3/history?run_outcome=failed&history_run_id=9');

    fireEvent.click(screen.getByTestId('open'));

    expect(screen.getByTestId('pathname')).toHaveTextContent('/agents/all/3/history/7');
    expect(screen.getByTestId('search')).toHaveTextContent('?run_outcome=failed');
    expect(screen.getByTestId('search').textContent).not.toContain('history_run_id');
    expect(JSON.parse(screen.getByTestId('state').textContent)).toEqual({
      runs: [{ id: 7 }],
      fromList: true,
    });
  });

  it('opens a sibling run from a run page without stacking the run path', () => {
    renderAt('/agents/all/3/history/5');

    fireEvent.click(screen.getByTestId('open'));

    expect(screen.getByTestId('pathname')).toHaveTextContent('/agents/all/3/history/7');
  });
});

describe('useCloseRun', () => {
  it('goes back when the reader came from the list, so no history entry piles up', () => {
    renderAt('/agents/all/3/history?run_outcome=failed');
    fireEvent.click(screen.getByTestId('open'));

    fireEvent.click(screen.getByTestId('close'));

    expect(screen.getByTestId('pathname')).toHaveTextContent('/agents/all/3/history');
    expect(screen.getByTestId('pathname').textContent).not.toContain('/7');
    expect(screen.getByTestId('search')).toHaveTextContent('?run_outcome=failed');
  });

  it('opens the list when the run page was reached by a link, with nothing to go back to', () => {
    renderAt('/agents/all/3/history/7?run_outcome=failed', ['/elsewhere']);

    fireEvent.click(screen.getByTestId('close'));

    expect(screen.getByTestId('pathname')).toHaveTextContent('/agents/all/3/history');
    expect(screen.getByTestId('pathname').textContent).not.toContain('/7');
    expect(screen.getByTestId('search')).toHaveTextContent('?run_outcome=failed');
  });
});
