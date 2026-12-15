// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import AnalyticsChatCard from '../card/AnalyticsChatCard';

const hooks = vi.hoisted(() => ({ useAnalyticsChatCard: vi.fn() }));

vi.mock('@/[fsd]/features/settings/lib/hooks', async importOriginal => ({
  ...(await importOriginal()),
  ...hooks,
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

const card = (extra = {}) => ({
  id: 'c1',
  name: 'Code review chat',
  isPrivate: false,
  deleted: false,
  chatId: 42,
  ownerId: 7,
  responses: 8,
  failed: 2,
  users: 2,
  ms: 1200,
  first: '2026-03-10T09:00:00',
  last: '2026-03-12T14:30:00',
  cost: 1.5,
  costParts: [0.6, 0.5, 0.3, 0.1],
  tokens: 1000,
  tokenParts: [400, 300, 200, 100],
  daily: [
    { date: '2026-03-10', responses: 3, tokens: 400, cost: 0.5 },
    { date: '2026-03-12', responses: 5, tokens: 600, cost: 1 },
  ],
  participants: [
    { key: 'agent:1', id: '1', type: 'agent', name: 'Reviewer', responses: 5, tokens: 700, cost: 1 },
    { key: 'model:', id: null, type: 'model', name: '', responses: 3, tokens: 300, cost: 0.5 },
  ],
  models: [{ key: 'gpt', name: 'GPT-4o', responses: 8, calls: 12, tokens: 1000, cost: 1.5 }],
  people: [
    { key: '7', id: '7', name: 'ann@example.com', responses: 6, tokens: 800, cost: 1.2 },
    { key: '8', id: '8', name: 'bob@example.com', responses: 2, tokens: 200, cost: 0.3 },
  ],
  tools: [{ key: 'search', id: 'search', name: 'search', calls: 10, failed: 2 }],
  ...extra,
});

const response = (id, extra = {}) => ({
  key: id,
  id,
  started: '2026-03-12T14:30:00',
  user: 'ann@example.com',
  answeredBy: 'Reviewer',
  answerType: 'agent',
  models: ['GPT-4o', 'Claude'],
  tokens: 120,
  cost: 0.2,
  failed: false,
  ...extra,
});

const result = (extra = {}) => ({
  card: card(),
  before: null,
  responses: [response('r1'), response('r2', { failed: true })],
  responsesTruncated: false,
  responsesTotal: 2,
  isNotFound: false,
  isError: false,
  ...extra,
});

const range = { from: new Date('2026-03-08T00:00:00'), to: new Date('2026-03-14T23:59:59') };
const renderCard = (mode, props = {}) =>
  render(
    <MemoryRouter>
      <ThemeProvider theme={createTheme(getDesignTokens(mode))}>
        <AnalyticsChatCard
          projectId={1}
          range={range}
          compare={false}
          days={7}
          conversationUuid="c1"
          backHref="?tab=chats"
          isPersonalProject={false}
          {...props}
        />
      </ThemeProvider>
    </MemoryRouter>,
  );

describe.each(['dark', 'light'])('Analytics chat card (%s theme)', mode => {
  beforeEach(() => {
    vi.clearAllMocks();
    hooks.useAnalyticsChatCard.mockReturnValue(result());
  });
  afterEach(() => cleanup());

  it('shows the way back to Chats, the chat name, its owner and the way into the chat', () => {
    renderCard(mode);
    expect(screen.getByTestId('analytics-card-chats-header-back')).toHaveAttribute('href', '/?tab=chats');
    expect(screen.getByRole('heading', { name: 'Code review chat' })).toBeInTheDocument();
    expect(screen.getByText('ann@example.com', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open chat in a new tab' })).toHaveAttribute('href', '/chat/42');
  });

  it('shows the three tiles: responses, failed responses with their share, and the spent', () => {
    renderCard(mode);
    expect(within(screen.getByTestId('analytics-tile-responses')).getByText('8')).toBeInTheDocument();
    expect(screen.getByTestId('analytics-tile-failed')).toHaveTextContent('25%');
    expect(screen.getByTestId('analytics-tile-failed')).toHaveTextContent('2 of 8');
    expect(screen.getByTestId('analytics-tile-spent')).toHaveTextContent('$1.50');
  });

  it('shows the Breakdown by participants first and switches to models, users and tools', () => {
    renderCard(mode);
    const breakdown = screen.getByTestId('analytics-card-breakdown');
    expect(within(breakdown).getByText('Reviewer')).toBeInTheDocument();
    expect(within(breakdown).getByText('Direct model')).toBeInTheDocument();

    fireEvent.click(within(breakdown).getByRole('button', { name: 'Models' }));
    expect(within(breakdown).getByText('GPT-4o')).toBeInTheDocument();
    fireEvent.click(within(breakdown).getByRole('button', { name: 'Users' }));
    expect(within(breakdown).getByText('bob@example.com')).toBeInTheDocument();
    fireEvent.click(within(breakdown).getByRole('button', { name: 'Tools' }));
    expect(within(breakdown).getByText('search')).toBeInTheDocument();
  });

  it('lists tokens and cost by part with the total', () => {
    renderCard(mode);
    const table = screen.getByTestId('analytics-card-parts');
    ['Input', 'Output', 'Cache read', 'Cache write', 'Total'].forEach(name =>
      expect(within(table).getByText(name)).toBeInTheDocument(),
    );
    expect(within(table).getByText('$1.50')).toBeInTheDocument();
  });

  it('lists the responses with the model, “+1” for a second one, and the status', () => {
    renderCard(mode);
    const table = screen.getByTestId('analytics-card-responses-table');
    expect(within(table).getAllByText('GPT-4o +1')).toHaveLength(2);
    expect(within(table).getAllByText('Reviewer')).toHaveLength(2);
    expect(within(table).getByText('Failed')).toBeInTheDocument();
    expect(within(table).getByText('Success')).toBeInTheDocument();
  });

  it('hides the owner in a personal project and the parts of a deleted chat', () => {
    hooks.useAnalyticsChatCard.mockReturnValue(result({ card: card({ deleted: true }) }));
    renderCard(mode, { isPersonalProject: true });
    expect(screen.queryByText('ann@example.com', { selector: 'span' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('analytics-card-parts')).not.toBeInTheDocument();
    expect(screen.getByTestId('analytics-card-deleted')).toBeInTheDocument();
  });

  it('says so when the chat has no response in the range, and keeps the way back', () => {
    hooks.useAnalyticsChatCard.mockReturnValue(result({ card: null, responses: null, isNotFound: true }));
    renderCard(mode);
    expect(screen.getByText(/No responses in this chat/)).toBeInTheDocument();
    expect(screen.getByTestId('analytics-card-chats-header-back')).toBeInTheDocument();
  });

  it('shows a spinner while loading and a message when the answer failed', () => {
    hooks.useAnalyticsChatCard.mockReturnValue(result({ card: null, responses: null }));
    const { unmount } = renderCard(mode);
    expect(screen.getByTestId('analytics-list-loading')).toBeInTheDocument();
    unmount();
    hooks.useAnalyticsChatCard.mockReturnValue(result({ card: null, responses: null, isError: true }));
    renderCard(mode);
    expect(screen.getByTestId('analytics-list-error')).toBeInTheDocument();
  });
});
