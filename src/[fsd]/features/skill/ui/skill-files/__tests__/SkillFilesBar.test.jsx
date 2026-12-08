// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import darkPalette from '@/darkPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import SkillFilesBar from '../SkillFilesBar';

const theme = createTheme({ palette: darkPalette });
const files = [{ path: 'references/guide.md', size: 1, sha256: 'a', isText: true }];

const renderBar = props =>
  render(
    <ThemeProvider theme={theme}>
      <SkillFilesBar {...props} />
    </ThemeProvider>,
  );

describe('SkillFilesBar', () => {
  afterEach(cleanup);

  it('offers Open Files for a skill with files, and Add files for one without', () => {
    const onOpen = vi.fn();
    renderBar({ files, onOpen, onAdd: vi.fn() });
    expect(screen.getByTestId('skill-files-bar-action')).toHaveTextContent('Open Files');
    fireEvent.click(screen.getByTestId('skill-files-card'));
    expect(onOpen).toHaveBeenCalledTimes(1);
    cleanup();
    renderBar({ files: [], onOpen, onAdd: vi.fn() });
    expect(screen.getByTestId('skill-files-bar-action')).toHaveTextContent('Add files');
  });

  it('shows an action only when it can be taken', () => {
    renderBar({ files, onAdd: vi.fn() });
    expect(screen.queryByTestId('skill-files-bar-action')).not.toBeInTheDocument();
    cleanup();
    renderBar({ files: [], onOpen: vi.fn() });
    expect(screen.queryByTestId('skill-files-bar-action')).not.toBeInTheDocument();
  });
});
