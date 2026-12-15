// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import AnalyticsAgents from '../lists/AnalyticsAgents';
import AnalyticsChats from '../lists/AnalyticsChats';
import AnalyticsHealth from '../lists/AnalyticsHealth';
import AnalyticsSkills from '../lists/AnalyticsSkills';
import AnalyticsTools from '../lists/AnalyticsTools';
import AnalyticsUsers from '../lists/AnalyticsUsers';
import { currentPeriod, previousPeriod } from './_fixtures';

const hooks = vi.hoisted(() => ({
  useAnalyticsAgentsList: vi.fn(),
  useAnalyticsToolsList: vi.fn(),
  useAnalyticsHealth: vi.fn(),
  useAnalyticsSkillsList: vi.fn(),
  useAnalyticsChatsList: vi.fn(),
  useAnalyticsUsersList: vi.fn(),
}));

vi.mock('@/[fsd]/features/settings/lib/hooks', async importOriginal => ({
  ...(await importOriginal()),
  ...hooks,
}));

vi.mock('recharts', async importOriginal => {
  const actual = await importOriginal();
  return { ...actual, ResponsiveContainer: ({ children }) => <div>{children}</div> };
});

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const renderIn = (mode, ui) =>
  render(
    <MemoryRouter>
      <ThemeProvider theme={createTheme(getDesignTokens(mode))}>{ui}</ThemeProvider>
    </MemoryRouter>,
  );

const row = (name, extra = {}) => ({
  key: name,
  id: name,
  name,
  kind: 'agent',
  runs: 10,
  failed: 0,
  users: 2,
  ms: 1500,
  cost: 1,
  costParts: [0.4, 0.3, 0.2, 0.1],
  tokens: 1000,
  tokenParts: [400, 300, 200, 100],
  ...extra,
});

const range = { from: new Date('2026-03-08T00:00:00'), to: new Date('2026-03-14T23:59:59') };
const commonProps = () => ({
  projectId: 1,
  range,
  period: { current: currentPeriod, previous: previousPeriod },
  compare: true,
  days: 7,
  getHref: r => `?tab=agents&id=${r.id}`,
  onOpen: vi.fn(),
});

describe.each(['dark', 'light'])('Analytics list tabs (%s theme)', mode => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  describe('Agents & Pipelines', () => {
    const agents = {
      current: [row('Alpha', { runs: 30, failed: 6 }), row('Beta', { runs: 10, kind: 'pipeline' })],
      before: [row('Alpha', { runs: 20 })],
    };
    const tools = { current: [{ ...row('alpha', { runs: 5 }) }], before: [] };

    beforeEach(() => {
      hooks.useAnalyticsAgentsList.mockReturnValue({ data: { rows: agents, tools }, isError: false });
    });

    it('adds the uses by the switch: all, own runs, or inside other agents', () => {
      renderIn(mode, <AnalyticsAgents {...commonProps()} />);
      const tile = screen.getByTestId('analytics-tile-uses');
      // 30 + 10 own runs, 5 more as a tool of another agent
      expect(within(tile).getByText('45')).toBeInTheDocument();

      fireEvent.click(within(tile).getByRole('button', { name: 'Runs' }));
      expect(within(tile).getByText('40')).toBeInTheDocument();
      fireEvent.click(within(tile).getByRole('button', { name: /In agents/ }));
      expect(within(tile).getByText('5')).toBeInTheDocument();
    });

    it('shows the failure share of all runs and says how many failed', () => {
      renderIn(mode, <AnalyticsAgents {...commonProps()} />);
      expect(screen.getByTestId('analytics-tile-failed')).toHaveTextContent('15%');
      expect(screen.getByTestId('analytics-tile-failed')).toHaveTextContent('6 of 40');
    });

    it('lists the agents by runs, the most active first, and opens one by its row', () => {
      const props = commonProps();
      renderIn(mode, <AnalyticsAgents {...props} />);
      const rows = screen.getAllByTestId('analytics-list-agents-row');
      expect(rows.map(r => r.getAttribute('data-entity-id'))).toEqual(['Alpha', 'Beta']);
      fireEvent.click(rows[1]);
      expect(props.onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 'Beta' }));
    });

    it('turns a failure share of a tenth and more red in the table', () => {
      const { errorStrong } = createTheme(getDesignTokens(mode)).palette.text;
      renderIn(mode, <AnalyticsAgents {...commonProps()} />);
      const [first] = screen.getAllByTestId('analytics-list-agents-row');
      expect(within(first).getByText('6')).toHaveStyle({ color: errorStrong });
    });

    it('filters the table by the name typed', () => {
      renderIn(mode, <AnalyticsAgents {...commonProps()} />);
      fireEvent.change(screen.getByTestId('analytics-list-agents-search'), { target: { value: 'bet' } });
      expect(screen.getAllByTestId('analytics-list-agents-row')).toHaveLength(1);
      fireEvent.change(screen.getByTestId('analytics-list-agents-search'), { target: { value: 'zzz' } });
      expect(screen.getByText('Nothing matches “zzz”.')).toBeInTheDocument();
    });

    it('shows only a spinner while the answers are not all here', () => {
      hooks.useAnalyticsAgentsList.mockReturnValue({ data: null, isError: false });
      renderIn(mode, <AnalyticsAgents {...commonProps()} />);
      expect(screen.getByTestId('analytics-list-loading')).toBeInTheDocument();
      expect(screen.queryByTestId('analytics-list-agents')).not.toBeInTheDocument();
    });

    it('says an answer failed instead of showing zeros', () => {
      hooks.useAnalyticsAgentsList.mockReturnValue({ data: null, isError: true });
      renderIn(mode, <AnalyticsAgents {...commonProps()} />);
      expect(screen.getByTestId('analytics-list-error')).toHaveTextContent('Failed to load analytics data.');
    });

    it('shows no change line when the period before is not compared', () => {
      renderIn(
        mode,
        <AnalyticsAgents
          {...commonProps()}
          compare={false}
        />,
      );
      expect(screen.getByTestId('analytics-tile-uses')).not.toHaveTextContent('vs');
    });
  });

  describe('Tools', () => {
    it('marks a tool slower than twenty seconds and gives a tool that is an agent its type', () => {
      hooks.useAnalyticsToolsList.mockReturnValue({
        data: {
          rows: {
            current: [row('index_data', { ms: 25000 }), row('Helper', { ms: 100 })],
            before: [],
          },
          agents: [row('helper', { kind: 'pipeline' })],
        },
        isError: false,
      });
      const { errorStrong } = createTheme(getDesignTokens(mode)).palette.text;
      renderIn(
        mode,
        <AnalyticsTools
          {...commonProps()}
          compare={false}
        />,
      );
      const rows = screen.getAllByTestId('analytics-list-tools-row');
      const slow = within(rows.find(r => r.getAttribute('data-entity-id') === 'index_data')).getByText(
        '25.0 s',
      );
      expect(slow).not.toHaveStyle({ color: errorStrong });
      expect(
        within(rows.find(r => r.getAttribute('data-entity-id') === 'Helper')).getByRole('img'),
      ).toHaveAttribute('aria-label', 'Pipeline');
    });
  });

  describe('Skills', () => {
    it('shows a skill that only ran inside agents with no spent and no time of its own', () => {
      hooks.useAnalyticsSkillsList.mockReturnValue({
        data: { rows: { current: [row('pdf', { runs: 0, inAgents: 4, cost: 0, ms: 0 })], before: null } },
        isError: false,
      });
      renderIn(
        mode,
        <AnalyticsSkills
          {...commonProps()}
          compare={false}
        />,
      );
      const [skill] = screen.getAllByTestId('analytics-list-skills-row');
      expect(within(skill).getAllByText('—').length).toBeGreaterThanOrEqual(2);
      expect(screen.getByTestId('analytics-tile-uses')).toHaveTextContent('4');
    });
  });

  describe('Chats', () => {
    const summary = (extra = {}) => ({
      chats: 15,
      responses: 120,
      users: 8,
      failed: 3,
      cost: 12,
      tokens: 50000,
      perChat: 0.8,
      perResponse: 0.1,
      projectShare: 0.12,
      answers: [
        { type: 'model', responses: 90, tokens: 35000, cost: 8 },
        { type: 'agent', responses: 30, tokens: 15000, cost: 4 },
      ],
      daily: [],
      ...extra,
    });

    it('counts chats or responses by the switch and shows who answers', () => {
      hooks.useAnalyticsChatsList.mockReturnValue({
        data: {
          rows: { current: [row('Talk', { owner: 'a@b.c', chatId: 5 })], before: null },
          summary: { current: summary(), before: null },
        },
        isError: false,
      });
      renderIn(
        mode,
        <AnalyticsChats
          {...commonProps()}
          compare={false}
        />,
      );
      const tile = screen.getByTestId('analytics-tile-chats');
      expect(within(tile).getByText('15')).toBeInTheDocument();
      fireEvent.click(within(tile).getByRole('button', { name: 'Responses' }));
      expect(within(tile).getByText('120')).toBeInTheDocument();
      expect(screen.getByTestId('analytics-chat-answers')).toHaveTextContent('Direct model');
      expect(screen.getByRole('link', { name: 'Open chat in a new tab' })).toHaveAttribute('href', '/chat/5');
    });
  });

  describe('Users', () => {
    it('shows the team numbers and who was active, and hides the role filter in a personal project', () => {
      hooks.useAnalyticsUsersList.mockReturnValue({
        data: {
          rows: { current: [row('Ada', { llm: 9, events: 20, failed: 2 })], before: null },
          activity: [['2026-03-09', '2026-03-09', 3, 3]],
          activityBefore: null,
          roles: ['Admin', 'Viewer'],
        },
        isError: false,
      });
      const { unmount } = renderIn(
        mode,
        <AnalyticsUsers
          {...commonProps()}
          compare={false}
        />,
      );
      // the fixture's period: 4 of 10 members were active, 3 of them used AI
      const tile = screen.getByTestId('analytics-tile-users');
      expect(tile).toHaveTextContent('4of 10');
      fireEvent.click(within(tile).getByRole('button', { name: 'Used AI' }));
      expect(tile).toHaveTextContent('3of 10');
      expect(screen.getByTestId('analytics-tile-failed')).toHaveTextContent('2 of 20 model and tool calls');
      expect(screen.getByTestId('analytics-users-role-select')).toBeInTheDocument();
      unmount();

      renderIn(
        mode,
        <AnalyticsUsers
          {...commonProps()}
          compare={false}
          isPersonalProject
        />,
      );
      expect(screen.queryByTestId('analytics-users-role-select')).not.toBeInTheDocument();
    });
  });

  describe('Health', () => {
    it('lists the worst agents and tools and filters them', () => {
      hooks.useAnalyticsHealth.mockReturnValue({
        data: {
          current: { llm: [100, 10, 900], tool: [50, 5, 100], api: [0, 0, 0] },
          before: { llm: [100, 20, 900] },
          agents: [row('Alpha', { failed: 3 })],
          tools: [row('index_data', { failed: 9 })],
        },
        isError: false,
      });
      renderIn(mode, <AnalyticsHealth {...commonProps()} />);

      expect(screen.getByTestId('analytics-tile-health-llm')).toHaveTextContent('10%');
      expect(screen.getByTestId('analytics-tile-health-llm')).toHaveTextContent('from 20%');
      // the type with no calls is not listed
      expect(screen.queryByTestId('analytics-failure-type-api')).not.toBeInTheDocument();
      expect(screen.getByTestId('analytics-failure-type-llm')).toHaveTextContent('Model calls10%100');

      const worst = () =>
        screen.getAllByTestId('analytics-list-worst-row').map(r => r.getAttribute('data-entity-id'));
      expect(worst()).toEqual(['index_data', 'Alpha']);
      fireEvent.click(screen.getByRole('button', { name: 'Agents' }));
      expect(worst()).toEqual(['Alpha']);
    });

    it('opens a failing tool in the tools tab, not the agents tab', () => {
      hooks.useAnalyticsHealth.mockReturnValue({
        data: {
          current: { llm: [10, 1, 1] },
          before: null,
          agents: [],
          tools: [row('index_data', { failed: 2 })],
        },
        isError: false,
      });
      const props = commonProps();
      renderIn(mode, <AnalyticsHealth {...props} />);
      fireEvent.click(screen.getByTestId('analytics-list-worst-row'));
      expect(props.onOpen).toHaveBeenCalledWith(expect.objectContaining({ tab: 'tools', id: 'index_data' }));
    });
  });
});
