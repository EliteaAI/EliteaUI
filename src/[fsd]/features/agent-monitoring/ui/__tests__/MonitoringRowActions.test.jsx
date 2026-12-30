// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import MonitoringRowActions from '../MonitoringRowActions';

// The menu is DotMenu's job; here only the items it is given matter
vi.mock('@/components/DotMenu', () => ({
  default: ({ children, id }) => (
    <ul data-testid={id}>
      {children.map(item => (
        <li
          key={item.key}
          data-testid={item.key}
          data-disabled={String(Boolean(item.disabled))}
          data-to={item.to ?? ''}
          data-target={item.target ?? ''}
          data-confirm={item.confirmText ?? ''}
        >
          {item.label}
        </li>
      ))}
    </ul>
  ),
}));
vi.mock('@/assets/monitoring.svg?react', () => ({ default: () => null }));
vi.mock('@/components/Icons/DeleteIcon', () => ({ default: () => null }));
vi.mock('@/components/Icons/EditIcon', () => ({ default: () => null }));
vi.mock('@/components/Icons/OpenEyeIcon', () => ({ default: () => null }));
vi.mock('@/components/Icons/PlayIcon', () => ({ default: () => null }));

const ROW = { application_id: 5, agent_name: 'H-Traffic', eval_run_id: 68, state: null };
const handlers = { onRunNow: vi.fn(), onEdit: vi.fn(), onRemove: vi.fn() };

describe('MonitoringRowActions', () => {
  afterEach(() => cleanup());

  it('gives a project admin every action, and confirms before removing', () => {
    render(
      <MonitoringRowActions
        row={ROW}
        canManage
        {...handlers}
      />,
    );
    expect(screen.getAllByRole('listitem').map(item => item.dataset.testid)).toEqual([
      'monitoring-action-run-now',
      'monitoring-action-open-agent',
      'monitoring-action-open-run',
      'monitoring-action-edit',
      'monitoring-action-remove',
    ]);
    expect(screen.getByTestId('monitoring-action-open-run')).toHaveAttribute(
      'data-to',
      '/agents/all/5/evaluate/history?run=68&viewMode=owner',
    );
    expect(screen.getByTestId('monitoring-action-remove').dataset.confirm).toMatch(
      /past results and runs are kept/,
    );
  });

  it('opens the agent and its run in a new tab', () => {
    render(
      <MonitoringRowActions
        row={ROW}
        canManage={false}
        {...handlers}
      />,
    );
    expect(screen.getByTestId('monitoring-action-open-agent')).toHaveAttribute('data-target', '_blank');
    expect(screen.getByTestId('monitoring-action-open-run')).toHaveAttribute('data-target', '_blank');
  });

  it('gives an editor only the links', () => {
    render(
      <MonitoringRowActions
        row={ROW}
        canManage={false}
        {...handlers}
      />,
    );
    expect(screen.getAllByRole('listitem').map(item => item.dataset.testid)).toEqual([
      'monitoring-action-open-agent',
      'monitoring-action-open-run',
    ]);
  });

  it('has no run link before the first result, and no Run now while the agent runs', () => {
    render(
      <MonitoringRowActions
        row={{ ...ROW, eval_run_id: null, state: 'running' }}
        canManage
        {...handlers}
      />,
    );
    expect(screen.queryByTestId('monitoring-action-open-run')).not.toBeInTheDocument();
    expect(screen.getByTestId('monitoring-action-run-now')).toHaveAttribute('data-disabled', 'true');
  });

  it('disables Run now and Analyze while the platform has monitoring off, keeping the links', () => {
    render(
      <MonitoringRowActions
        row={{ ...ROW, item_id: 3 }}
        canManage
        monitoringEnabled={false}
        onAnalyze={() => {}}
        {...handlers}
      />,
    );
    expect(screen.getByTestId('monitoring-action-run-now')).toHaveAttribute('data-disabled', 'true');
    expect(screen.getByTestId('monitoring-action-analyze')).toHaveAttribute('data-disabled', 'true');
    expect(screen.getByTestId('monitoring-action-open-agent')).toBeInTheDocument();
  });
});
