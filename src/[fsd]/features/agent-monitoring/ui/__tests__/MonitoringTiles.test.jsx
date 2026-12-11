// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import MonitoringTiles from '../MonitoringTiles';

const TILES = { monitored: 4, passed: 2, warning: 0, failed: 1, not_evaluated: 1 };

const renderTiles = props =>
  render(
    <ThemeProvider theme={createTheme({ palette: lightPalette })}>
      <MonitoringTiles
        tiles={TILES}
        {...props}
      />
    </ThemeProvider>,
  );

describe('MonitoringTiles', () => {
  afterEach(() => cleanup());

  it('shows every count, zero included', () => {
    renderTiles({ activeStatus: '', onSelectStatus: vi.fn() });
    const value = key =>
      within(screen.getByTestId(`monitoring-tile-${key}`)).getByTestId('monitoring-tile-value');
    expect(value('monitored')).toHaveTextContent('4');
    expect(value('warning')).toHaveTextContent('0');
    expect(value('not_evaluated')).toHaveTextContent('1');
    expect(screen.getByTestId('monitoring-tile-monitored')).toHaveAttribute('aria-pressed', 'true');
  });

  it('filters by a status tile, toggles it off, and clears with Monitored', () => {
    const onSelectStatus = vi.fn();
    const { rerender } = renderTiles({ activeStatus: '', onSelectStatus });
    fireEvent.click(screen.getByTestId('monitoring-tile-failed'));
    expect(onSelectStatus).toHaveBeenLastCalledWith('failed');

    rerender(
      <ThemeProvider theme={createTheme({ palette: lightPalette })}>
        <MonitoringTiles
          tiles={TILES}
          activeStatus="failed"
          onSelectStatus={onSelectStatus}
        />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('monitoring-tile-failed')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('monitoring-tile-failed'));
    expect(onSelectStatus).toHaveBeenLastCalledWith('');
    fireEvent.click(screen.getByTestId('monitoring-tile-passed'));
    expect(onSelectStatus).toHaveBeenLastCalledWith('passed');
    fireEvent.click(screen.getByTestId('monitoring-tile-monitored'));
    expect(onSelectStatus).toHaveBeenLastCalledWith('');
  });

  it('shows zeros before the view has loaded', () => {
    renderTiles({ tiles: undefined, activeStatus: '', onSelectStatus: vi.fn() });
    expect(screen.getAllByTestId('monitoring-tile-value').map(node => node.textContent)).toEqual([
      '0',
      '0',
      '0',
      '0',
      '0',
    ]);
  });
});
