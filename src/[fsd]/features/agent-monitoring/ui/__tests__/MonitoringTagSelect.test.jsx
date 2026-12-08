// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import MonitoringTagSelect from '../MonitoringTagSelect';

const mocks = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock('../../api/agentMonitoringApi', () => ({ useMonitoredAgentTagsQuery: mocks.query }));
vi.mock('@/[fsd]/shared/ui/select', () => ({
  SingleSelect: ({ options, value, disabled }) => (
    <select
      data-testid="select"
      value={value}
      disabled={disabled}
      onChange={() => {}}
    >
      {options.map(option => (
        <option
          key={option.value}
          value={option.value}
        >
          {option.label}
        </option>
      ))}
    </select>
  ),
}));

const renderSelect = value =>
  render(
    <MonitoringTagSelect
      projectId={4}
      applicationId={5}
      value={value}
      onChange={vi.fn()}
      testId="tag"
    />,
  );

describe('MonitoringTagSelect', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it("offers the agent's tags and asks for one", () => {
    mocks.query.mockReturnValue({ currentData: { tags: ['beta', 'prod'] }, isFetching: false });
    renderSelect('');
    expect(mocks.query).toHaveBeenCalledWith({ projectId: 4, applicationId: 5 });
    expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual(['beta', 'prod']);
    expect(screen.getByTestId('tag-hint')).toHaveTextContent('Pick a tag.');
  });

  it('keeps a stored tag no version has any more, marked, so the skip is explained', () => {
    mocks.query.mockReturnValue({ currentData: { tags: ['beta'] }, isFetching: false });
    renderSelect('prod');
    expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual([
      'prod (no version has it)',
      'beta',
    ]);
    expect(screen.queryByTestId('tag-hint')).not.toBeInTheDocument();
  });

  it('is disabled with a reason when no version has a tag', () => {
    mocks.query.mockReturnValue({ currentData: { tags: [] }, isFetching: false });
    renderSelect('');
    expect(screen.getByTestId('select')).toBeDisabled();
    expect(screen.getByTestId('tag-hint')).toHaveTextContent('No version of this agent has a tag.');
  });
});
