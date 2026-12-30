// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import AnalyticsEntityCard from '../card/AnalyticsEntityCard';

const hooks = vi.hoisted(() => ({ useAnalyticsEntityCard: vi.fn(), useAnalyticsRunPage: vi.fn() }));

vi.mock('@/[fsd]/features/settings/lib/hooks', async importOriginal => ({
  ...(await importOriginal()),
  ...hooks,
}));

// AppLink reads the active project from the store to prefix the href of a link that opens in a new tab
vi.mock('react-redux', async importOriginal => ({
  ...(await importOriginal()),
  useSelector: select => select({ settings: { project: { id: 1 } } }),
}));

vi.mock('@/[fsd]/shared/lib/hooks', async importOriginal => ({
  ...(await importOriginal()),
  useSelectedProjectName: () => 'Project',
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

const daily = [
  { date: '2026-03-10', runs: 3, failed: 1, inAgents: 1, llm: 4, toolCalls: 1, agentRuns: 1 },
  { date: '2026-03-12', runs: 5, failed: 0, inAgents: 2, llm: 6, toolCalls: 2, agentRuns: 2 },
];

const base = {
  deleted: false,
  runs: 8,
  failed: 2,
  users: 2,
  ms: 1200,
  cost: 1.5,
  costParts: [0.6, 0.5, 0.3, 0.1],
  tokens: 1000,
  tokenParts: [400, 300, 200, 100],
  daily,
};

const people = [{ key: '7', id: '7', name: 'Ann', runs: 6, failed: 1, ms: 900, calls: 6 }];

const cards = {
  agents: {
    ...base,
    id: '562',
    name: 'Test Architect',
    kind: 'agent',
    evaluation: { runs: 0, tokens: 0 },
    models: [{ key: 'gpt', name: 'GPT-4o', runs: 8, calls: 12, tokens: 1000, cost: 1.5 }],
    tools: [{ key: 'search', id: 'search', name: 'search', calls: 10 }],
    skills: [],
    people,
    versions: [{ key: '9', name: 'latest', runs: 8, tokens: 1000, cost: 1.5 }],
    sources: [],
  },
  skills: {
    ...base,
    id: '406-119',
    name: 'Review skill',
    body: 300,
    models: [{ key: 'gpt', name: 'GPT-4o', runs: 8, calls: 12, tokens: 1000, cost: 1.5 }],
    people,
    agents: [{ key: '1', id: '1', name: 'Reviewer', kind: 'agent', uses: 3, runs: 3, last: null }],
    versions: [],
    triggers: [],
    how: [],
    recent: [],
  },
  tools: {
    ...base,
    id: 'search',
    name: 'search',
    people,
    agents: [{ key: '1', id: '1', name: 'Reviewer', calls: 4 }],
  },
  users: {
    id: '25',
    name: 'Marco Rossi',
    deleted: false,
    llm: 1829,
    toolCalls: 10,
    agentRuns: 3,
    events: 1842,
    days: 9,
    failed: 62,
    cost: 1.92,
    tokens: 5000,
    daily,
    agents: [{ key: '1', id: '1', name: 'Reviewer', runs: 3 }],
    models: [{ key: 'gpt', name: 'GPT-4o', calls: 7 }],
    tools: [{ key: 'search', id: 'search', name: 'search', calls: 10 }],
  },
};

const run = (id, extra = {}) => ({
  key: id,
  id,
  started: '2026-03-12T14:30:00',
  user: 'Ann',
  models: ['GPT-4o', 'Claude'],
  tokens: 120,
  cost: 0.2,
  failed: false,
  ...extra,
});

const result = (tab, extra = {}) => ({
  card: cards[tab],
  before: null,
  runs: tab === 'agents' ? [run('r1'), run('r2', { failed: true })] : [],
  runsTruncated: false,
  runsTotal: 2,
  callers: [],
  inside: 0,
  insideBefore: 0,
  isNotFound: false,
  isError: false,
  ...extra,
});

const RUN_PAGE = {
  durationMs: 168000,
  modelCalls: 4,
  toolCalls: 3,
  errors: 1,
  costParts: [3, 1, 0, 0],
  models: [
    { key: 'a', name: 'GPT-4o', cost: 3, tokens: 100, calls: 3, failed: 1 },
    { key: 'b', name: 'Claude', cost: 1, tokens: 50, calls: 1, failed: 0 },
  ],
  tools: [{ key: 'search', name: 'search', calls: 3, failed: 0 }],
  subAgents: [{ key: 'agent|9', name: 'Helper agent', calls: 2 }],
};

const range = { from: new Date('2026-03-08T00:00:00'), to: new Date('2026-03-14T23:59:59') };
const renderCard = (mode, tab, props = {}, url = '/') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <ThemeProvider theme={createTheme(getDesignTokens(mode))}>
        <AnalyticsEntityCard
          tab={tab}
          id={cards[tab].id}
          projectId={1}
          range={range}
          compare={false}
          days={7}
          backHref={`?tab=${tab}`}
          getHref={target => `?tab=${target.tab}&id=${target.id}`}
          {...props}
        />
      </ThemeProvider>
    </MemoryRouter>,
  );

describe.each(['dark', 'light'])('Analytics entity cards (%s theme)', mode => {
  beforeEach(() => {
    vi.clearAllMocks();
    hooks.useAnalyticsEntityCard.mockImplementation(({ tab }) => result(tab));
    hooks.useAnalyticsRunPage.mockReturnValue({
      page: RUN_PAGE,
      isMissing: false,
      isLoading: false,
      isError: false,
    });
  });
  afterEach(() => cleanup());

  it('asks for the card of the chosen row', () => {
    renderCard(mode, 'tools');
    expect(hooks.useAnalyticsEntityCard).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 1, tab: 'tools', id: 'search' }),
    );
  });

  describe('agent', () => {
    it('shows the way back, the name, the kind and the way into the agent', () => {
      renderCard(mode, 'agents');
      expect(screen.getByTestId('analytics-card-agents-header-back')).toHaveAttribute('href', '/?tab=agents');
      expect(screen.getByRole('heading', { name: 'Test Architect' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Open agent in a new tab' })).toHaveAttribute(
        'href',
        '/agents/all/562?viewMode=owner',
      );
    });

    it('opens a pipeline in the pipelines page', () => {
      hooks.useAnalyticsEntityCard.mockReturnValue(
        result('agents', { card: { ...cards.agents, kind: 'pipeline' } }),
      );
      renderCard(mode, 'agents');
      expect(screen.getByRole('link', { name: 'Open pipeline in a new tab' })).toHaveAttribute(
        'href',
        '/pipelines/all/562?viewMode=owner',
      );
    });

    it('shows the uses, the failed runs with their share and the spent', () => {
      renderCard(mode, 'agents');
      expect(screen.getByTestId('analytics-tile-uses')).toHaveTextContent('8');
      expect(screen.getByTestId('analytics-tile-failed')).toHaveTextContent('25%');
      expect(screen.getByTestId('analytics-tile-failed')).toHaveTextContent('2 of 8');
      expect(screen.getByTestId('analytics-tile-spent')).toHaveTextContent('$1.50');
    });

    it('adds the calls inside other agents to the uses and lets the tile show one part', () => {
      hooks.useAnalyticsEntityCard.mockReturnValue(result('agents', { inside: 5 }));
      renderCard(mode, 'agents');
      const tile = screen.getByTestId('analytics-tile-uses');
      expect(tile).toHaveTextContent('13');
      fireEvent.click(within(tile).getByRole('button', { name: 'In agents & chats' }));
      expect(tile).toHaveTextContent('5');
    });

    it('switches the Breakdown between models, tools, users and versions', () => {
      renderCard(mode, 'agents');
      const breakdown = screen.getByTestId('analytics-card-breakdown');
      expect(within(breakdown).getByText('GPT-4o')).toBeInTheDocument();
      fireEvent.click(within(breakdown).getByRole('button', { name: 'Tools' }));
      expect(within(breakdown).getByText('search')).toBeInTheDocument();
      fireEvent.click(within(breakdown).getByRole('button', { name: 'Users' }));
      expect(within(breakdown).getByRole('link', { name: 'Ann' })).toHaveAttribute(
        'href',
        '/?tab=users&id=7',
      );
      fireEvent.click(within(breakdown).getByRole('button', { name: 'Versions' }));
      expect(within(breakdown).getByText('latest')).toBeInTheDocument();
    });

    it('lists tokens and cost by part with the total', () => {
      renderCard(mode, 'agents');
      const table = screen.getByTestId('analytics-card-parts');
      ['Input', 'Output', 'Cache read', 'Cache write', 'Total'].forEach(name =>
        expect(within(table).getByText(name)).toBeInTheDocument(),
      );
    });

    it('lists the runs with “+1” for a second model and the status', () => {
      renderCard(mode, 'agents');
      const table = screen.getByTestId('analytics-card-runs-table');
      expect(within(table).getAllByText('GPT-4o +1')).toHaveLength(2);
      expect(within(table).getByText('Failed')).toBeInTheDocument();
      expect(within(table).getByText('Success')).toBeInTheDocument();
    });

    describe('a run unfolded under its row', () => {
      const openRow = () => fireEvent.click(screen.getAllByTestId('analytics-card-run-row')[0]);

      it('keeps the runs folded until a row is clicked', () => {
        renderCard(mode, 'agents');

        expect(screen.queryByTestId('analytics-run-box')).not.toBeInTheDocument();
        expect(hooks.useAnalyticsRunPage).not.toHaveBeenCalled();
      });

      it('unfolds the run with its facts, parts, models, tools and the agents it called', () => {
        renderCard(mode, 'agents');
        openRow();

        const box = screen.getByTestId('analytics-run-box');
        ['Duration', '2 min 48 s', 'Model calls', 'Tool calls', 'Failed calls'].forEach(text =>
          expect(within(box).getByText(text)).toBeInTheDocument(),
        );
        expect(within(screen.getByTestId('analytics-run-box-parts')).getByText('Input')).toBeInTheDocument();
        expect(within(box).getByTestId('analytics-run-box-Models')).toHaveTextContent('GPT-4o');
        expect(within(box).getByTestId('analytics-run-box-Tools')).toHaveTextContent('search');
        expect(within(box).getByTestId('analytics-run-box-Agents it called')).toHaveTextContent(
          'Helper agent',
        );
      });

      it('reads the usage of that run only', () => {
        renderCard(mode, 'agents');
        openRow();

        expect(hooks.useAnalyticsRunPage).toHaveBeenLastCalledWith({
          projectId: 1,
          queryArgs: { runId: expect.stringMatching(/^r[12]$/) },
        });
      });

      it('opens the run named in the address, and folds it with a second click', () => {
        renderCard(mode, 'agents', {}, '/?run=r2');

        expect(screen.getByTestId('analytics-run-box')).toBeInTheDocument();

        fireEvent.click(screen.getAllByTestId('analytics-card-run-row')[1]);
        expect(screen.queryByTestId('analytics-run-box')).not.toBeInTheDocument();
      });

      it('links «Open run» to the page of the run', () => {
        hooks.useAnalyticsEntityCard.mockImplementation(({ tab }) =>
          result(tab, { runs: [run('r1', { rootProjectId: 1, conversationId: 55 })] }),
        );
        renderCard(mode, 'agents');
        openRow();

        expect(screen.getByTestId('analytics-run-box-open')).toHaveAttribute(
          'href',
          expect.stringContaining('usage_run_id=r1'),
        );
        expect(screen.getByTestId('analytics-run-box-open')).toHaveAttribute(
          'href',
          expect.stringContaining('history_run_id=55'),
        );
      });

      it('opens «Open run» in a new tab, keeping the card as it is', () => {
        hooks.useAnalyticsEntityCard.mockImplementation(({ tab }) =>
          result(tab, { runs: [run('r1', { rootProjectId: 1, conversationId: 55 })] }),
        );
        renderCard(mode, 'agents');
        openRow();

        const link = screen.getByTestId('analytics-run-box-open');
        expect(link).toHaveAttribute('target', '_blank');
        expect(link).toHaveAttribute('rel', 'noopener noreferrer');
        // the new tab has no project of its own, so the link carries the active one
        expect(link.getAttribute('href')).toMatch(/^\/1\//);
      });

      it('says so when the run left no usage', () => {
        hooks.useAnalyticsRunPage.mockReturnValue({
          page: null,
          isMissing: true,
          isLoading: false,
          isError: false,
        });
        renderCard(mode, 'agents');
        openRow();

        expect(screen.getByTestId('analytics-run-box-none')).toHaveTextContent('No usage was recorded');
      });

      it('shows a spinner while the run loads', () => {
        hooks.useAnalyticsRunPage.mockReturnValue({
          page: null,
          isMissing: false,
          isLoading: true,
          isError: false,
        });
        renderCard(mode, 'agents');
        openRow();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
      });

      it('unfolds the recent runs of a skill, scoped to that skill', () => {
        hooks.useAnalyticsEntityCard.mockImplementation(({ tab }) =>
          result(tab, { runs: tab === 'skills' ? [run('s1', { conversationId: 9 })] : [] }),
        );
        renderCard(mode, 'skills');
        openRow();

        expect(hooks.useAnalyticsRunPage).toHaveBeenLastCalledWith({
          projectId: 1,
          queryArgs: {
            runId: 's1',
            rootEntityType: 'skill',
            rootEntityId: '119',
            rootEntityProjectId: '406',
          },
        });
        expect(screen.getByTestId('analytics-run-box-open')).toHaveAttribute(
          'href',
          expect.stringContaining('history_run_id=9'),
        );
      });
    });

    it('says how many runs the list holds when the answer was cut short', () => {
      hooks.useAnalyticsEntityCard.mockReturnValue(
        result('agents', { runsTruncated: true, runsTotal: 5000 }),
      );
      renderCard(mode, 'agents');
      expect(screen.getByText(/The newest 2 of 5,000 runs/)).toBeInTheDocument();
    });

    it('marks a deleted agent', () => {
      hooks.useAnalyticsEntityCard.mockReturnValue(
        result('agents', { card: { ...cards.agents, deleted: true } }),
      );
      renderCard(mode, 'agents');
      expect(screen.getByTestId('analytics-card-deleted')).toBeInTheDocument();
    });
  });

  describe('skill', () => {
    it('shows the uses, failed runs and spent, and the agents that use it', () => {
      renderCard(mode, 'skills');
      expect(screen.getByRole('heading', { name: 'Review skill' })).toBeInTheDocument();
      expect(screen.getByTestId('analytics-tile-uses')).toBeInTheDocument();
      expect(screen.getByTestId('analytics-tile-failed')).toHaveTextContent('2 of 8');
      expect(screen.getByTestId('analytics-tile-spent')).toHaveTextContent('$1.50');
      fireEvent.click(
        within(screen.getByTestId('analytics-card-breakdown')).getByRole('button', { name: 'Agents' }),
      );
      expect(screen.getByRole('link', { name: 'Reviewer' })).toHaveAttribute('href', '/?tab=agents&id=1');
    });

    it('has no link into an agent', () => {
      renderCard(mode, 'skills');
      expect(screen.queryByRole('link', { name: /Open (agent|pipeline)/ })).not.toBeInTheDocument();
    });
  });

  describe('tool', () => {
    it('shows the calls, the failed calls and the average time, and no parts table', () => {
      renderCard(mode, 'tools');
      expect(screen.getByRole('heading', { name: 'search' })).toBeInTheDocument();
      expect(screen.getByTestId('analytics-tile-calls')).toHaveTextContent('8');
      expect(screen.getByTestId('analytics-tile-failed')).toHaveTextContent('25%');
      expect(screen.getByTestId('analytics-tile-time')).toHaveTextContent('1.2');
      expect(screen.queryByTestId('analytics-card-parts')).not.toBeInTheDocument();
      expect(screen.queryByTestId('analytics-card-runs')).not.toBeInTheDocument();
    });

    it('breaks the calls down by users and agents', () => {
      renderCard(mode, 'tools');
      const breakdown = screen.getByTestId('analytics-card-breakdown');
      expect(within(breakdown).getByText('Ann')).toBeInTheDocument();
      fireEvent.click(within(breakdown).getByRole('button', { name: 'Agents' }));
      expect(within(breakdown).getByRole('link', { name: 'Reviewer' })).toBeInTheDocument();
    });
  });

  describe('user', () => {
    it('shows the model calls, the failed calls and the spent', () => {
      renderCard(mode, 'users');
      expect(screen.getByRole('heading', { name: 'Marco Rossi' })).toBeInTheDocument();
      expect(screen.getByTestId('analytics-tile-calls')).toHaveTextContent('1,829');
      expect(screen.getByTestId('analytics-tile-failed')).toHaveTextContent('62');
      expect(screen.getByTestId('analytics-tile-spent')).toHaveTextContent('$1.92');
    });

    it('switches the chart between model calls, tool calls and agent runs', () => {
      renderCard(mode, 'users');
      expect(screen.getByText('Model calls per day')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Tool calls' }));
      expect(screen.getByText('Tool calls per day')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Agent runs' }));
      expect(screen.getByText('Agent runs per day')).toBeInTheDocument();
    });

    it('has no parts table and no runs', () => {
      renderCard(mode, 'users');
      expect(screen.queryByTestId('analytics-card-parts')).not.toBeInTheDocument();
      expect(screen.queryByTestId('analytics-card-runs')).not.toBeInTheDocument();
    });
  });

  it('says so when the row has no activity in the range, and keeps the way back', () => {
    hooks.useAnalyticsEntityCard.mockReturnValue(result('skills', { card: null, isNotFound: true }));
    renderCard(mode, 'skills');
    expect(screen.getByTestId('analytics-card-skills-empty')).toHaveTextContent(/No activity of/);
    expect(screen.getByTestId('analytics-card-skills-header-back')).toBeInTheDocument();
  });

  it('shows a spinner while loading and a message when the answer failed', () => {
    hooks.useAnalyticsEntityCard.mockReturnValue(result('users', { card: null }));
    const { unmount } = renderCard(mode, 'users');
    expect(screen.getByTestId('analytics-list-loading')).toBeInTheDocument();
    unmount();
    hooks.useAnalyticsEntityCard.mockReturnValue(result('users', { card: null, isError: true }));
    renderCard(mode, 'users');
    expect(screen.getByTestId('analytics-list-error')).toBeInTheDocument();
  });
});
