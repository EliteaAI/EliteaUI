// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import ToolsSkillsStep from '../ToolsSkillsStep';

vi.mock('@/[fsd]/entities/edit-entity-with-ai', () => ({
  EditEntityComparisonLayout: ({ currentContent, suggestedContent }) => (
    <div>
      <div data-testid="current-side">{currentContent}</div>
      <div data-testid="suggested-side">{suggestedContent}</div>
    </div>
  ),
  ToolItemCard: ({ item }) => <span>{item.name}</span>,
  // a group is shown only when it has items, with its own heading and test id, like the real component
  ToolSkillGroups: ({ items, renderItem, toolsLabel, skillsLabel, testIdPrefix, stickyLabels }) => {
    const tools = items.filter(item => item.entityType !== 'skill');
    const skills = items.filter(item => item.entityType === 'skill');
    return (
      <div
        data-testid={`${testIdPrefix}-root`}
        data-sticky={String(Boolean(stickyLabels))}
      >
        {tools.length > 0 && (
          <div data-testid={`${testIdPrefix}-tools`}>
            <span>{toolsLabel}</span>
            {tools.map(item => (
              <div key={`${item.entityType}:${item.id}`}>{renderItem(item)}</div>
            ))}
          </div>
        )}
        {skills.length > 0 && (
          <div data-testid={`${testIdPrefix}-skills`}>
            <span>{skillsLabel}</span>
            {skills.map(item => (
              <div key={`${item.entityType}:${item.id}`}>{renderItem(item)}</div>
            ))}
          </div>
        )}
      </div>
    );
  },
  resolveEntityType: item => (item.type === 'skill' ? 'skill' : 'toolkit'),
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
  default: ({ checked, onChange }) => (
    <input
      type="checkbox"
      checked={checked}
      onChange={onChange}
    />
  ),
}));

const theme = createTheme();

const onToggleTool = vi.fn();

const emptySelections = () => ({ toAdd: new Set(), toKeep: undefined, toRemove: new Set() });

const renderStep = ({ currentTools = [], draftData = {}, toolSelections = emptySelections() } = {}) =>
  render(
    <ThemeProvider theme={theme}>
      <ToolsSkillsStep
        currentTools={currentTools}
        draftData={draftData}
        toolSelections={toolSelections}
        onToggleTool={onToggleTool}
      />
    </ThemeProvider>,
  );

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('ToolsSkillsStep', () => {
  it('says so when nothing is attached to the current version', () => {
    renderStep({ draftData: { suggested_toolkits: [{ id: 1, name: 'jira' }] } });

    expect(screen.getByText('No tools, agents, pipelines or skills attached')).toBeInTheDocument();
  });

  it('groups the current tools and skills separately, each under its own heading', () => {
    renderStep({
      currentTools: [
        { id: 1, name: 'jira', type: 'jira' },
        { id: 2, name: 'summarizer', type: 'skill' },
      ],
    });

    expect(within(screen.getByTestId('ai-edit-agent-current-tools')).getByText('Tools:')).toBeInTheDocument();
    expect(
      within(screen.getByTestId('ai-edit-agent-current-skills')).getByText('Skills:'),
    ).toBeInTheDocument();
  });

  it('pins the group headings in both columns, which scroll on their own', () => {
    renderStep({
      currentTools: [{ id: 1, name: 'jira', type: 'jira' }],
      draftData: { suggested_toolkits: [{ id: 2, name: 'confluence' }] },
    });

    expect(screen.getByTestId('ai-edit-agent-current-root')).toHaveAttribute('data-sticky', 'true');
    expect(screen.getByTestId('ai-edit-agent-toadd-root')).toHaveAttribute('data-sticky', 'true');
  });

  it('leaves room under the last suggestion so it does not touch the footer border', () => {
    renderStep({ draftData: { suggested_toolkits: [{ id: 1, name: 'jira' }] } });

    expect(getComputedStyle(screen.getByTestId('ai-edit-agent-suggested-column')).paddingBottom).toBe(
      '1.5rem',
    );
  });

  it('uses plain "Suggested tools:" headings when a new agent only gets additions', () => {
    renderStep({
      draftData: {
        suggested_toolkits: [{ id: 1, name: 'jira' }],
        suggested_skills: [{ id: 2, name: 'summarizer' }],
      },
    });

    expect(screen.getByText('Suggested tools:')).toBeInTheDocument();
    expect(screen.getByText('Suggested skills:')).toBeInTheDocument();
    expect(screen.queryByText(/to add/)).not.toBeInTheDocument();
  });

  it('splits the suggestions into add, keep and remove against the current tools', () => {
    renderStep({
      currentTools: [
        { id: 1, name: 'jira', type: 'jira' },
        { id: 3, name: 'old-toolkit', type: 'github' },
      ],
      draftData: {
        suggested_toolkits: [
          { id: 1, name: 'jira' },
          { id: 4, name: 'confluence' },
        ],
      },
    });

    expect(
      within(screen.getByTestId('ai-edit-agent-toadd-tools')).getByText('confluence'),
    ).toBeInTheDocument();
    expect(within(screen.getByTestId('ai-edit-agent-tokeep-tools')).getByText('jira')).toBeInTheDocument();
    expect(
      within(screen.getByTestId('ai-edit-agent-toremove-tools')).getByText('old-toolkit'),
    ).toBeInTheDocument();
    expect(screen.getByText('Suggested tools to add:')).toBeInTheDocument();
    expect(screen.getByText('Suggested tools to keep:')).toBeInTheDocument();
    expect(screen.getByText('Suggested tools to remove:')).toBeInTheDocument();
  });

  it('shows a kept item ticked by default and reflects the ticks of the other lists', () => {
    renderStep({
      currentTools: [
        { id: 1, name: 'jira', type: 'jira' },
        { id: 3, name: 'old-toolkit', type: 'github' },
      ],
      draftData: {
        suggested_toolkits: [
          { id: 1, name: 'jira' },
          { id: 4, name: 'confluence' },
        ],
      },
      toolSelections: { toAdd: new Set(['toolkit:4']), toKeep: undefined, toRemove: new Set() },
    });

    const checked = testId => within(screen.getByTestId(testId)).getByRole('checkbox').checked;

    expect(checked('ai-edit-agent-toadd-tools')).toBe(true);
    expect(checked('ai-edit-agent-tokeep-tools')).toBe(true);
    expect(checked('ai-edit-agent-toremove-tools')).toBe(false);
  });

  it('reports which list and which tool is toggled when a row is clicked', () => {
    renderStep({
      currentTools: [{ id: 3, name: 'old-toolkit', type: 'github' }],
      draftData: { suggested_toolkits: [{ id: 4, name: 'confluence' }] },
    });

    fireEvent.click(screen.getByText('confluence'));
    fireEvent.click(
      screen.getByText('old-toolkit', { selector: '[data-testid="ai-edit-agent-toremove-tools"] span' }),
    );

    expect(onToggleTool).toHaveBeenNthCalledWith(1, 'toAdd', 'toolkit:4');
    expect(onToggleTool).toHaveBeenNthCalledWith(2, 'toRemove', 'toolkit:3');
  });
});
