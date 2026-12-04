// @vitest-environment jsdom
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import ToolkitRun from '../ToolkitRun';

const mocks = vi.hoisted(() => ({
  row: { current: null },
  runPageArgs: { current: null },
  runViewProps: { current: null },
  indexRunsArgs: { current: null },
  decoratorArgs: { current: null },
}));

vi.mock('@/[fsd]/entities/run-history', () => ({
  useRunPage: args => {
    mocks.runPageArgs.current = args;
    return {
      conversationId: 1234,
      row: mocks.row.current,
      isConversation: typeof mocks.row.current?.id === 'number',
      currentLabel: 'THE DATE',
      runViewProps: {},
    };
  },
  RunHistoryRunView: props => {
    mocks.runViewProps.current = props;
    return <div data-testid="run-view">{props.detail}</div>;
  },
  RunHistoryChat: () => <div data-testid="chat" />,
}));
vi.mock('@/[fsd]/features/chat', () => ({ ChatMessageList: () => null }));
vi.mock('@/[fsd]/features/schedule', () => ({
  useRunHistoryDecision: () => ({ onHitlResume: undefined, hitlNote: null }),
}));
vi.mock('@/[fsd]/features/toolkits', () => ({ ToolkitsHelpers: { prettifyToolkitConversation: vi.fn() } }));
vi.mock('@/[fsd]/features/toolkits/indexes/lib/hooks', () => ({
  useToolkitIndexRuns: args => {
    mocks.indexRunsArgs.current = args;
    return { indexRunRows: ['index-row'], indexRunLookup: 'lookup', isIndexRunsLoading: false };
  },
  useToolkitRunDecorator: args => {
    mocks.decoratorArgs.current = args;
    return 'decorate';
  },
}));
vi.mock('@/[fsd]/features/toolkits/indexes/ui', () => ({
  IndexRunDetail: () => <div data-testid="index-detail" />,
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 2 }));
vi.mock('@/[fsd]/shared/ui/markdown', () => ({ UntrustedMarkdownBoundary: ({ children }) => children }));
vi.mock('@/[fsd]/widgets/run-history-page', () => ({
  RunHistoryPageLayout: ({ children }) => <div>{children}</div>,
}));

const renderPage = (path, route) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path={route}
          element={<ToolkitRun />}
        />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  mocks.row.current = { id: 1234 };
});

afterEach(() => cleanup());

describe('ToolkitRun', () => {
  it('asks for the toolkit, with its index runs as the extra rows', () => {
    renderPage('/toolkits/all/5/history/1234', '/toolkits/:tab/:toolkitId/history/:runId');

    expect(mocks.indexRunsArgs.current).toMatchObject({ toolkitId: '5', skip: false });
    expect(mocks.runPageArgs.current).toMatchObject({
      entity: { source: 'toolkit', entityId: '5' },
      decorateRow: 'decorate',
      additionalRows: ['index-row'],
    });
    expect(mocks.runViewProps.current.source).toBe('toolkit');
  });

  it('serves an MCP without reading index runs', () => {
    renderPage('/mcps/all/8/history/1234', '/mcps/:tab/:mcpId/history/:runId');

    expect(mocks.indexRunsArgs.current).toMatchObject({ toolkitId: '8', skip: true });
    expect(mocks.decoratorArgs.current.isMCP).toBe(true);
    expect(mocks.runPageArgs.current.entity).toEqual({ source: 'mcp', entityId: '8' });
  });

  it('shows the chat of a conversation run', () => {
    renderPage('/toolkits/all/5/history/1234', '/toolkits/:tab/:toolkitId/history/:runId');

    expect(screen.getByTestId('chat')).toBeInTheDocument();
    expect(screen.queryByTestId('index-detail')).not.toBeInTheDocument();
  });

  it('shows the detail of an index run instead of a chat', () => {
    mocks.row.current = { id: 'index-run:docs:1', entry: { state: 'success' } };

    renderPage('/toolkits/all/5/history/index-run%3Adocs%3A1', '/toolkits/:tab/:toolkitId/history/:runId');

    expect(screen.getByTestId('index-detail')).toBeInTheDocument();
    expect(screen.queryByTestId('chat')).not.toBeInTheDocument();
  });

  it('shows nothing in the body until the run is known', () => {
    mocks.row.current = null;

    renderPage('/toolkits/all/5/history/index-run%3Adocs%3A1', '/toolkits/:tab/:toolkitId/history/:runId');

    expect(screen.queryByTestId('chat')).not.toBeInTheDocument();
    expect(screen.queryByTestId('index-detail')).not.toBeInTheDocument();
  });
});
