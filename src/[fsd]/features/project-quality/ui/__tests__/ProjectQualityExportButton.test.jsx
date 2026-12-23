// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import ProjectQualityExportButton from '../ProjectQualityExportButton';

const mocks = vi.hoisted(() => ({ state: {}, exportAll: vi.fn(), clearError: vi.fn() }));

vi.mock('../../lib/hooks/useProjectQualityExport.hooks', () => ({
  useProjectQualityExport: () => ({
    exportAll: mocks.exportAll,
    clearError: mocks.clearError,
    isExporting: false,
    isError: false,
    ...mocks.state,
  }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 3 }));

const renderButton = () =>
  render(
    <ThemeProvider theme={createTheme({ palette: lightPalette })}>
      <ProjectQualityExportButton tabIds={['overview', 'monitoring']} />
    </ThemeProvider>,
  );

describe('ProjectQualityExportButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state = {};
  });
  afterEach(cleanup);

  it('exports on a click', () => {
    renderButton();
    fireEvent.click(screen.getByTestId('project-quality-export'));
    expect(mocks.exportAll).toHaveBeenCalledTimes(1);
  });

  it('is off while it prepares', () => {
    mocks.state = { isExporting: true };
    renderButton();
    expect(screen.getByTestId('project-quality-export')).toBeDisabled();
  });

  it('says when the export failed', () => {
    mocks.state = { isError: true };
    renderButton();
    expect(screen.getByTestId('project-quality-export-error')).toHaveTextContent(
      'Unable to export project quality data. Please try again.',
    );
  });
});
