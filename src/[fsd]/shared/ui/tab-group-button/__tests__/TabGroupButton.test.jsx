// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { Box, ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, within } from '@testing-library/react';

import TabGroupButton from '../TabGroupButton';

const theme = createTheme(getDesignTokens('dark'));

afterEach(() => cleanup());

describe('TabGroupButton', () => {
  it('stays below dialogs, so an open dialog is never covered by the tabs', () => {
    render(
      <ThemeProvider theme={theme}>
        <TabGroupButton
          data-testid="tabs"
          disableTooltip
          arrayBtn={[
            { value: 'builder', label: 'Builder' },
            { value: 'cron', label: 'Cron Expression' },
          ]}
        />
      </ThemeProvider>,
    );

    const zIndex = Number(getComputedStyle(screen.getByTestId('tabs')).zIndex);
    expect(zIndex).toBe(theme.zIndex.appBar);
    expect(zIndex).toBeLessThan(theme.zIndex.modal);
  });

  it('stays below drawer, modal, popover and tooltip layers', () => {
    const { appBar, drawer, modal, tooltip } = theme.zIndex;
    const popover = theme.zIndex.popover ?? modal;

    expect(appBar).toBeLessThan(drawer);
    expect(appBar).toBeLessThan(modal);
    expect(appBar).toBeLessThan(popover);
    expect(appBar).toBeLessThan(tooltip);
  });

  it('xsmall renders as the MUI small group with the compact padding and an 11 px label', () => {
    render(
      <ThemeProvider theme={theme}>
        <TabGroupButton
          data-testid="tabs"
          disableTooltip
          size="xsmall"
          arrayBtn={[
            { value: 'day', label: 'Day' },
            { value: 'week', label: 'Week' },
          ]}
        />
      </ThemeProvider>,
    );

    const [button] = within(screen.getByTestId('tabs')).getAllByRole('button');
    expect(button).toHaveClass('MuiToggleButton-sizeSmall');
    expect(getComputedStyle(button).padding).toBe('0.25rem 0.75rem');
    expect(getComputedStyle(within(button).getByText('Day')).fontSize).toBe('0.6875rem');
  });

  it('xsmall gives an icon-only button the narrower compact padding', () => {
    render(
      <ThemeProvider theme={theme}>
        <TabGroupButton
          data-testid="tabs"
          disableTooltip
          size="xsmall"
          arrayBtn={[
            { value: 'list', icon: <Box />, tooltip: 'List' },
            { value: 'grid', icon: <Box />, tooltip: 'Grid' },
          ]}
        />
      </ThemeProvider>,
    );

    const [button] = within(screen.getByTestId('tabs')).getAllByRole('button');
    expect(getComputedStyle(button).padding).toBe('0.25rem 0.375rem');
  });

  it('small keeps the standard padding and label size', () => {
    render(
      <ThemeProvider theme={theme}>
        <TabGroupButton
          data-testid="tabs"
          disableTooltip
          arrayBtn={[
            { value: 'day', label: 'Day' },
            { value: 'week', label: 'Week' },
          ]}
        />
      </ThemeProvider>,
    );

    const [button] = within(screen.getByTestId('tabs')).getAllByRole('button');
    expect(getComputedStyle(button).padding).toBe('0.375rem 1rem');
    expect(getComputedStyle(within(button).getByText('Day')).fontSize).toBe('0.75rem');
  });
});
