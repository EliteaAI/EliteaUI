// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import AnalyticsCosts from '../costs/AnalyticsCosts';
import AnalyticsOverview from '../overview/AnalyticsOverview';
import { currentPeriod, previousPeriod } from './_fixtures';

vi.mock('recharts', async importOriginal => {
  const actual = await importOriginal();
  return { ...actual, ResponsiveContainer: ({ children }) => <div>{children}</div> };
});

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const renderIn = (mode, ui) =>
  render(<ThemeProvider theme={createTheme(getDesignTokens(mode))}>{ui}</ThemeProvider>);

const overviewProps = () => ({
  current: currentPeriod,
  previous: previousPeriod,
  onOpenTab: vi.fn(),
  onOpenUser: vi.fn(),
  onOpenTable: vi.fn(),
  canViewSkills: true,
  isPersonalProject: false,
});

describe.each(['dark', 'light'])('Analytics Overview and Costs (%s theme)', mode => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('shows the three tiles with their change against the previous period', () => {
    renderIn(mode, <AnalyticsOverview {...overviewProps()} />);

    const spent = screen.getByTestId('analytics-tile-spend');
    expect(within(spent).getByText('$10.00')).toBeInTheDocument();
    // double the spend of the period before: a rise of cost is a ×2, with the old value in plain grey
    expect(within(spent).getByText(/×2/)).toBeInTheDocument();
    expect(spent).toHaveTextContent('vs $5.00');
    expect(within(screen.getByTestId('analytics-tile-people')).getByText('3')).toBeInTheDocument();
  });

  it('turns the failed-calls strip red when any call failed, and not when none did', () => {
    const { errorStrong, secondary } = createTheme(getDesignTokens(mode)).palette.text;
    const valueOf = () => within(screen.getByTestId('analytics-failed-strip')).getByText(/^\d+(\.\d)?%$/);

    const { unmount } = renderIn(mode, <AnalyticsOverview {...overviewProps()} />);
    expect(screen.getByTestId('analytics-failed-strip')).toHaveTextContent('3.0%was 4.0% · 3 of 100');
    expect(valueOf()).toHaveStyle({ color: errorStrong });
    unmount();

    const clean = { ...currentPeriod, kpi: { ...currentPeriod.kpi, failed: 0 } };
    renderIn(
      mode,
      <AnalyticsOverview
        {...overviewProps()}
        current={clean}
      />,
    );
    expect(screen.getByTestId('analytics-failed-strip')).toHaveTextContent('0%▼ from 4.0% · 0 of 100');
    expect(valueOf()).toHaveStyle({ color: secondary });
  });

  it('shows no change line when Compare is off', () => {
    renderIn(
      mode,
      <AnalyticsOverview
        {...overviewProps()}
        previous={null}
      />,
    );
    expect(screen.getByTestId('analytics-tile-spend')).not.toHaveTextContent('vs');
  });

  it('opens the table behind «Show all» and the tab behind «More details»', () => {
    const props = overviewProps();
    renderIn(mode, <AnalyticsOverview {...props} />);

    fireEvent.click(within(screen.getByTestId('analytics-tile-spend')).getByText('More details'));
    expect(props.onOpenTab).toHaveBeenCalledWith('costs');

    fireEvent.click(screen.getByText('Show all'));
    expect(props.onOpenTable).toHaveBeenCalledWith('automations');
  });

  it('opens the user card from a row of «Who drives the work»', () => {
    const props = overviewProps();
    renderIn(mode, <AnalyticsOverview {...props} />);

    fireEvent.click(screen.getByText('Ada'));
    expect(props.onOpenUser).toHaveBeenCalledWith(expect.objectContaining({ userId: 7 }));
  });

  it('hides the Skills button without the skills permission', () => {
    renderIn(
      mode,
      <AnalyticsOverview
        {...overviewProps()}
        canViewSkills={false}
      />,
    );
    const runs = screen.getByTestId('analytics-tile-runs');
    expect(within(runs).queryByRole('button', { name: 'Skills' })).not.toBeInTheDocument();
  });

  it('Costs: shows the spend split and switches to tokens', () => {
    const onUnitChange = vi.fn();
    renderIn(
      mode,
      <AnalyticsCosts
        current={currentPeriod}
        previous={previousPeriod}
        unit="cost"
        onUnitChange={onUnitChange}
        onOpenTable={vi.fn()}
        canViewSkills
      />,
    );

    expect(within(screen.getByTestId('analytics-costs-total')).getByText('$10.00')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tokens' }));
    expect(onUnitChange).toHaveBeenCalledWith('tokens');
  });

  it('Costs in tokens: lists token parts, no evaluation or paid-tool cards, and hides Skills without permission', () => {
    renderIn(
      mode,
      <AnalyticsCosts
        current={currentPeriod}
        previous={previousPeriod}
        unit="tokens"
        onUnitChange={vi.fn()}
        onOpenTable={vi.fn()}
        canViewSkills={false}
      />,
    );

    expect(screen.getByText('Input tokens')).toBeInTheDocument();
    expect(screen.queryByTestId('analytics-costs-evaluations')).not.toBeInTheDocument();
    expect(screen.queryByTestId('analytics-costs-skills')).not.toBeInTheDocument();
  });
});
