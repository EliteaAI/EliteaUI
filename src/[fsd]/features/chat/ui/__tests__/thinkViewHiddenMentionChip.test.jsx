// @vitest-environment jsdom
// (#7864) a ~mention chip hidden by a load of its skill keeps its slot, so the step cursor never shifts,
// and it is never drawn: not as a finished chip and not as the in-flight step.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

vi.hoisted(() => vi.stubEnv('VITE_SERVER_URL', 'http://localhost/api/v2/'));

vi.mock('@/ComponentsLib/Tooltip', () => ({ default: ({ children }) => children }));
vi.mock('@/assets/arrow-right-icon.svg?react', () => ({ default: () => null }));
vi.mock('@/components/Icons/CopyIcon', () => ({ default: () => null }));
vi.mock('@/components/Icons/DownloadIcon', () => ({ default: () => null }));
vi.mock('@/components/Chat/ActionView', () => ({
  default: ({ action }) => <span data-testid="action-chip">{action?.id}</span>,
}));

const { flagSupersededMentionSkillActions, mentionSkillActions } =
  await import('@/[fsd]/features/chat/lib/helpers/mentionSkillTrace.helpers');
const { default: ApplicationThinkView } = await import('@/components/Chat/ApplicationThinkView');

const theme = createTheme({
  palette: {
    border: { lines: '#333', table: '#333' },
    background: {
      surface: { interactive: { default: '#eee', active: '#ddd' } },
      secondary: '#111',
      tabPanel: '#111',
    },
    text: { primary: '#000', secondary: '#555', metrics: '#555', button: { disabled: '#777' } },
    icon: { default: '#000', fill: { default: '#000', secondary: '#555' } },
  },
});

const loadAction = status => ({
  id: 'run-1',
  name: 'load_skill',
  type: 'tool',
  status,
  toolInputs: { skill: 'style-demo' },
  toolMeta: { toolkit_name: 'skills', toolkit_type: 'internal' },
  created_at: '2026-12-03T10:00:05Z',
  ...(status === 'complete' ? { toolOutputs: 'Skill "style-demo" is now active.' } : {}),
});

const renderView = (status, isStreaming) => {
  const actions = flagSupersededMentionSkillActions([
    ...mentionSkillActions([], [{ name: 'style-demo' }], '2026-12-03T10:00:00Z'),
    loadAction(status),
  ]);
  render(
    <ThemeProvider theme={theme}>
      <ApplicationThinkView
        defaultExpanded
        messageId="reply-1"
        actions={actions}
        originalActions={actions}
        isStreaming={isStreaming}
      />
    </ThemeProvider>,
  );
};

const chipIds = () => screen.queryAllByTestId('action-chip').map(chip => chip.textContent);

describe('ApplicationThinkView with a ~mention chip hidden by a skill load (#7864)', () => {
  afterEach(() => cleanup());

  it('shows the running load, not the hidden chip, as the in-flight step', () => {
    renderView('processing', true);
    expect(chipIds()).toContain('run-1');
    expect(chipIds()).not.toContain('mention-skill-style-demo');
  });

  it('never draws the hidden chip among the finished steps', () => {
    renderView('complete', false);
    expect(chipIds()).toContain('run-1');
    expect(chipIds()).not.toContain('mention-skill-style-demo');
  });
});
