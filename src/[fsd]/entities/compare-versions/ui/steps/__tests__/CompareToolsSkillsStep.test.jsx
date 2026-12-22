// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import darkPalette from '@/darkPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('@/[fsd]/entities/edit-entity-with-ai', () => ({
  EditEntityComparisonLayout: props => (
    <div>
      <div data-testid="left-header">{props.currentLabel}</div>
      <div data-testid="right-header">{props.suggestedLabel}</div>
      <div data-testid="left">{props.currentContent}</div>
      <div data-testid="right">{props.suggestedContent}</div>
    </div>
  ),
  ToolItemCard: props => (
    <div
      data-testid={`card-${props.item.skill_id}`}
      data-open-disabled={String(Boolean(props.openDisabled))}
    >
      {props.item.name}
      {props.footer}
    </div>
  ),
}));
vi.mock('@/[fsd]/entities/version', () => ({ buildVersionOption: vi.fn(), formatVersionMeta: vi.fn() }));

const { default: CompareToolsSkillsStep } = await import('../CompareToolsSkillsStep');
const { CompareSkillControlsContext } = await import('../../../lib/context');

const theme = createTheme({ palette: darkPalette });

const skill = (id, versionId) => ({
  skill_id: id,
  id,
  name: `Skill ${id}`,
  version_id: versionId,
  version_name: `v${versionId}`,
  entityType: 'skill',
});

// Stages edits the way the modal does: a value can be a function of the edit staged so far
const stagingEdit = (initial = {}) => {
  const staged = { ...initial };
  const onEdit = vi.fn((field, value) => {
    staged[field] = typeof value === 'function' ? value(staged[field]) : value;
  });
  return { staged, onEdit };
};

const renderStep = extraProps => {
  const {
    renderSkillContentEditor,
    renderSkillVersionSelect,
    renderSkillContentDiff,
    resolveSkillToAttach,
    ...stepProps
  } = extraProps ?? {};
  const props = {
    leftVersion: { name: 'mine' },
    rightVersion: { name: 'other' },
    leftData: { tools: [skill(1, 10)] },
    rightData: { tools: [skill(1, 10), skill(2, 20)] },
    leftEdits: {},
    rightEdits: {},
    onLeftEdit: vi.fn(),
    onRightEdit: vi.fn(),
    skillsEditable: true,
    leftSkillsSave: { isDirty: false, isSaving: false, onSave: vi.fn() },
    rightSkillsSave: { isDirty: false, isSaving: false, onSave: vi.fn() },
    ...stepProps,
  };
  render(
    <ThemeProvider theme={theme}>
      <CompareSkillControlsContext.Provider
        value={{
          renderSkillContentEditor,
          renderSkillVersionSelect,
          renderSkillContentDiff,
          resolveSkillToAttach,
        }}
      >
        <CompareToolsSkillsStep {...props} />
      </CompareSkillControlsContext.Provider>
    </ThemeProvider>,
  );
  return props;
};

describe('CompareToolsSkillsStep skill editing', () => {
  afterEach(() => cleanup());

  it('stages the attach of a skill that is only on the other side', () => {
    const { staged, onEdit } = stagingEdit();
    renderStep({ onLeftEdit: onEdit });
    fireEvent.click(screen.getByTestId('compare-skill-attach-left-skill:2'));
    expect(staged.skills.items.map(item => item.skill_id).sort()).toEqual([1, 2]);
  });

  it('keeps every skill when several attaches wait for their lookup at the same time', async () => {
    const { staged, onEdit } = stagingEdit();
    const lookups = [];
    const resolveSkillToAttach = vi.fn(
      candidate => new Promise(resolve => lookups.push(() => resolve({ ...candidate, version_id: 99 }))),
    );
    renderStep({
      onLeftEdit: onEdit,
      resolveSkillToAttach,
      leftData: { tools: [] },
      rightData: { tools: [skill(2, 20), skill(3, 30)] },
    });
    fireEvent.click(screen.getByTestId('compare-skill-attach-left-skill:2'));
    fireEvent.click(screen.getByTestId('compare-skill-attach-left-skill:3'));
    lookups.forEach(resolve => resolve());
    await waitFor(() => expect(onEdit).toHaveBeenCalledTimes(2));
    expect(staged.skills.items.map(item => item.skill_id).sort()).toEqual([2, 3]);
  });

  it('stages the detach of a skill and drops its content edit', () => {
    const { staged, onEdit } = stagingEdit();
    renderStep({ onLeftEdit: onEdit });
    fireEvent.click(screen.getByTestId('compare-skill-detach-left-skill:1'));
    expect(staged.skills).toEqual({ items: [] });
    expect(onEdit).toHaveBeenCalledWith('skill-content:1', undefined);
  });

  it('offers Save skills on each side, titled with the side', () => {
    renderStep({ leftSkillsSave: { isDirty: true, isSaving: false, onSave: vi.fn() } });
    expect(screen.getByTestId('compare-skills-save-left')).toHaveTextContent('Save skills');
    expect(screen.getByTestId('compare-skills-save-left')).toBeEnabled();
  });

  it('lets a staged detach be undone', () => {
    const { staged, onEdit } = stagingEdit({ skills: { items: [] } });
    renderStep({ leftEdits: { skills: { items: [] } }, onLeftEdit: onEdit });
    fireEvent.click(screen.getByTestId('compare-skill-undo-left-skill:1'));
    expect(staged.skills.items).toEqual([expect.objectContaining({ skill_id: 1 })]);
  });

  it('makes a side whose skill list cannot be read read only for skills, with no Save and no Attach', () => {
    // The left side's skill list failed: its one placeholder (no skill id) stands for skills it may have
    const unknownLeft = {
      entityType: 'skill',
      matchKey: 'skill:?',
      name: '?',
      contentUnknown: true,
      tools: [],
    };
    const { staged, onEdit } = stagingEdit();
    renderStep({
      onLeftEdit: onEdit,
      leftData: { tools: [unknownLeft] },
      rightData: { tools: [skill(2, 20), skill(3, 30)] },
      leftSkillsSave: { isDirty: true, isSaving: false, onSave: vi.fn() },
    });
    expect(screen.queryByTestId('compare-skill-attach-left-skill:2')).not.toBeInTheDocument();
    expect(screen.queryByTestId('compare-skill-attach-left-skill:3')).not.toBeInTheDocument();
    expect(screen.queryByTestId('compare-skills-save-left')).not.toBeInTheDocument();
    expect(onEdit).not.toHaveBeenCalled();
    expect(staged).toEqual({});
  });

  it('keeps a side with only known skills editable', () => {
    const { staged, onEdit } = stagingEdit();
    renderStep({ onLeftEdit: onEdit, rightData: { tools: [skill(2, 20)] } });
    fireEvent.click(screen.getByTestId('compare-skill-attach-left-skill:2'));
    expect(staged.skills.items.map(item => item.skill_id)).toEqual([1, 2]);
  });

  it('shows the placeholder of an unreadable skill list with no open link', () => {
    const unknownLeft = {
      entityType: 'skill',
      matchKey: 'skill:?',
      name: '?',
      contentUnknown: true,
      tools: [],
    };
    renderStep({ leftData: { tools: [unknownLeft] }, rightData: { tools: [] } });
    expect(screen.getByTestId('card-undefined')).toHaveAttribute('data-open-disabled', 'true');
  });

  it('shows no skill controls, and no Save skills, when skills are read only', () => {
    renderStep({ skillsEditable: false });
    expect(screen.queryByTestId('compare-skill-detach-left-skill:1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('compare-skill-attach-left-skill:2')).not.toBeInTheDocument();
    expect(screen.queryByTestId('compare-skills-save-left')).not.toBeInTheDocument();
  });

  it('keeps a published version read only and says why', () => {
    renderStep({ leftVersion: { name: 'mine', status: 'published' } });
    expect(screen.queryByTestId('compare-skill-detach-left-skill:1')).not.toBeInTheDocument();
    expect(screen.getByTestId('compare-skills-locked-note')).toBeInTheDocument();
  });

  it('edits the skill content in a modal opened from the instructions section of the diff', async () => {
    const renderSkillContentEditor = vi.fn(() => <div data-testid="content-editor" />);
    // The Edit button belongs to the diff of the skill: the cell hands it the way to open the modal
    const renderSkillContentDiff = ({ skill: own, onEdit, editTestId }) =>
      onEdit ? (
        <button
          type="button"
          data-testid={editTestId}
          onClick={onEdit}
        >
          edit-{own.skill_id}
        </button>
      ) : null;
    renderStep({ renderSkillContentEditor, renderSkillContentDiff });
    expect(screen.queryByTestId('content-editor')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('compare-skill-edit-content-left-skill:1'));
    expect(screen.getByTestId('compare-skill-content-modal-left-skill:1')).toBeInTheDocument();
    expect(screen.getByTestId('content-editor')).toBeInTheDocument();
    expect(screen.getByTestId('compare-skill-content-agent-version-left-skill:1')).toHaveTextContent('mine');
    expect(screen.getByTestId('compare-skill-content-skill-version-left-skill:1')).toHaveTextContent('v10');
    fireEvent.click(screen.getByTestId('compare-skill-content-done-left-skill:1'));
    await waitFor(() => expect(screen.queryByTestId('content-editor')).not.toBeInTheDocument());
  });

  it('offers no Edit on a side that cannot be changed', () => {
    const renderSkillContentDiff = vi.fn(() => null);
    renderStep({
      renderSkillContentDiff,
      renderSkillContentEditor: () => null,
      leftVersion: { name: 'mine', status: 'published' },
    });
    const leftCalls = renderSkillContentDiff.mock.calls.filter(([args]) => args.skill.skill_id === 1);
    expect(leftCalls.some(([args]) => args.editable === false && args.onEdit === undefined)).toBe(true);
  });

  it('shows the difference of a skill with the same skill on the other side, and hands the diff to every skill', () => {
    const renderSkillContentDiff = vi.fn(({ skill: own }) => <div data-testid={`diff-${own.skill_id}`} />);
    renderStep({ renderSkillContentDiff });
    // Skill 1 is on both sides. Skill 2 is only on the right: it gets the diff too, with nothing to compare to
    expect(screen.getAllByTestId('diff-1')).toHaveLength(2);
    expect(screen.getByTestId('diff-2')).toBeInTheDocument();
    expect(renderSkillContentDiff).toHaveBeenCalledWith(
      expect.objectContaining({
        skill: expect.objectContaining({ skill_id: 1 }),
        other: expect.objectContaining({ skill_id: 1 }),
      }),
    );
    expect(renderSkillContentDiff).toHaveBeenCalledWith(
      expect.objectContaining({ skill: expect.objectContaining({ skill_id: 2 }), other: null }),
    );
  });

  it('shows the attached skill version on each side', () => {
    renderStep({ rightData: { tools: [skill(1, 11)] } });
    expect(screen.getByTestId('compare-skill-version-left-skill:1')).toHaveTextContent('v10');
    expect(screen.getByTestId('compare-skill-version-right-skill:1')).toHaveTextContent('v11');
  });

  it('does not let a skill of a published version be opened in a new tab, but does for one of this project', () => {
    renderStep({
      leftData: { tools: [skill(1, 10)] },
      rightData: { tools: [{ ...skill(1, 11), isPublic: true }] },
    });
    const cards = screen.getAllByTestId('card-1');
    expect(cards.map(card => card.getAttribute('data-open-disabled'))).toEqual(['false', 'true']);
  });
});
