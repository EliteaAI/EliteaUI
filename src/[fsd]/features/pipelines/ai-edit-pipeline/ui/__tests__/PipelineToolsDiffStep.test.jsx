// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, within } from '@testing-library/react';

import PipelineToolsDiffStep from '../PipelineToolsDiffStep';

vi.mock('@/[fsd]/entities/edit-entity-with-ai', () => ({
  EditEntityComparisonLayout: ({ currentContent, suggestedContent }) => (
    <div>
      <div data-testid="current-side">{currentContent}</div>
      <div data-testid="suggested-side">{suggestedContent}</div>
    </div>
  ),
  ToolItemCard: ({ item }) => <span>{item.name}</span>,
  splitToolsAndSkills: (items, getType) =>
    items.reduce(
      (groups, item) => {
        (getType(item) === 'skill' ? groups.skills : groups.tools).push(item);
        return groups;
      },
      { tools: [], skills: [] },
    ),
}));
vi.mock('@/[fsd]/entities/compare-versions', () => ({
  matchDependencies: (left, right) =>
    [...new Map([...left, ...right].map(item => [`${item.entityType}:${item.id}`, item])).values()].map(
      item => ({
        key: `${item.entityType}:${item.id}`,
        left: left.find(l => l.entityType === item.entityType && l.id === item.id) ?? null,
        right: right.find(r => r.entityType === item.entityType && r.id === item.id) ?? null,
      }),
    ),
}));
vi.mock('@/[fsd]/features/toolkits/ui', () => ({
  ValidatedToolItemCard: ({ item, validationScope }) => (
    <span
      data-testid="validated-card"
      data-version={validationScope?.versionId}
    >
      {item.name}
    </span>
  ),
}));
vi.mock('@/[fsd]/shared/ui/checkbox/BaseCheckbox', () => ({
  default: ({ onChange }) => (
    <input
      type="checkbox"
      data-testid="remove-checkbox"
      onChange={onChange}
    />
  ),
}));
vi.mock('../../lib/helpers', () => ({
  getAddId: item => item.id,
  getRemoveId: item => item.id,
  skillSelectionKey: item => `skill:${item.id}`,
  toolKey: item => `${item.entityType}:${item.id}`,
  normaliseCurrentTools: tools => tools,
  normaliseSuggestedTools: draft => draft.suggested,
}));

const theme = createTheme({
  palette: { error: { main: '#f00' }, diff: { added: '#0f0' }, border: { lines: '#ccc' } },
});

const SUGGESTED = [
  { id: 1, name: 'jira', entityType: 'toolkit' },
  { id: 2, name: 'summarizer', entityType: 'skill' },
];

const renderStep = (props = {}) =>
  render(
    <ThemeProvider theme={theme}>
      <PipelineToolsDiffStep
        currentTools={[{ id: 3, name: 'old skill', entityType: 'skill' }]}
        draftData={{ suggested: SUGGESTED }}
        addToolkitIds={new Set()}
        addMcpIds={new Set()}
        addAgentIds={new Set()}
        addPipelineIds={new Set()}
        addSkillIds={new Set()}
        removeToolRecordIds={new Set()}
        onToggleAddToolkit={vi.fn()}
        onToggleAddMcp={vi.fn()}
        onToggleAddAgent={vi.fn()}
        onToggleAddPipeline={vi.fn()}
        onToggleAddSkill={vi.fn()}
        onToggleRemoveTool={vi.fn()}
        {...props}
      />
    </ThemeProvider>,
  );

describe('PipelineToolsDiffStep groups', () => {
  afterEach(cleanup);

  it('shows tools and skills under separate headings in the suggested column', () => {
    renderStep();

    const tools = screen.getByTestId('ai-edit-pipeline-tools-suggested-tools');
    const skills = screen.getByTestId('ai-edit-pipeline-tools-suggested-skills');

    expect(within(tools).getByText('Suggested tools:')).toBeInTheDocument();
    expect(within(tools).getByText('jira')).toBeInTheDocument();
    expect(within(skills).getByText('Suggested skills:')).toBeInTheDocument();
    expect(within(skills).getByText('summarizer')).toBeInTheDocument();
  });

  it('uses the same groups in the current column so the rows line up', () => {
    renderStep();

    const skills = screen.getByTestId('ai-edit-pipeline-tools-current-skills');

    expect(within(skills).getByText('old skill')).toBeInTheDocument();
    expect(screen.getByTestId('ai-edit-pipeline-tools-current-tools')).toBeInTheDocument();
  });
});

describe('PipelineToolsDiffStep removal checkbox', () => {
  afterEach(cleanup);

  it('is shown for a current tool the draft does not have when removal is possible', () => {
    renderStep();

    const current = screen.getByTestId('current-side');
    expect(within(current).getByTestId('remove-checkbox')).toBeInTheDocument();
  });

  it('is not shown when the window has no way to remove tools', () => {
    renderStep({ onToggleRemoveTool: undefined });

    const current = screen.getByTestId('current-side');
    expect(within(current).queryByTestId('remove-checkbox')).not.toBeInTheDocument();
    expect(within(current).getByText('old skill')).toBeInTheDocument();
  });
});
