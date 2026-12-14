// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import DiscoveryCheckNotice from '../components/DiscoveryCheckNotice';

const api = vi.hoisted(() => ({
  check: undefined,
  isError: false,
  queryArgs: undefined,
  queryOptions: undefined,
  refetch: vi.fn(),
}));
vi.mock('@/[fsd]/features/settings/api/discoveryCheckApi', () => ({
  useDiscoveryCheckQuery: (queryArgs, queryOptions) => {
    api.queryArgs = queryArgs;
    api.queryOptions = queryOptions;
    return { currentData: api.check, isError: api.isError, isFetching: false, refetch: api.refetch };
  },
}));
vi.mock('react-redux', () => ({ useSelector: select => select({ settings: { project: { id: 2 } } }) }));
const theme = createTheme({ palette: { ...lightPalette, diff: { added: '#0f0', removed: '#f00' } } });

const renderNotice = (props = {}) =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <DiscoveryCheckNotice
          projectId={2}
          entityType="application"
          entityId={7}
          {...props}
        />
      </MemoryRouter>
    </ThemeProvider>,
  );

const checkOf = overrides => ({
  state: 'ok',
  kind: 'agent',
  checked_at: null,
  duplicates: [],
  duplicates_total: 0,
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  api.check = undefined;
  api.isError = false;
});
afterEach(cleanup);

describe('discovery check notice', () => {
  it.each([
    ['no response yet', undefined],
    ['a check that does not apply', { state: null }],
    ['a passed check with no copies', checkOf({ state: 'ok' })],
  ])('renders nothing for %s', (_case, check) => {
    api.check = check;
    renderNotice();
    expect(screen.queryByTestId('discovery-check-notice')).not.toBeInTheDocument();
  });

  it('renders nothing when the read failed, even with an earlier response', () => {
    api.check = checkOf({ state: 'needs_rework' });
    api.isError = true;
    renderNotice();
    expect(screen.queryByTestId('discovery-check-notice')).not.toBeInTheDocument();
  });

  it('reads the check of the given entity and skips an unsaved one', () => {
    renderNotice({ entityType: 'toolkit', entityId: 9 });
    expect(api.queryArgs).toEqual({ projectId: 2, entityType: 'toolkit', entityId: 9 });
    expect(api.queryOptions.skip).toBe(false);

    cleanup();
    renderNotice({ entityId: undefined });
    expect(api.queryOptions.skip).toBe(true);
  });

  it.each([
    [
      'agent',
      "Chats won't find and use this agent on their own. To be picked automatically, its name and description must:",
    ],
    [
      'pipeline',
      "Chats won't find and use this pipeline on their own. To be picked automatically, its name and description must:",
    ],
    [
      'toolkit',
      "Chats won't find and use this toolkit on their own. To be picked automatically, its name, description and tools must:",
    ],
    [
      'mcp',
      "Chats won't find and use this MCP server on their own. To be picked automatically, its name, description and tools must:",
    ],
    [
      'skill',
      "Chats won't find and use this skill on their own. To be picked automatically, its name and description must:",
    ],
  ])('words the rework notice for a %s', (kind, lead) => {
    api.check = checkOf({ state: 'needs_rework', kind });
    renderNotice();

    const reworkNotice = screen.getByTestId('discovery-check-rework');
    expect(reworkNotice).toHaveTextContent('Not auto-discoverable');
    expect(reworkNotice).toHaveTextContent(lead);
    expect(reworkNotice).toHaveTextContent('say what it does, in plain words');
    expect(reworkNotice).toHaveTextContent('say when to use it: the kind of request it is for');
    expect(reworkNotice).toHaveTextContent('tell it apart from similar ones in this project');
    expect(reworkNotice).toHaveTextContent(
      /Put the key words in the first 160 characters of the description\.$/,
    );
    expect(screen.queryByTestId('discovery-check-pending')).not.toBeInTheDocument();
  });

  it.each([
    [
      'agent',
      'Chats will find and use this agent on their own once its name and description pass the check, usually within a minute.',
    ],
    [
      'mcp',
      'Chats will find and use this MCP server on their own once its name, description and tools pass the check, usually within a minute.',
    ],
  ])('words the being-checked notice for a %s', (kind, body) => {
    api.check = checkOf({ state: 'pending', kind });
    renderNotice();

    const pendingNotice = screen.getByTestId('discovery-check-pending');
    expect(pendingNotice).toHaveTextContent('Being checked for auto-discovery');
    expect(pendingNotice).toHaveTextContent(body);
    expect(pendingNotice).toHaveTextContent(/usually within a minute\.$/);
    expect(screen.queryByTestId('discovery-check-rework')).not.toBeInTheDocument();
  });

  it('says that a stalled check could not run and will retry, and nothing more', () => {
    api.check = checkOf({ state: 'pending', stalled: true });
    renderNotice();

    const pendingNotice = screen.getByTestId('discovery-check-pending');
    expect(pendingNotice).toHaveTextContent(
      "The check couldn't run just now and will be checked again shortly.",
    );
    expect(pendingNotice).toHaveTextContent(/will be checked again shortly\.$/);
    expect(pendingNotice).not.toHaveTextContent('usually within a minute');
  });

  describe('duplicate hint', () => {
    const duplicates = [
      { id: 11, name: 'Jira helper', author: 'Alice', changed_at: '2026-12-03T10:00:00Z' },
      { id: 12, author: null, changed_at: null },
    ];

    it('is its own info box when the check passed, linking each copy to its editor', () => {
      api.check = checkOf({ state: 'ok', kind: 'pipeline', duplicates, duplicates_total: 2 });
      renderNotice();

      const duplicatesNotice = screen.getByTestId('discovery-check-duplicates');
      expect(duplicatesNotice).toHaveTextContent(
        "2 other pipelines in this project have the same name and description, so chats can't tell them apart:",
      );
      expect(duplicatesNotice).toHaveTextContent(
        "Describe this one differently, or delete copies you don't need.",
      );
      const duplicateLinks = screen.getAllByTestId('discovery-duplicate-link');
      expect(duplicateLinks.map(link => link.textContent)).toEqual([
        'by Alice, edited Dec 3, 2026',
        'by unknown',
      ]);
      expect(duplicateLinks.map(link => link.getAttribute('href'))).toEqual([
        '/2/pipelines/all/11?viewMode=owner&name=Jira+helper',
        '/2/pipelines/all/12?viewMode=owner',
      ]);
      expect(screen.queryByTestId('discovery-duplicates-more')).not.toBeInTheDocument();
    });

    it('is a paragraph of the rework box, not a second box', () => {
      api.check = checkOf({
        state: 'needs_rework',
        kind: 'toolkit',
        duplicates: [duplicates[0]],
        duplicates_total: 1,
      });
      renderNotice();

      expect(screen.queryByTestId('discovery-check-duplicates')).not.toBeInTheDocument();
      expect(screen.getByTestId('discovery-check-rework')).toHaveTextContent(
        "1 other toolkit in this project has the same name, description and tools, so chats can't tell them apart:",
      );
      expect(screen.getByTestId('discovery-duplicate-link').getAttribute('href')).toBe(
        '/2/toolkits/all/11?viewMode=owner&name=Jira+helper',
      );
    });

    it('lists five copies and counts the rest', () => {
      const sevenDuplicates = Array.from({ length: 7 }, (_, index) => ({
        id: index + 1,
        author: 'Bob',
        changed_at: null,
      }));
      api.check = checkOf({ state: 'ok', duplicates: sevenDuplicates, duplicates_total: 9 });
      renderNotice();

      expect(screen.getAllByTestId('discovery-duplicate-link')).toHaveLength(5);
      expect(screen.getByTestId('discovery-duplicates-more')).toHaveTextContent('and 4 more');
    });
  });

  it('re-reads its check when the saved text changes, and not on other renders', () => {
    api.check = checkOf({ state: 'needs_rework' });
    const { rerender } = renderNotice({ refreshKey: 'Jira helper|helps with jira' });
    const noticeWith = props => (
      <ThemeProvider theme={theme}>
        <MemoryRouter>
          <DiscoveryCheckNotice
            projectId={2}
            entityType="application"
            entityId={7}
            {...props}
          />
        </MemoryRouter>
      </ThemeProvider>
    );

    rerender(noticeWith({ refreshKey: 'Jira helper|helps with jira' }));
    expect(api.refetch).not.toHaveBeenCalled();

    rerender(noticeWith({ refreshKey: 'Jira helper|Triages Jira bugs.' }));
    expect(api.refetch).toHaveBeenCalledTimes(1);
  });
});
