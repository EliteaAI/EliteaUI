// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import DataTableNameCell from '../DataTableNameCell';

vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useCardLink: () => ({ to: { pathname: '/pipelines/1' } }),
  useDataViewMode: viewMode => viewMode,
  useProjectType: () => ({ isPublic: false }),
  useSelectedProjectId: () => 1,
}));

vi.mock('@/[fsd]/shared/ui', () => ({
  AppLink: props => {
    const { children, className } = props;
    return <span className={className}>{children}</span>;
  },
}));

vi.mock('@/[fsd]/widgets/support-assistant', () => ({
  useEliteaAssistantRef: () => null,
  useGetSupportAssistantConfigQuery: () => ({ data: null }),
}));

vi.mock('@/components/Fork/IconLinkWithToolTip.jsx', () => ({
  IconLinkWithToolTip: props => {
    const { disabled } = props;
    return (
      <span
        data-testid="fork-icon"
        data-disabled={String(Boolean(disabled))}
      />
    );
  },
}));

vi.mock('@/components/HighlightQuery', () => ({
  default: props => {
    const { text } = props;
    return <span>{text}</span>;
  },
}));

const renderCell = row =>
  render(
    <ThemeProvider theme={createTheme({ palette: lightPalette })}>
      <DataTableNameCell
        row={{ id: 1, name: 'Pipeline', description: 'Description', ...row }}
        cardType="pipeline"
        viewMode="owner"
      />
    </ThemeProvider>,
  );

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe('DataTableNameCell status icons', () => {
  it('shows the pinned icon for a pinned row', () => {
    renderCell({ is_pinned: true });
    expect(screen.getByTestId('data-table-row-pinned-icon')).toBeInTheDocument();
  });

  it('shows the forked icon without a link for a forked row', () => {
    renderCell({ is_forked: true, meta: { parent_entity_id: 2 } });
    expect(screen.getByTestId('data-table-row-forked-icon')).toBeInTheDocument();
    expect(screen.getByTestId('fork-icon')).toHaveAttribute('data-disabled', 'true');
  });

  it('shows neither icon for a row that is not pinned or forked', () => {
    renderCell({ is_pinned: false, is_forked: false });
    expect(screen.queryByTestId('data-table-row-pinned-icon')).not.toBeInTheDocument();
    expect(screen.queryByTestId('data-table-row-forked-icon')).not.toBeInTheDocument();
  });
});
