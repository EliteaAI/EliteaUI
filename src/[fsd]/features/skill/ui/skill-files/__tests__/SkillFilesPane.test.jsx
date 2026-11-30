// @vitest-environment jsdom
import { useState } from 'react';

import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import darkPalette from '@/darkPalette';
import { configureStore } from '@reduxjs/toolkit';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const { actions } = vi.hoisted(() => ({
  actions: {
    isBusy: false,
    uploadFiles: vi.fn(),
    renamePath: vi.fn(() => Promise.resolve()),
    deletePath: vi.fn(() => Promise.resolve()),
    downloadPath: vi.fn(),
    copyPath: vi.fn(),
  },
}));

vi.mock('@/[fsd]/features/skill/lib/hooks/useSkillFileActions.hooks', () => ({
  useSkillFileActions: props => {
    actions.lastProps = props;
    return actions;
  },
}));
vi.mock('../SkillFileViewer', () => ({
  default: props => (
    <div
      data-testid="file-viewer"
      data-path={props.file?.path ?? ''}
    />
  ),
}));

const { eliteaApi } = await import('@/api/eliteaApi.js');
const { default: SkillFilesPane } = await import('../SkillFilesPane');

const FILES = [
  { path: 'scripts/fill.py', size: 10, isText: true },
  { path: 'scripts/lib/pdf.py', size: 10, isText: true },
  { path: 'FORMS.md', size: 10, isText: true },
];
const SCOPE = { projectId: 2, skillId: 7, versionId: 70 };
const theme = createTheme({ palette: darkPalette });
const store = configureStore({
  reducer: {
    user: () => ({ id: 1 }),
    settings: () => ({ project: null }),
    [eliteaApi.reducerPath]: eliteaApi.reducer,
  },
  middleware: getDefault => getDefault({ serializableCheck: false }).concat(eliteaApi.middleware),
});

const PaneWithOpenFile = props => {
  const [selectedPath, setSelectedPath] = useState(null);
  return (
    <SkillFilesPane
      files={FILES}
      scope={SCOPE}
      readOnly={false}
      selectedPath={selectedPath}
      onSelectPath={setSelectedPath}
      {...props}
    />
  );
};

const paneTree = props => (
  <Provider store={store}>
    <MemoryRouter>
      <ThemeProvider theme={theme}>
        <PaneWithOpenFile {...props} />
      </ThemeProvider>
    </MemoryRouter>
  </Provider>
);

const openMenu = path =>
  fireEvent.click(screen.getByTestId(`skill-file-menu-${path.replace(/[^\w-]/g, '_')}-button`));

describe('SkillFilesPane', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('lists the files folders first and opens the first file', () => {
    render(paneTree());
    const rows = screen.getAllByTestId(/^skill-file-row-/).map(row => row.dataset.testid);
    expect(rows.indexOf('skill-file-row-scripts/')).toBeLessThan(rows.indexOf('skill-file-row-FORMS.md'));
    expect(screen.getByTestId('file-viewer')).toHaveAttribute('data-path', 'scripts/fill.py');
  });

  it('opens a file chosen in the tree', () => {
    render(paneTree());
    fireEvent.click(screen.getByTestId('skill-file-row-FORMS.md'));
    expect(screen.getByTestId('file-viewer')).toHaveAttribute('data-path', 'FORMS.md');
    expect(screen.getByTestId('skill-file-row-FORMS.md')).toHaveAttribute('data-selected', 'true');
  });

  it('opens the first file of another version when the open one is not in it', () => {
    const { rerender } = render(paneTree());
    fireEvent.click(screen.getByTestId('skill-file-row-FORMS.md'));
    rerender(paneTree({ files: [{ path: 'REFERENCE.md', size: 10, isText: true }] }));
    expect(screen.getByTestId('file-viewer')).toHaveAttribute('data-path', 'REFERENCE.md');
  });

  it('shows the empty state with Upload files for a skill without files', () => {
    render(paneTree({ files: [] }));
    expect(screen.getByTestId('skill-files-empty')).toBeInTheDocument();
    expect(screen.getByTestId('skill-files-upload')).toBeInTheDocument();
    expect(screen.queryByTestId('skill-file-tree')).not.toBeInTheDocument();
  });

  it('waits for the list instead of showing an empty skill', () => {
    render(paneTree({ files: [], readOnly: true, isLoading: true }));
    expect(screen.getByTestId('skill-files-loading')).toBeInTheDocument();
    expect(screen.queryByTestId('skill-files-empty')).not.toBeInTheDocument();
    expect(screen.queryByTestId('skill-files-upload')).not.toBeInTheDocument();
  });

  it('says the files could not be loaded instead of showing an empty skill', () => {
    render(paneTree({ files: [], error: { status: 500, data: { error: 'boom' } } }));
    expect(screen.getByTestId('skill-files-error')).toHaveTextContent(
      'The files of this skill could not be loaded',
    );
    expect(screen.queryByTestId('skill-files-empty')).not.toBeInTheDocument();
  });

  it('offers no way to change files when they are read only', () => {
    render(paneTree({ readOnly: true }));
    expect(screen.queryByTestId('skill-files-add')).not.toBeInTheDocument();
    render(paneTree({ files: [], readOnly: true }));
    expect(screen.queryByTestId('skill-files-upload')).not.toBeInTheDocument();
  });

  it('works on the version it is given', () => {
    render(paneTree());
    expect(actions.lastProps).toMatchObject(SCOPE);
  });

  it('asks before deleting a file, deletes it and opens the first file left', async () => {
    render(paneTree());
    fireEvent.click(screen.getByTestId('skill-file-row-FORMS.md'));
    openMenu('FORMS.md');
    fireEvent.click(screen.getByText('Delete'));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    expect(actions.deletePath).toHaveBeenCalledWith('FORMS.md', false);
    actions.lastProps.onPathRemoved('FORMS.md');
    expect(await screen.findByTestId('file-viewer')).toHaveAttribute('data-path', 'scripts/fill.py');
  });

  it('keeps the renamed file open', async () => {
    const { rerender } = render(paneTree());
    fireEvent.click(screen.getByTestId('skill-file-row-FORMS.md'));
    actions.lastProps.onPathMoved('FORMS.md', 'docs/FORMS.md');
    rerender(paneTree({ files: [...FILES.slice(0, 2), { path: 'docs/FORMS.md', size: 10, isText: true }] }));
    expect(screen.getByTestId('file-viewer')).toHaveAttribute('data-path', 'docs/FORMS.md');
  });
});
