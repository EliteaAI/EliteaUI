// @vitest-environment jsdom
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, render } from '@testing-library/react';

import SkillRun from '../SkillRun';

const mocks = vi.hoisted(() => ({
  runPageArgs: { current: null },
  runViewProps: { current: null },
  layoutProps: { current: null },
  analyticsArgs: { current: null },
}));

vi.mock('@/[fsd]/entities/run-history', () => ({
  useRunPage: args => {
    mocks.runPageArgs.current = args;
    return { conversationId: 55, row: { id: 55 }, currentLabel: 'THE DATE', runViewProps: {} };
  },
  useRunAnalyticsLink: args => {
    mocks.analyticsArgs.current = args;
    return 'analytics-handler';
  },
  RunHistoryRunView: props => {
    mocks.runViewProps.current = props;
    return null;
  },
  RunHistoryChat: () => null,
}));
vi.mock('@/[fsd]/features/chat', () => ({ ChatMessageList: () => null }));
vi.mock('@/[fsd]/features/schedule', () => ({
  useRunHistoryDecision: () => ({ onHitlResume: undefined, hitlNote: null }),
}));
vi.mock('@/[fsd]/widgets/run-history-page', () => ({
  RunHistoryPageLayout: props => {
    mocks.layoutProps.current = props;
    return <div>{props.children}</div>;
  },
}));
vi.mock('@/[fsd]/widgets/skill-run-history', () => ({
  useSkillHistoryEntity: () => ({ skillId: '9', skill: { name: 'My skill' }, entityProjectId: 4 }),
  useSkillRunActions: () => ({ decorateRow: 'decorate', restoreConversation: 'restore-handler' }),
}));

const renderPage = (path, route, props = {}) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path={route}
          element={<SkillRun {...props} />}
        />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  mocks.runPageArgs.current = null;
});

afterEach(() => cleanup());

describe('SkillRun', () => {
  it('asks for the skill, in the project that owns it, and names the page after the skill and the run', () => {
    renderPage('/skills/all/9/history/55', '/skills/:tab/:skillId/history/:runId');

    expect(mocks.runPageArgs.current).toEqual({
      entity: { source: 'skill', entityId: '9', entityProjectId: 4 },
      decorateRow: 'decorate',
    });
    expect(mocks.layoutProps.current).toMatchObject({ entityName: 'My skill', currentLabel: 'THE DATE' });
  });

  it('hands the run view the skill handlers', () => {
    renderPage('/skills/all/9/history/55', '/skills/:tab/:skillId/history/:runId');

    expect(mocks.runViewProps.current).toMatchObject({
      source: 'skill',
      handleRestoreConversation: 'restore-handler',
      handleOpenAnalytics: 'analytics-handler',
    });
  });

  it('opens analytics from the skill routes', () => {
    renderPage('/skills/all/9/history/55', '/skills/:tab/:skillId/history/:runId');

    expect(mocks.analyticsArgs.current.analyticsRoute).toBe('/skills/:tab/:skillId/history/analytics');
  });

  it('opens analytics from the catalog routes for a catalog skill', () => {
    renderPage('/skills/catalog/9/history/55', '/skills/catalog/:skillId/history/:runId', {
      isCatalogSkill: true,
    });

    expect(mocks.analyticsArgs.current.analyticsRoute).toBe('/skills/catalog/:skillId/history/analytics');
  });
});
