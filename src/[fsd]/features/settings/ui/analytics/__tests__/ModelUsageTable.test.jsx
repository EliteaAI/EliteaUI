// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

import ModelUsageTable from '../components/ModelUsageTable';

vi.mock('@/[fsd]/shared/ui/tooltip', () => ({ InfoTooltip: () => null }));

const theme = createTheme({
  palette: {
    text: { secondary: '#666', metrics: '#888' },
    background: {
      badge: '#eee',
      default: { secondary: '#eee' },
      surface: { interactive: { default: '#fff' } },
      interactiveItem: { rowHover: '#f5f5f5' },
    },
    border: { lines: '#ccc', default: '#ddd' },
    scrollbar: { thumb: '#999', thumbHover: '#666' },
  },
});

const models = [
  { model_name: 'gpt-4o', model_scope: 'shared', display_name: 'GPT-4o', calls: 60, users: 3 },
  { model_name: 'client', model_scope: 'own', display_name: 'client (project)', calls: 30, users: 2 },
  { model_name: 'legacy', display_name: 'legacy', calls: 10, users: 1 },
];

const renderTable = () =>
  render(
    <ThemeProvider theme={theme}>
      <ModelUsageTable
        models={models}
        totalCalls={100}
      />
    </ThemeProvider>,
  );

describe('ModelUsageTable source labels', () => {
  afterEach(() => cleanup());

  it('labels platform models as Shared and client models as Project, as text', () => {
    renderTable();

    expect(screen.getByTestId('model-scope-chip-shared')).toHaveTextContent('Shared');
    expect(screen.getByTestId('model-scope-chip-own')).toHaveTextContent('Project');
  });

  it('shows no source label when the scope is unknown, and keeps calls ranking', () => {
    renderTable();

    expect(screen.getAllByTestId(/model-scope-chip-/)).toHaveLength(2);
    const names = screen.getAllByText(/GPT-4o|client \(project\)|legacy/).map(el => el.textContent);
    expect(names).toEqual(['GPT-4o', 'client (project)', 'legacy']);
  });

  const rowNames = () =>
    screen.getAllByText(/GPT-4o|client \(project\)|legacy|Claude/).map(element => element.textContent);

  it('groups by source when the Source header is clicked, keeping calls order inside each group', () => {
    const mixed = [
      { model_name: 'a', model_scope: 'own', display_name: 'client (project)', calls: 50, users: 7 },
      { model_name: 'b', model_scope: 'shared', display_name: 'GPT-4o', calls: 40, users: 7 },
      { model_name: 'c', model_scope: 'own', display_name: 'legacy', calls: 30, users: 7 },
      { model_name: 'd', model_scope: 'shared', display_name: 'Claude', calls: 20, users: 7 },
    ];
    render(
      <ThemeProvider theme={theme}>
        <ModelUsageTable
          models={mixed}
          totalCalls={140}
        />
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByText('Source'));

    // Descending first: Shared (S) before Project (P), each group still ranked by calls
    expect(rowNames()).toEqual(['GPT-4o', 'Claude', 'client (project)', 'legacy']);
    // The # column keeps showing the calls rank, so the ranking is not lost while grouped
    const ranks = screen.getAllByText(/^[1-4]$/).map(element => element.textContent);
    expect(ranks).toEqual(['2', '4', '1', '3']);
  });

  it('shows the source description in a tooltip placed on top', async () => {
    renderTable();

    fireEvent.mouseOver(screen.getByTestId('model-scope-chip-own'));

    const tooltip = await waitFor(() => screen.getByRole('tooltip'));
    expect(tooltip).toHaveTextContent('Client model integrated in this project');
    expect(tooltip).toHaveAttribute('data-popper-placement', expect.stringMatching(/^top/));
  });
});
