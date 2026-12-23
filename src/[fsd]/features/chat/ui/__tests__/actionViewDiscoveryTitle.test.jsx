// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

// (#7864) a load_skill call that served nothing shows the generic tool title, not "Skill: <name>"

vi.hoisted(() => vi.stubEnv('VITE_SERVER_URL', 'http://localhost/api/v2/'));
const trace = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock('@/[fsd]/shared/config/store', () => ({ default: { getState: () => ({}), dispatch: () => {} } }));
vi.mock('react-redux', async importOriginal => ({
  ...(await importOriginal()),
  useSelector: selector => selector({ user: { id: 9 }, settings: {}, chat: {} }),
  useDispatch: () => () => {},
}));
vi.mock('@/[fsd]/shared/lib/hooks', async importOriginal => ({
  ...(await importOriginal()),
  useSelectedProjectId: () => 8,
  useGetComponentWidth: () => ({ componentWidth: 600 }),
}));
vi.mock('@/api', () => ({ useLazyMessageTraceQuery: () => [trace.fetch, { isFetching: false }] }));
vi.mock('@/api/configurations', () => ({ useListModelsQuery: () => ({ data: undefined }) }));
vi.mock('@/[fsd]/features/chat/lib/context/SelectedChatModelContext', () => ({
  useSelectedChatModelContext: () => ({}),
}));
vi.mock('@/[fsd]/features/project-governance', async () => ({
  ProjectGovernanceHelpers:
    await import('@/[fsd]/features/project-governance/lib/helpers/projectGovernance.helpers'),
  GovernanceReadinessCard: props => (
    <span data-testid="chat-governance-card">{`${props.entityKind}:${props.entityId}`}</span>
  ),
}));
vi.mock('@/components/Chat/ToolModal', () => ({ default: () => null }));

const { default: ActionView } = await import('@/components/Chat/ActionView');

const discoveryAction = (name, toolMeta) => ({
  id: 'run-1',
  type: 'tool',
  name,
  status: 'complete',
  toolInputs: {},
  toolMeta,
});

const wrap = action =>
  render(
    <ThemeProvider theme={createTheme({ palette: lightPalette })}>
      <ActionView action={action} />
    </ThemeProvider>,
  );

const chipTitle = () => screen.getByTestId('chat-answer-tool-chip').textContent;

describe('ActionView capability discovery titles (EL-6748)', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it.each([
    ['search_capabilities', 'capability_search', 'Capability Search', 'Search capabilities'],
    ['load_toolkit', 'capability_toolkits', 'Load Toolkit', 'Load toolkit'],
    ['invoke_discovered_tool', 'capability_toolkits', 'Discovered Tool', 'Discovered tool'],
  ])('titles %s readably', (name, toolkitName, displayName, title) => {
    wrap(
      discoveryAction(name, {
        toolkit_type: 'internal',
        toolkit_name: toolkitName,
        display_name: displayName,
      }),
    );
    expect(chipTitle()).toBe(title);
  });

  it.each(['application', 'pipeline'])('names the agent on run_agent of a %s', toolkitType => {
    wrap({
      ...discoveryAction('run_agent', {
        toolkit_type: toolkitType,
        display_name: 'Release Notes Agent',
        discovered_ref: 'agent:42',
      }),
      original_name: 'Release Notes Agent',
    });
    expect(chipTitle()).toBe('Run agent: Release Notes Agent');
  });

  it('names the agent the Elitea Builder ran', () => {
    wrap(
      discoveryAction('post_elitea_core_builder_apply', {
        toolkit_type: 'mcp',
        toolkit_name: 'Elitea Builder',
        ran_agent: 'Deck Writer',
      }),
    );
    expect(chipTitle()).toBe('Run agent: Deck Writer');
  });

  it('keeps the tool title of a Builder step that ran no agent', () => {
    wrap(
      discoveryAction('post_elitea_core_builder_apply', {
        toolkit_type: 'mcp',
        toolkit_name: 'Elitea Builder',
      }),
    );
    expect(chipTitle()).toBe('Elitea Builder: post_elitea_core_builder_apply');
  });

  it('labels a call that runs on the personal credential', () => {
    wrap(
      discoveryAction('get_issue', {
        toolkit_type: 'github',
        toolkit_name: 'GitHub',
        personal_credential: true,
      }),
    );
    expect(screen.getByTestId('chat-answer-chip-personal-credential')).toHaveTextContent(
      'using your personal credential',
    );
  });

  it.each([undefined, false, 'true'])('shows no label when the mark is %j', mark => {
    wrap(
      discoveryAction('get_issue', {
        toolkit_type: 'github',
        toolkit_name: 'GitHub',
        personal_credential: mark,
      }),
    );
    expect(screen.queryByTestId('chat-answer-chip-personal-credential')).not.toBeInTheDocument();
  });
});
