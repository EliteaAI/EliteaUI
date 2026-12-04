// @vitest-environment jsdom
import { useState } from 'react';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

import SelectIconDialog from '../SelectIconDialog';

const mocks = vi.hoisted(() => ({
  upload: vi.fn(),
  replace: vi.fn(),
  remove: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock('@/ComponentsLib/ListInfiniteMoreLoader', () => ({ default: () => null }));
vi.mock('@/ComponentsLib/Tooltip', () => ({ default: ({ children }) => children }));
vi.mock('@/[fsd]/features/settings/ui/project-general/general/select-project-icon/ProjectIconItem', () => ({
  default: ({ children, onClick, 'data-testid': testId }) => (
    <button
      onClick={onClick}
      data-testid={testId}
    >
      {children}
    </button>
  ),
}));
vi.mock('@/[fsd]/features/settings/ui/project-general/general/select-project-icon/UserIconItem', () => ({
  default: () => null,
}));
vi.mock('@/[fsd]/features/skill/api', () => ({
  useGetSkillIconsQuery: () => ({}),
  useUploadSkillIconMutation: () => [mocks.upload],
  useReplaceSkillIconMutation: () => [mocks.replace],
  useDeleteSkillIconMutation: () => [mocks.remove],
}));
vi.mock('@/api/applications', () => ({
  useGetApplicationDefaultIconsQuery: () => ({}),
  useGetApplicationIconsQuery: () => ({}),
  useUploadApplicationIconMutation: () => [mocks.upload],
  useReplaceApplicationIconMutation: () => [mocks.replace],
  useDeleteApplicationIconMutation: () => [mocks.remove],
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSystemSenderName: () => 'System',
  useToast: () => ({ toastError: mocks.toastError, toastSuccess: mocks.toastSuccess }),
}));
vi.mock('@/[fsd]/shared/ui', () => ({
  Button: {
    BaseBtn: ({ children, onClick, disabled, 'aria-label': label }) => (
      <button
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
      >
        {children}
      </button>
    ),
  },
}));
vi.mock('@/[fsd]/shared/ui/icon', () => ({ EntityTypeIcon: () => null }));
vi.mock('@/common/utils', () => ({ buildErrorMessage: () => 'Upload failed' }));
vi.mock('@/components/Chat/StyledComponents', () => ({
  StyledCircleProgress: () => <span data-testid="upload-progress" />,
}));
vi.mock('@/components/EliteAImage', () => ({ default: () => null }));

const theme = createTheme({ palette: lightPalette });

const DialogHarness = ({ onClose, onSelectIcon, entityId }) => {
  const [open, setOpen] = useState(true);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open picker</button>
      <SelectIconDialog
        open={open}
        onClose={(...args) => {
          onClose(...args);
          setOpen(false);
        }}
        onSelectIcon={onSelectIcon}
        entityType="application"
        projectId={1}
        entityId={entityId}
      />
    </>
  );
};

const renderDialog = (props = {}) => {
  const onClose = vi.fn();
  const onSelectIcon = vi.fn();
  render(
    <ThemeProvider theme={theme}>
      <DialogHarness
        onClose={onClose}
        onSelectIcon={onSelectIcon}
        {...props}
      />
    </ThemeProvider>,
  );
  return { onClose, onSelectIcon };
};

describe('SelectIconDialog upload state', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('closes on Escape without requiring an event argument', async () => {
    const { onClose } = renderDialog();

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    expect(onClose).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('clears the picker state when closed before a file is selected', async () => {
    renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Open picker' }));

    expect(screen.getByRole('button', { name: 'Import' })).toBeInTheDocument();
  });

  it.each([false, true])(
    'keeps Import available after cancelling file selection (reopened: %s)',
    async reopened => {
      renderDialog();
      if (reopened) {
        fireEvent.click(screen.getByRole('button', { name: 'Close' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        fireEvent.click(screen.getByRole('button', { name: 'Open picker' }));
      }

      fireEvent.click(screen.getByRole('button', { name: 'Import' }));
      fireEvent(document.querySelector('input[type="file"]'), new Event('cancel', { bubbles: true }));

      expect(screen.getByRole('button', { name: 'Import' })).toBeInTheDocument();
      expect(screen.queryByTestId('upload-progress')).not.toBeInTheDocument();
    },
  );

  it('does not show upload progress before a file is selected', () => {
    renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));

    expect(screen.getByRole('button', { name: 'Import' })).toBeInTheDocument();
    expect(screen.queryByTestId('upload-progress')).not.toBeInTheDocument();
  });

  it('keeps an active upload locked and does not apply its result after dismissal', async () => {
    let finishUpload;
    mocks.upload.mockReturnValue(
      new Promise(resolve => {
        finishUpload = resolve;
      }),
    );
    const { onClose, onSelectIcon } = renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    fireEvent.change(document.querySelector('input[type="file"]'), {
      target: { files: [new File(['image'], 'icon.tiff', { type: 'image/tiff' })] },
    });
    expect(mocks.upload).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Open picker' }));
    expect(screen.queryByRole('button', { name: 'Import' })).not.toBeInTheDocument();
    expect(screen.getByTestId('upload-progress')).toBeInTheDocument();

    await act(async () => finishUpload({ data: { name: 'icon', url: '/icon' } }));

    expect(onSelectIcon).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Import' })).toBeInTheDocument();
  });

  it('still selects a successfully uploaded icon when the dialog remains open', async () => {
    const icon = { name: 'icon', url: '/icon' };
    mocks.upload.mockResolvedValue({ data: icon });
    const { onClose, onSelectIcon } = renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));

    await act(async () => {
      fireEvent.change(document.querySelector('input[type="file"]'), {
        target: { files: [new File(['image'], 'icon.tiff', { type: 'image/tiff' })] },
      });
    });

    expect(onSelectIcon).toHaveBeenCalledWith(icon);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not replace an existing entity icon after the upload was dismissed', async () => {
    let finishUpload;
    mocks.upload.mockReturnValue(
      new Promise(resolve => {
        finishUpload = resolve;
      }),
    );
    renderDialog({ entityId: 7 });
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    fireEvent.change(document.querySelector('input[type="file"]'), {
      target: { files: [new File(['image'], 'icon.tiff', { type: 'image/tiff' })] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    await act(async () => finishUpload({ data: { name: 'icon', url: '/icon' } }));

    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('does not replace a manually selected icon when an earlier upload completes', async () => {
    let finishUpload;
    let finishReplacement;
    mocks.upload.mockReturnValue(
      new Promise(resolve => {
        finishUpload = resolve;
      }),
    );
    mocks.replace.mockReturnValue(
      new Promise(resolve => {
        finishReplacement = resolve;
      }),
    );
    renderDialog({ entityId: 7 });
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    fireEvent.change(document.querySelector('input[type="file"]'), {
      target: { files: [new File(['image'], 'icon.tiff', { type: 'image/tiff' })] },
    });
    fireEvent.click(screen.getByTestId('agent-icon-picker-default-icon'));

    await act(async () => finishUpload({ data: { name: 'icon', url: '/icon' } }));
    expect(mocks.replace).toHaveBeenCalledTimes(1);
    expect(mocks.replace).toHaveBeenCalledWith(expect.objectContaining({ name: '', url: '' }));
    await act(async () => finishReplacement({ data: {} }));
  });

  it('does not close a reopened dialog when an upload replacement finishes', async () => {
    let finishReplacement;
    mocks.upload.mockResolvedValue({ data: { name: 'icon', url: '/icon' } });
    mocks.replace.mockReturnValue(
      new Promise(resolve => {
        finishReplacement = resolve;
      }),
    );
    const { onClose } = renderDialog({ entityId: 7 });
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    await act(async () => {
      fireEvent.change(document.querySelector('input[type="file"]'), {
        target: { files: [new File(['image'], 'icon.tiff', { type: 'image/tiff' })] },
      });
    });
    expect(mocks.replace).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Open picker' }));

    await act(async () => finishReplacement({ data: {} }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('reports an upload error and releases the import control', async () => {
    mocks.upload.mockRejectedValue(new Error('Upload failed'));
    renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));

    await act(async () => {
      fireEvent.change(document.querySelector('input[type="file"]'), {
        target: { files: [new File(['image'], 'icon.tiff', { type: 'image/tiff' })] },
      });
    });

    expect(mocks.toastError).toHaveBeenCalledWith('Upload failed');
    expect(screen.getByRole('button', { name: 'Import' })).toBeInTheDocument();
  });
});
