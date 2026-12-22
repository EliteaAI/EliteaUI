// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import MonitoredAgentsSummary from '../MonitoredAgentsSummary';

const mocks = vi.hoisted(() => ({ query: vi.fn(), canRead: true }));

vi.mock('@/[fsd]/features/agent-monitoring/api/agentMonitoringApi', () => ({
  useAgentMonitoringViewQuery: mocks.query,
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 4 }));
vi.mock('@/[fsd]/shared/ui', async () => {
  const { forwardRef } = await import('react');
  // MUI Link passes its own props (data-testid, className) through `component`
  const AppLink = forwardRef(({ to, ...rest }, ref) => (
    <a
      ref={ref}
      href={to}
      {...rest}
    />
  ));
  AppLink.displayName = 'AppLink';
  return { AppLink };
});
vi.mock('@/hooks/useCheckPermission', () => ({ default: () => ({ checkPermission: () => mocks.canRead }) }));
vi.mock('@/common/constants', () => ({
  PERMISSIONS: { monitoring: { read: 'models.applications.evaluation.monitoring.read' } },
}));
vi.mock('@/routes', () => ({ default: { ProjectQuality: '/settings/project-quality' } }));

describe('MonitoredAgentsSummary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.canRead = true;
  });
  afterEach(() => cleanup());

  it('shows how many agents the project monitors and links to the page', () => {
    mocks.query.mockReturnValue({ currentData: { tiles: { monitored: 3 } } });
    render(<MonitoredAgentsSummary />);
    expect(mocks.query).toHaveBeenCalledWith({ projectId: 4, limit: 1 }, { skip: false });
    expect(screen.getByTestId('monitored-agents-summary')).toHaveTextContent('3 monitored');
    expect(screen.getByTestId('monitored-agents-summary-link')).toHaveAttribute(
      'href',
      '/settings/project-quality?tab=monitoring',
    );
  });

  it('is hidden, and asks nothing, without the monitoring read permission', () => {
    mocks.canRead = false;
    mocks.query.mockReturnValue({ currentData: undefined });
    render(<MonitoredAgentsSummary />);
    expect(screen.queryByTestId('monitored-agents-summary')).not.toBeInTheDocument();
    expect(mocks.query).toHaveBeenCalledWith(expect.anything(), { skip: true });
  });
});
