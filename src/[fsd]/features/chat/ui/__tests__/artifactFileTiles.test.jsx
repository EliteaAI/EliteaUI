// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

// (elitea_issues#7590) tool results become clickable tiles; the agent can open the canvas without a click

vi.hoisted(() => vi.stubEnv('VITE_SERVER_URL', 'http://localhost/api/v2/'));
const trace = vi.hoisted(() => ({ fetch: vi.fn() }));
const download = vi.hoisted(() => vi.fn());
vi.mock('@/common/utils', async importOriginal => ({
  ...(await importOriginal()),
  downloadFileFromArtifact: download,
}));
vi.mock('@/[fsd]/shared/config/store', () => ({ default: { getState: () => ({}), dispatch: () => {} } }));
vi.mock('react-redux', async importOriginal => ({
  ...(await importOriginal()),
  useSelector: selector => selector({ user: { id: 9 }, settings: {}, chat: {} }),
  useDispatch: () => () => {},
}));
vi.mock('@/[fsd]/shared/lib/hooks', async importOriginal => ({
  ...(await importOriginal()),
  useSelectedProjectId: () => 8,
  useToast: () => ({ toastError: vi.fn() }),
}));
const availability = vi.hoisted(() => ({ unavailable: {} }));
vi.mock('@/[fsd]/features/chat/lib/hooks/useArtifactFilesAvailability.hooks', () => ({
  useArtifactFilesAvailability: () => availability.unavailable,
}));
vi.mock('@/[fsd]/features/chat/api', () => ({ useLazyMessageTraceQuery: () => [trace.fetch] }));

// The tile name measures its width to decide on an ellipsis tooltip; jsdom has no ResizeObserver
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const { ArtifactFileTiles } = await import('@/[fsd]/features/chat/ui/artifact-files');

const theme = createTheme({
  palette: { ...lightPalette, mode: 'light' },
  typography: { bodySmall: {}, bodySmall2: {} },
});

const ref = overrides => ({
  bucket: 'docs',
  path: 'reports/summary.html',
  name: 'summary.html',
  extension: 'html',
  size: 2048,
  modified: '',
  canvas_compatible: true,
  download_only: false,
  ...overrides,
});

const action = (output, overrides) => ({
  id: 'run-1',
  name: 'open_artifact_files',
  status: 'complete',
  toolOutputs: JSON.stringify({
    type: 'artifact_file_refs',
    mode: 'list',
    files: [ref()],
    total: 1,
    shown: 1,
    truncated: false,
    ...output,
  }),
  ...overrides,
});

const renderTiles = props =>
  render(
    <ThemeProvider theme={theme}>
      <ArtifactFileTiles {...props} />
    </ThemeProvider>,
  );

describe('ArtifactFileTiles', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    availability.unavailable = {};
  });
  afterEach(() => cleanup());

  it('renders a tile per file and opens the canvas with that file on click', () => {
    const onOpenArtifactPreview = vi.fn();
    renderTiles({ action: action(), isStreaming: false, onOpenArtifactPreview });

    fireEvent.click(screen.getByTestId('artifact-file-tile'));

    expect(onOpenArtifactPreview).toHaveBeenCalledTimes(1);
    expect(onOpenArtifactPreview).toHaveBeenCalledWith(
      expect.objectContaining({ bucket: 'docs', key: 'reports/summary.html', name: 'summary.html' }),
    );
  });

  it('shows a deleted file as an error on its tile and does not open it', () => {
    availability.unavailable = { 'docs/reports/summary.html': 'not_found' };
    const onOpenArtifactPreview = vi.fn();
    renderTiles({ action: action(), isStreaming: false, onOpenArtifactPreview });

    const tile = screen.getByTestId('artifact-file-tile');
    expect(tile).toBeDisabled();
    expect(screen.getByTestId('artifact-file-tile-error')).toHaveTextContent(
      'The file has been deleted, it is unavailable anymore.',
    );
    fireEvent.click(tile);
    expect(onOpenArtifactPreview).not.toHaveBeenCalled();
  });

  it('shows the modified date in the tile details', () => {
    renderTiles({
      action: action({ files: [ref({ modified: '2026-03-04T15:30:00' })] }),
      isStreaming: false,
    });

    expect(screen.getByTestId('artifact-file-tile')).toHaveTextContent('04-03-2026, 03:30 PM');
  });

  it('opens the file on the Artifacts page in a new tab when the chat has no Canvas', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderTiles({ action: action(), isStreaming: false });

    const tile = screen.getByTestId('artifact-file-tile');
    expect(tile).not.toBeDisabled();
    fireEvent.click(tile);

    expect(open).toHaveBeenCalledTimes(1);
    const [url, target] = open.mock.calls[0];
    expect(url).toContain('bucket=docs');
    expect(url).toContain(`file=${encodeURIComponent('reports/summary.html')}`);
    expect(target).toBe('_blank');
    open.mockRestore();
  });

  it('downloads a file the Canvas cannot show instead of opening a tab, when the chat has no Canvas', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderTiles({
      action: action({
        files: [
          ref({
            name: 'data.zip',
            path: 'files/data.zip',
            extension: 'zip',
            canvas_compatible: false,
            download_only: true,
          }),
        ],
      }),
      isStreaming: false,
    });

    const tile = screen.getByTestId('artifact-file-tile');
    expect(tile).not.toBeDisabled();
    fireEvent.click(tile);

    expect(download).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 8, bucket: 'docs', filename: 'files/data.zip' }),
    );
    expect(open).not.toHaveBeenCalled();
    open.mockRestore();
  });

  it('shows a truncation notice with a link to Artifacts when more files matched', () => {
    renderTiles({
      action: action({ total: 12, shown: 4, truncated: true }),
      isStreaming: false,
      onOpenArtifactPreview: vi.fn(),
    });

    expect(screen.getByTestId('artifact-file-tiles-truncation')).toHaveTextContent('Showing 4 of 12 files');
    expect(screen.getByRole('link', { name: /view all in artifacts/i })).toHaveAttribute(
      'href',
      expect.stringContaining('bucket=docs'),
    );
  });

  it('has no truncation notice when everything is shown', () => {
    renderTiles({ action: action(), isStreaming: false, onOpenArtifactPreview: vi.fn() });
    expect(screen.queryByTestId('artifact-file-tiles-truncation')).not.toBeInTheDocument();
  });

  it('a download-only file downloads on click, never opens the Canvas, and says why', () => {
    const onOpenArtifactPreview = vi.fn();
    renderTiles({
      action: action({
        files: [
          ref({
            name: 'data.zip',
            path: 'data.zip',
            extension: 'zip',
            canvas_compatible: false,
            download_only: true,
            unsupported_reason: "'.zip' files cannot be previewed in the Canvas",
          }),
        ],
      }),
      isStreaming: false,
      onOpenArtifactPreview,
    });

    const tile = screen.getByTestId('artifact-file-tile');
    expect(tile).not.toBeDisabled();
    expect(tile).toHaveAttribute('aria-label', 'Download data.zip');
    expect(screen.getByTestId('artifact-file-tile-reason')).toHaveTextContent('cannot be previewed');
    fireEvent.click(tile);
    expect(download).toHaveBeenCalledWith(expect.objectContaining({ bucket: 'docs', filename: 'data.zip' }));
    expect(onOpenArtifactPreview).not.toHaveBeenCalled();
  });

  it('asking to open a file the Canvas cannot show gives a downloadable tile, not an error tile', () => {
    const message = "'.zip' files cannot be previewed in the Canvas";
    const onOpenArtifactPreview = vi.fn();
    renderTiles({
      action: action({
        mode: 'open',
        open_canvas: false,
        files: [
          ref({
            name: 'data.zip',
            path: 'data.zip',
            extension: 'zip',
            canvas_compatible: false,
            download_only: true,
            unsupported_reason: message,
            error: message,
            error_code: 'unsupported_type',
          }),
        ],
        error: message,
        error_code: 'unsupported_type',
      }),
      isStreaming: false,
      onOpenArtifactPreview,
    });

    const tile = screen.getByTestId('artifact-file-tile');
    expect(tile).not.toBeDisabled();
    expect(tile).toHaveAttribute('aria-label', 'Download data.zip');
    expect(screen.queryByTestId('artifact-file-tile-error')).not.toBeInTheDocument();
    expect(screen.queryByTestId('artifact-file-tiles-error')).not.toBeInTheDocument();
    expect(screen.getByTestId('artifact-file-tile-reason')).toHaveTextContent('cannot be previewed');
    fireEvent.click(tile);
    expect(download).toHaveBeenCalledWith(expect.objectContaining({ bucket: 'docs', filename: 'data.zip' }));
    expect(onOpenArtifactPreview).not.toHaveBeenCalled();
  });

  it('shows a permission error inline instead of failing silently', () => {
    renderTiles({
      action: action({
        files: [],
        total: 0,
        shown: 0,
        error: "You do not have permission to access bucket 'secret'.",
        error_code: 'permission_denied',
      }),
      isStreaming: false,
      onOpenArtifactPreview: vi.fn(),
    });

    const error = screen.getByTestId('artifact-file-tiles-error');
    expect(error).toHaveTextContent('do not have permission');
    expect(error).toHaveAttribute('data-error-code', 'permission_denied');
    expect(screen.queryByTestId('artifact-file-tile')).not.toBeInTheDocument();
  });

  it('renders nothing for an empty result without an error', () => {
    renderTiles({
      action: action({ files: [], total: 0, shown: 0 }),
      isStreaming: false,
      onOpenArtifactPreview: vi.fn(),
    });
    expect(screen.queryByTestId('artifact-file-tiles')).not.toBeInTheDocument();
  });

  it('renders nothing when the output is not a file reference payload', () => {
    renderTiles({
      action: action(undefined, { toolOutputs: 'some other text' }),
      isStreaming: false,
      onOpenArtifactPreview: vi.fn(),
    });
    expect(screen.queryByTestId('artifact-file-tiles')).not.toBeInTheDocument();
  });

  describe('errors on the tile', () => {
    const deniedTile = overrides =>
      ref({
        name: 'a.md',
        path: 'secret/a.md',
        canvas_compatible: false,
        download_only: true,
        error: "You do not have permission to open 'secret/a.md' in bucket 'docs'.",
        error_code: 'permission_denied',
        ...overrides,
      });

    it('shows a denied file on its own tile with the explicit message, disabled', () => {
      const onOpenArtifactPreview = vi.fn();
      renderTiles({
        action: action({
          mode: 'open',
          open_canvas: false,
          files: [deniedTile()],
          error: "You do not have permission to open 'secret/a.md' in bucket 'docs'.",
          error_code: 'permission_denied',
        }),
        isStreaming: false,
        onOpenArtifactPreview,
      });

      const tileError = screen.getByTestId('artifact-file-tile-error');
      expect(tileError).toHaveTextContent('do not have permission');
      expect(tileError).toHaveAttribute('data-error-code', 'permission_denied');
      expect(screen.getByTestId('artifact-file-tile')).toBeDisabled();
      expect(screen.getByTestId('artifact-file-tile')).toContainElement(tileError);
      fireEvent.click(screen.getByTestId('artifact-file-tile'));
      expect(onOpenArtifactPreview).not.toHaveBeenCalled();
    });

    it.each([['not_found', 'File gone.md was not found in bucket docs.']])(
      'shows a %s error on the tile and not a second time above it',
      (code, message) => {
        renderTiles({
          action: action({
            mode: 'open',
            open_canvas: false,
            files: [deniedTile({ error: message, error_code: code })],
            error: message,
            error_code: code,
          }),
          isStreaming: false,
          onOpenArtifactPreview: vi.fn(),
        });

        expect(screen.getByTestId('artifact-file-tile-error')).toHaveTextContent(message);
        expect(screen.queryByTestId('artifact-file-tiles-error')).not.toBeInTheDocument();
      },
    );

    it('keeps the other tiles of a list working when one carries an error', () => {
      const onOpenArtifactPreview = vi.fn();
      renderTiles({
        action: action({
          total: 2,
          shown: 2,
          files: [ref({ name: 'ok.md', path: 'ok.md' }), deniedTile()],
        }),
        isStreaming: false,
        onOpenArtifactPreview,
      });

      const [okTile, badTile] = screen.getAllByTestId('artifact-file-tile');
      expect(badTile).toBeDisabled();
      fireEvent.click(okTile);
      expect(onOpenArtifactPreview).toHaveBeenCalledWith(expect.objectContaining({ key: 'ok.md' }));
    });
  });

  it('fetches the output of a reloaded action from its trace', async () => {
    trace.fetch.mockResolvedValue({
      data: {
        tool_output: JSON.stringify({
          type: 'artifact_file_refs',
          mode: 'list',
          files: [ref({ name: 'from-trace.md', path: 'from-trace.md' })],
          total: 1,
          shown: 1,
          truncated: false,
        }),
      },
    });

    renderTiles({
      action: { id: 'reloaded', name: 'open_artifact_files', status: 'complete', traceStepId: 5 },
      isStreaming: false,
      onOpenArtifactPreview: vi.fn(),
    });

    expect(await screen.findByText('from-trace.md')).toBeInTheDocument();
    expect(trace.fetch).toHaveBeenCalledWith(expect.objectContaining({ projectId: 8, stepId: 5 }));
  });
});
