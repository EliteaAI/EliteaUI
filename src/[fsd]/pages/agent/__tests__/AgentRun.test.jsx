// @vitest-environment jsdom
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, render } from '@testing-library/react';

import AgentRun from '../AgentRun';

const mocks = vi.hoisted(() => ({
  runPage: { current: null },
  runPageArgs: { current: null },
  runViewProps: { current: null },
  chatProps: { current: null },
  layoutProps: { current: null },
  analyticsArgs: { current: null },
  restoreArgs: { current: null },
  decisionArgs: { current: null },
}));

vi.mock('@/[fsd]/entities/run-history', () => ({
  toExecutionTypeRow: row => row,
  useRunPage: args => {
    mocks.runPageArgs.current = args;
    return mocks.runPage.current;
  },
  useRunAnalyticsLink: args => {
    mocks.analyticsArgs.current = args;
    return 'analytics-handler';
  },
  RunHistoryRunView: props => {
    mocks.runViewProps.current = props;
    return <div data-testid="run-view">{props.detail}</div>;
  },
  RunHistoryChat: props => {
    mocks.chatProps.current = props;
    return null;
  },
}));
vi.mock('@/[fsd]/features/chat', () => ({ ChatMessageList: () => null }));
vi.mock('@/[fsd]/features/schedule', () => ({
  useRunHistoryDecision: args => {
    mocks.decisionArgs.current = args;
    return { onHitlResume: 'resume', hitlNote: 'note' };
  },
}));
vi.mock('@/[fsd]/features/toolkits', () => ({ ToolkitsHelpers: { prettifyToolkitConversation: vi.fn() } }));
vi.mock('@/[fsd]/widgets/run-history-page', () => ({
  RunHistoryPageLayout: props => {
    mocks.layoutProps.current = props;
    return <div>{props.children}</div>;
  },
  useRunRestore: args => {
    mocks.restoreArgs.current = args;
    return 'restore-handler';
  },
}));

const ROW = { id: 1234, created_at: '2026-08-01T10:00:00' };

const renderPage = (props = {}) =>
  render(
    <MemoryRouter initialEntries={['/agents/all/7/history/1234']}>
      <Routes>
        <Route
          path="/agents/:tab/:agentId/history/:runId"
          element={<AgentRun {...props} />}
        />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  mocks.runPage.current = {
    conversationId: 1234,
    row: ROW,
    currentLabel: 'THE DATE',
    runViewProps: { openRunIndex: 0, totalRuns: 2 },
  };
});

afterEach(() => cleanup());

describe('AgentRun', () => {
  it('asks for the agent the page is under, and names the crumb after the run', () => {
    renderPage();

    expect(mocks.runPageArgs.current.entity).toEqual({ source: 'agent', entityId: '7' });
    expect(mocks.layoutProps.current.currentLabel).toBe('THE DATE');
  });

  it('hands the run view the run, its handlers and the chat of the run', () => {
    renderPage();

    expect(mocks.runViewProps.current).toMatchObject({
      openRunIndex: 0,
      totalRuns: 2,
      source: 'agent',
      handleRestoreConversation: 'restore-handler',
      handleOpenAnalytics: 'analytics-handler',
    });
    expect(mocks.chatProps.current).toMatchObject({
      selectedHistoryItem: 1234,
      onHitlResume: 'resume',
      hitlNote: 'note',
    });
  });

  it('lets the decision follow the row of the open run', () => {
    renderPage();

    expect(mocks.decisionArgs.current).toEqual({ row: ROW });
  });

  it('serves a pipeline from the pipeline routes', () => {
    renderPage({ isPipeline: true });

    expect(mocks.runPageArgs.current.entity.source).toBe('pipeline');
    expect(mocks.restoreArgs.current.detailRoute).toBe('/pipelines/:tab/:agentId');
    expect(mocks.analyticsArgs.current.analyticsRoute).toBe('/pipelines/:tab/:agentId/history/analytics');
  });

  it('serves an agent from the agent routes', () => {
    renderPage();

    expect(mocks.restoreArgs.current.detailRoute).toBe('/agents/:tab/:agentId');
    expect(mocks.analyticsArgs.current.analyticsRoute).toBe('/agents/:tab/:agentId/history/analytics');
  });
});
