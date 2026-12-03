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

const SKILLS_META = { toolkit_name: 'skills', toolkit_type: 'internal', display_name: 'Skills' };

const loadAction = overrides => ({
  id: 'run-1',
  type: 'tool',
  name: 'load_skill',
  status: 'complete',
  toolInputs: { skill: 'deploy-demo-qa1' },
  toolMeta: SKILLS_META,
  ...overrides,
});

const wrap = action =>
  render(
    <ThemeProvider theme={createTheme({ palette: lightPalette })}>
      <ActionView action={action} />
    </ThemeProvider>,
  );

const chipTitle = () => screen.getByTestId('chat-answer-tool-chip').textContent;

describe('ActionView load_skill title (EL-7864)', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('does not name the skill when load_skill refused a user-only skill', () => {
    wrap(
      loadAction({
        toolOutputs:
          'Skill "deploy-demo-qa1" can only be started by the user, by typing ~deploy-demo-qa1 in their message.',
      }),
    );
    expect(chipTitle()).not.toContain('Skill: deploy-demo-qa1');
    expect(chipTitle()).toContain('Skills');
  });

  it('names the skill once load_skill served it', () => {
    wrap(loadAction({ toolOutputs: 'Skill "deploy-demo-qa1" is now active. Follow these instructions' }));
    expect(chipTitle()).toContain('Skill: deploy-demo-qa1');
  });

  it('names the skill while the call is still running', () => {
    wrap(loadAction({ status: 'processing', toolOutputs: undefined }));
    expect(chipTitle()).toContain('Skill: deploy-demo-qa1');
  });

  it('does not name a reloaded load the message never applied', () => {
    wrap(
      loadAction({
        toolInputs: undefined,
        traceStepId: 'step-1',
        skillNotApplied: true,
        toolMeta: { ...SKILLS_META, loaded_skill: 'deploy-demo-qa1' },
      }),
    );
    expect(chipTitle()).not.toContain('Skill: deploy-demo-qa1');
  });
});
