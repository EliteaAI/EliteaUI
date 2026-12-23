// @vitest-environment jsdom
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Box, ThemeProvider, createTheme } from '@mui/material';

import { store } from '@/[fsd]/shared/config';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

import RunHistoryListItem from '../RunHistoryListItem';

vi.hoisted(() => {
  const entries = new Map();

  globalThis.localStorage = {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, String(value)),
    removeItem: key => entries.delete(key),
    clear: () => entries.clear(),
  };
});

const { copyToClipboard, deleteRunHistoryItem, toastError, toastInfo } = vi.hoisted(() => ({
  copyToClipboard: vi.fn(),
  deleteRunHistoryItem: vi.fn(),
  toastError: vi.fn(),
  toastInfo: vi.fn(),
}));

vi.mock('@/utils/browserUtils', () => ({ copyToClipboard }));

vi.mock('@/routes', async importOriginal => ({
  ...(await importOriginal()),
  getBasename: () => '/app',
}));

vi.mock('@/[fsd]/entities/run-history/api', () => ({
  RunHistoryApi: {
    useDeleteRunHistoryItemMutation: () => [deleteRunHistoryItem, { isLoading: false }],
  },
}));

vi.mock('@/[fsd]/shared/lib/hooks/useSelectedProject.hooks', () => ({ useSelectedProjectId: () => 7 }));

vi.mock('@/[fsd]/shared/lib/hooks/useToast.hooks', () => ({
  useToast: () => ({ toastSuccess: vi.fn(), toastError, toastInfo }),
}));

vi.mock('@/components/DotMenu', () => ({
  default: props => (
    <Box data-testid="dot-menu">
      <button
        data-testid="open-menu"
        onClick={props.onShowMenuList}
      />
      {props.children.map(menuItem => (
        <Box
          key={menuItem.label}
          data-testid={`menu-item-${menuItem.label}`}
          onClick={event => {
            event.stopPropagation();
            menuItem.onClick();
          }}
        />
      ))}
    </Box>
  ),
}));

const { cellRenders } = vi.hoisted(() => ({ cellRenders: { count: 0 } }));

vi.mock('@/[fsd]/entities/run-history/ui', () => ({
  RunHistoryTooltipCell: props => {
    cellRenders.count += 1;
    return <Box data-tooltip={props.tooltipText ?? ''}>{props.text}</Box>;
  },
}));

const theme = createTheme({
  palette: {
    background: {
      surface: { interactive: { default: '#eee' } },
      selectedItem: { default: '#dde', hover: '#ccd' },
    },
    border: { lines: '#ccc' },
    icon: { fill: { error: '#f00', warning: '#fa0', info: '#00f', successModal: '#0f0' } },
    components: {
      split: { background: { pressed: '#ddd', hover: '#ccc' } },
    },
  },
});

const CONVERSATION_ROW = { id: 42, created_at: 1786693433, duration: 12 };
const TRACKED_ROW = { ...CONVERSATION_ROW, updated_at: '2026-09-30T09:00:00Z' };

const itemTree = (item, props) => (
  <Provider store={store}>
    <ThemeProvider theme={theme}>
      <RunHistoryListItem
        item={item}
        versions={null}
        onItemSelect={vi.fn()}
        {...props}
      />
    </ThemeProvider>
  </Provider>
);

const renderItem = (item = CONVERSATION_ROW, props = {}) => render(itemTree(item, props));

const clickShare = async () => {
  screen.getByTestId('menu-item-Share link').click();
  await vi.waitFor(() => expect(copyToClipboard).toHaveBeenCalled());
};

beforeEach(() => {
  vi.clearAllMocks();
  copyToClipboard.mockResolvedValue(true);
  deleteRunHistoryItem.mockImplementation(() => ({ unwrap: () => Promise.resolve() }));
  window.history.replaceState({}, '', '/app/toolkits/all/56/index/docs/history');
});

afterEach(() => cleanup());

describe('RunHistoryListItem actions', () => {
  it('copies a project-scoped link that names the run', async () => {
    renderItem();

    await clickShare();

    expect(copyToClipboard).toHaveBeenCalledWith(
      `${window.location.origin}/app/7/toolkits/all/56/index/docs/history?history_run_id=42`,
    );
    expect(toastInfo).toHaveBeenCalledWith('The link has been copied to the clipboard.');
  });

  it('copies a conversation-scoped link even when the page was reached from a single analytics run', async () => {
    window.history.replaceState({}, '', '/app/agents/all/127/history?usage_run_id=run-x&history_run_id=9');
    renderItem();

    await clickShare();

    expect(copyToClipboard).toHaveBeenCalledWith(
      `${window.location.origin}/app/7/agents/all/127/history?history_run_id=42`,
    );
  });

  it('asks for the History tab only where a tab has to be reopened', async () => {
    renderItem(CONVERSATION_ROW, { shareOpensHistoryTab: true });

    await clickShare();

    expect(copyToClipboard).toHaveBeenCalledWith(expect.stringContaining('destTab=History'));
  });

  it('reports a clipboard the browser refused instead of failing silently', async () => {
    copyToClipboard.mockRejectedValue(new Error('Copy command failed'));

    renderItem();

    await clickShare();

    expect(toastError).toHaveBeenCalledWith('Failed to copy the link to the clipboard.');
    expect(toastInfo).not.toHaveBeenCalled();
  });

  it('offers every action on a conversation-backed run', () => {
    renderItem(CONVERSATION_ROW, { handleRestoreConversation: vi.fn(), source: 'toolkit' });

    expect(screen.getByTestId('menu-item-Share link')).toBeInTheDocument();
    expect(screen.getByTestId('menu-item-Delete')).toBeInTheDocument();
    expect(screen.getByTestId('menu-item-Restore chat')).toBeInTheDocument();
  });

  it('offers Analytics right after Restore chat when the page provides it', () => {
    const handleOpenAnalytics = vi.fn();
    renderItem(TRACKED_ROW, {
      handleRestoreConversation: vi.fn(),
      handleOpenAnalytics,
      source: 'agent',
    });

    const labels = screen.getAllByTestId(/^menu-item-/).map(node => node.dataset.testid);
    expect(labels.slice(-2)).toEqual(['menu-item-Restore chat', 'menu-item-Analytics']);

    fireEvent.click(screen.getByTestId('menu-item-Analytics'));
    expect(handleOpenAnalytics).toHaveBeenCalledWith(TRACKED_ROW.id);
  });

  it('does not offer Analytics for runs from before run-level tracking', () => {
    renderItem(CONVERSATION_ROW, {
      handleRestoreConversation: vi.fn(),
      handleOpenAnalytics: vi.fn(),
      source: 'agent',
    });

    expect(screen.queryByTestId('menu-item-Analytics')).not.toBeInTheDocument();
  });

  it('does not offer Analytics when the page does not provide it', () => {
    renderItem(CONVERSATION_ROW, { handleRestoreConversation: vi.fn(), source: 'toolkit' });

    expect(screen.queryByTestId('menu-item-Analytics')).not.toBeInTheDocument();
  });

  it('shares a run that has no conversation without offering to delete it', () => {
    renderItem({ ...CONVERSATION_ROW, id: '200_12', hasConversation: false, canShare: true });

    expect(screen.getByTestId('menu-item-Share link')).toBeInTheDocument();
    expect(screen.queryByTestId('menu-item-Delete')).not.toBeInTheDocument();
  });

  it('does not offer to delete a chat the run happened in', () => {
    renderItem(
      { ...CONVERSATION_ROW, is_chat_run: true },
      { handleRestoreConversation: vi.fn(), source: 'skill' },
    );

    expect(screen.getByTestId('menu-item-Share link')).toBeInTheDocument();
    expect(screen.getByTestId('menu-item-Restore chat')).toBeInTheDocument();
    expect(screen.queryByTestId('menu-item-Delete')).not.toBeInTheDocument();
  });

  it('tells the page which run it restores', () => {
    const handleRestoreConversation = vi.fn();
    const chatRun = { ...CONVERSATION_ROW, is_chat_run: true };
    renderItem(chatRun, { handleRestoreConversation, source: 'skill' });

    fireEvent.click(screen.getByTestId('menu-item-Restore chat'));

    expect(handleRestoreConversation).toHaveBeenCalledWith(chatRun.id, true);
  });

  it('does not open the run when cancelling deletion from its row menu', () => {
    const onItemSelect = vi.fn();
    renderItem(CONVERSATION_ROW, { onItemSelect });

    fireEvent.click(screen.getByTestId('menu-item-Delete'));
    fireEvent.click(screen.getByTestId('delete-confirm-cancel-button'));

    expect(onItemSelect).not.toHaveBeenCalled();
  });

  it('does not open the run when confirming deletion from its row menu', async () => {
    const onItemSelect = vi.fn();
    renderItem(CONVERSATION_ROW, { onItemSelect });

    fireEvent.click(screen.getByTestId('menu-item-Delete'));
    fireEvent.click(screen.getByTestId('delete-confirm-button'));

    await waitFor(() => expect(onItemSelect).toHaveBeenCalledWith(null));
    expect(onItemSelect).not.toHaveBeenCalledWith(CONVERSATION_ROW.id);
  });

  it('hides the menu entirely when no action is available', () => {
    renderItem({ ...CONVERSATION_ROW, hasConversation: false });

    expect(screen.queryByTestId('dot-menu')).not.toBeInTheDocument();
  });
});

describe('RunHistoryListItem re-rendering', () => {
  it('re-renders the row when the row itself changes', () => {
    const { rerender } = renderItem();
    const before = cellRenders.count;

    rerender(itemTree(CONVERSATION_ROW, { selectedItem: CONVERSATION_ROW.id }));

    expect(cellRenders.count).toBeGreaterThan(before);
  });

  it('leaves the row alone while the actions menu opens', () => {
    renderItem();
    const before = cellRenders.count;

    fireEvent.click(screen.getByTestId('open-menu'));

    expect(cellRenders.count).toBe(before);
  });

  it('leaves the row alone while the copied-link feedback runs', async () => {
    renderItem();
    const before = cellRenders.count;

    await clickShare();

    expect(cellRenders.count).toBe(before);
  });
});

describe('RunHistoryListItem schedule run cells', () => {
  const COLUMNS = [
    { id: 'schedule', label: 'Schedule', width: '7.5rem', render: () => 'Sched Monday digest for the squad' },
    { id: 'status', label: 'Status', width: '5.75rem', render: () => 'Awaiting approval' },
    { id: 'empty', label: 'Empty', width: '5rem', render: () => '—' },
  ];

  it('gives a cut Status or Schedule value its full text in a tooltip', () => {
    renderItem(CONVERSATION_ROW, { extraColumns: COLUMNS });

    expect(screen.getByText('Awaiting approval')).toHaveAttribute('data-tooltip', 'Awaiting approval');
    expect(screen.getByText('Sched Monday digest for the squad')).toHaveAttribute(
      'data-tooltip',
      'Sched Monday digest for the squad',
    );
    expect(screen.getByText('—')).toHaveAttribute('data-tooltip', '');
  });
});

describe('RunHistoryListItem keyboard access', () => {
  it('keeps the row a plain container, so its link and actions are not nested in a button', () => {
    renderItem();

    const row = screen.getByTestId('run-history-list-item');

    expect(row).not.toHaveAttribute('role');
    expect(row).not.toHaveAttribute('tabindex');
    expect(row).not.toHaveAttribute('aria-label');
  });

  it('puts one native button, named for the run date, in the row', () => {
    renderItem();

    const openButton = screen.getByRole('button', { name: /^Open run .+/ });

    expect(openButton.tagName).toBe('BUTTON');
    expect(openButton.getAttribute('aria-label')).not.toContain('undefined');
    expect(openButton).toHaveAttribute('data-run-id', String(CONVERSATION_ROW.id));
    expect(screen.getByTestId('run-history-list-item')).toContainElement(openButton);
  });

  it('opens the run when the button is activated, whether by Enter, Space or a click', () => {
    const onItemSelect = vi.fn();
    renderItem(CONVERSATION_ROW, { onItemSelect });

    // A native button turns Enter and Space into a click, which bubbles to the row
    fireEvent.click(screen.getByRole('button', { name: /^Open run / }));

    expect(onItemSelect).toHaveBeenCalledTimes(1);
    expect(onItemSelect).toHaveBeenCalledWith(CONVERSATION_ROW.id);
  });

  it('still opens the run when any other part of the row is clicked', () => {
    const onItemSelect = vi.fn();
    renderItem(CONVERSATION_ROW, { onItemSelect });

    fireEvent.click(screen.getByTestId('run-history-list-item'));

    expect(onItemSelect).toHaveBeenCalledWith(CONVERSATION_ROW.id);
  });

  it('gives a loading placeholder row no button and no focus stop', () => {
    const { container } = renderItem(undefined, { useMock: true });

    expect(container.querySelector('[role="button"], button, [tabindex]')).toBeNull();
  });
});
