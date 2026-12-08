// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import darkPalette from '@/darkPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const { mocks } = vi.hoisted(() => ({ mocks: { stored: {}, files: {} } }));

vi.mock('@/[fsd]/entities/edit-entity-with-ai', () => ({
  TextDiffHighlight: props => (
    <div
      data-testid="text-diff"
      data-original={props.original}
      data-modified={props.modified}
    />
  ),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 7 }));
vi.mock('@/[fsd]/features/skill/lib/helpers', async importOriginal => ({
  ...(await importOriginal()),
  isSkillVersionLocked: status => status === 'published',
}));
vi.mock('@/[fsd]/features/skill/api', () => ({
  useSkillDetailsQuery: ({ versionId }, options) => ({
    data: options?.skip ? undefined : mocks.stored[versionId],
    isFetching: false,
  }),
  useSkillVersionFilesQuery: ({ versionId }) => ({ data: mocks.files[versionId], isFetching: false }),
}));

const { default: CompareSkillContentDiff } = await import('../CompareSkillContentDiff');

const theme = createTheme({ palette: darkPalette });

const renderDiff = props =>
  render(
    <ThemeProvider theme={theme}>
      <CompareSkillContentDiff {...props} />
    </ThemeProvider>,
  );

const skill = (versionId, extra = {}) => ({ skill_id: 1, version_id: versionId, ...extra });
const stored = (instructions, ignoreProjectContext = false) => ({
  version_details: { instructions, run_settings: { ignore_project_context: ignoreProjectContext } },
});
const file = (path, sha256) => ({ path, sha256, size: 1, isText: true });

vi.mock('../skill-files/SkillFilesBar', () => ({
  default: props => (
    <div
      data-testid="files-bar"
      data-files={props.files.map(item => item.path).join(',')}
      data-can-add={String(Boolean(props.onAdd))}
      data-can-open={String(Boolean(props.onOpen))}
    >
      <button
        type="button"
        data-testid="files-open"
        onClick={props.onOpen}
      />
    </div>
  ),
}));
vi.mock('../skill-files/SkillFileActionDialogs', () => ({ default: () => null }));
vi.mock('../../lib/hooks/useSkillFileTreeActions.hooks', () => ({
  useSkillFileTreeActions: () => ({ onAddFiles: vi.fn() }),
}));
vi.mock('@/routes', async importOriginal => ({ ...(await importOriginal()), getBasename: () => '' }));
vi.mock('@/ComponentsLib/Tooltip', () => ({ default: props => props.children }));

describe('CompareSkillContentDiff', () => {
  afterEach(() => {
    cleanup();
    mocks.stored = {};
    mocks.files = {};
  });

  it('diffs the stored instructions of the two skill versions', () => {
    mocks.stored = { 10: stored('mine'), 11: stored('other') };
    renderDiff({ skill: skill(10), other: skill(11) });
    expect(screen.getByTestId('text-diff')).toHaveAttribute('data-modified', 'mine');
    expect(screen.getByTestId('text-diff')).toHaveAttribute('data-original', 'other');
    expect(screen.queryByTestId('compare-skill-diff-same-1')).not.toBeInTheDocument();
  });

  it('says so when the instructions are the same', () => {
    mocks.stored = { 10: stored('same'), 11: stored('same') };
    renderDiff({ skill: skill(10), other: skill(11) });
    expect(screen.getByTestId('compare-skill-diff-same-1')).toBeInTheDocument();
  });

  it('prefers a staged edit, and the text of a public skill over a stored one', () => {
    mocks.stored = { 10: stored('stored', false), 99: stored('ignored', false) };
    renderDiff({
      skill: skill(10),
      other: skill(99, { isPublic: true, instructions: 'public text' }),
      edit: { instructions: 'edited', saved: {} },
    });
    expect(screen.getByTestId('text-diff')).toHaveAttribute('data-modified', 'edited');
    expect(screen.getByTestId('text-diff')).toHaveAttribute('data-original', 'public text');
  });

  it('shows "Include project context" as a checkbox, and says how the other side differs', () => {
    mocks.stored = { 10: stored('a', false), 11: stored('a', true) };
    renderDiff({ skill: skill(10), other: skill(11) });
    expect(screen.getByTestId('compare-skill-diff-context-1-input')).toBeChecked();
    expect(screen.getByTestId('compare-skill-diff-context-1-note')).toHaveTextContent(
      'Not included on the other side',
    );
  });

  it('shows no note when the sides agree, and takes a staged edit as the side value', () => {
    mocks.stored = { 10: stored('a', false), 11: stored('a', true) };
    renderDiff({
      skill: skill(10),
      other: skill(11),
      edit: { instructions: 'a', ignoreProjectContext: true, saved: { instructions: 'a' } },
    });
    expect(screen.getByTestId('compare-skill-diff-context-1-input')).not.toBeChecked();
    expect(screen.queryByTestId('compare-skill-diff-context-1-note')).not.toBeInTheDocument();
  });

  it('can be changed only on a side that is editable, and stages the edit with the stored values', () => {
    mocks.stored = { 10: stored('text', false), 11: stored('text', false) };
    const onChange = vi.fn();
    renderDiff({ skill: skill(10), other: skill(11), onChange });
    expect(screen.getByTestId('compare-skill-diff-context-1-input')).toBeDisabled();
    cleanup();
    renderDiff({ skill: skill(10), other: skill(11), editable: true, onChange });
    fireEvent.click(screen.getByTestId('compare-skill-diff-context-1-input'));
    expect(onChange).toHaveBeenCalledWith({
      skillId: 1,
      skillVersionId: 10,
      name: undefined,
      instructions: 'text',
      ignoreProjectContext: true,
      saved: { instructions: 'text', ignoreProjectContext: false },
    });
  });

  it('keeps a published skill version read only', () => {
    mocks.stored = {
      10: { version_details: { ...stored('a').version_details, status: 'published' } },
      11: stored('a'),
    };
    renderDiff({ skill: skill(10), other: skill(11), editable: true });
    expect(screen.getByTestId('compare-skill-diff-context-1-input')).toBeDisabled();
  });

  it('shows the files of the skill with the Skill Details Files bar, and how they differ from the other side', () => {
    mocks.stored = { 10: stored('a'), 11: stored('a') };
    mocks.files = {
      10: [file('same.md', 'x'), file('mine.md', 'm'), file('both.md', 'b1')],
      11: [file('same.md', 'x'), file('theirs.md', 't'), file('both.md', 'b2')],
    };
    renderDiff({ skill: skill(10), other: skill(11), editable: true });
    expect(screen.getByTestId('files-bar')).toHaveAttribute('data-files', 'same.md,mine.md,both.md');
    expect(screen.getByTestId('compare-skill-files-summary-1')).toHaveTextContent(
      '1 changed · 1 new · 1 removed',
    );
  });

  it('says so when the files are the same', () => {
    mocks.stored = { 10: stored('a'), 11: stored('a') };
    mocks.files = { 10: [file('same.md', 'x')], 11: [file('same.md', 'x')] };
    renderDiff({ skill: skill(10), other: skill(11) });
    expect(screen.getByTestId('compare-skill-files-summary-1')).toHaveTextContent('the same');
  });

  it('lets files be added only on a side that can be changed', () => {
    mocks.stored = { 10: stored('a'), 11: stored('a') };
    mocks.files = { 10: [], 11: [] };
    renderDiff({ skill: skill(10), other: skill(11), editable: true });
    expect(screen.getByTestId('files-bar')).toHaveAttribute('data-can-add', 'true');
    cleanup();
    renderDiff({ skill: skill(10), other: skill(11) });
    expect(screen.getByTestId('files-bar')).toHaveAttribute('data-can-add', 'false');
  });

  it('has the Edit button in the instructions section, when it can be edited', () => {
    mocks.stored = { 10: stored('a'), 11: stored('a') };
    const onEdit = vi.fn();
    renderDiff({
      skill: skill(10),
      other: skill(11),
      onEdit,
      editLabel: 'Edit',
      editTestId: 'edit-here',
    });
    fireEvent.click(screen.getByTestId('edit-here'));
    expect(onEdit).toHaveBeenCalledTimes(1);
    cleanup();
    renderDiff({ skill: skill(10), other: skill(11), editTestId: 'edit-here' });
    expect(screen.queryByTestId('edit-here')).not.toBeInTheDocument();
  });

  it('still shows the instructions, with Edit, for a skill that is only on this side', () => {
    mocks.stored = { 10: stored('only here') };
    renderDiff({ skill: skill(10), onEdit: vi.fn(), editTestId: 'edit-here' });
    expect(screen.getByTestId('edit-here')).toBeInTheDocument();
    expect(screen.getByTestId('text-diff')).toHaveAttribute('data-modified', 'only here');
    expect(screen.getByTestId('text-diff')).toHaveAttribute('data-original', 'only here');
    // Nothing to differ from: no "same" note, no context note, no files diff
    expect(screen.queryByTestId('compare-skill-diff-same-1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('compare-skill-diff-context-1-note')).not.toBeInTheDocument();
    expect(screen.queryByTestId('compare-skill-files-summary-1')).not.toBeInTheDocument();
  });

  it('opens the Files view of this skill version, with the version in the address, but not for a public skill', () => {
    mocks.stored = { 10: stored('a'), 11: stored('a') };
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderDiff({ skill: skill(10), other: skill(11) });
    fireEvent.click(screen.getByTestId('files-open'));
    expect(open.mock.calls[0][0]).toMatch(/\/skills\/all\/1\/10\?.*view=files/);
    open.mockRestore();
  });

  it('does not offer to open the files of a skill of a published agent', () => {
    mocks.stored = { 10: stored('a'), 99: stored('a') };
    renderDiff({ skill: skill(99, { isPublic: true }), other: skill(10) });
    expect(screen.getByTestId('files-bar')).toHaveAttribute('data-can-open', 'false');
  });
});
