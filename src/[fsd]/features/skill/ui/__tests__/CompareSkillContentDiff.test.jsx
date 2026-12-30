// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import darkPalette from '@/darkPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

const { mocks } = vi.hoisted(() => ({
  mocks: {
    stored: {},
    files: {},
    filesFailed: [],
    lastFiles: undefined,
    detailsFailed: [],
    lastStored: undefined,
    defaultModel: null,
    isLoadingModels: false,
  },
}));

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
vi.mock('@/[fsd]/features/skill/lib/hooks/useSkillModels.hooks', () => ({
  useSkillModels: () => ({
    defaultModel: mocks.defaultModel,
    models: [],
    isLoadingModels: mocks.isLoadingModels,
  }),
}));
vi.mock('@/[fsd]/features/skill/lib/helpers', async importOriginal => ({
  ...(await importOriginal()),
  isSkillVersionLocked: status => status === 'published',
}));
vi.mock('@/[fsd]/features/skill/api', () => ({
  // Like RTK Query: `data` keeps the last successful details, `currentData` is the result of this version only
  useSkillDetailsQuery: ({ versionId }, options) => {
    const current =
      options?.skip || mocks.detailsFailed.includes(versionId) ? undefined : mocks.stored[versionId];
    return {
      data: current ?? (options?.skip ? undefined : mocks.lastStored),
      currentData: current,
      isFetching: false,
      isError: mocks.detailsFailed.includes(versionId),
    };
  },
  // Like RTK Query: `data` keeps the last successful result, `currentData` is the result of this version only
  useSkillVersionFilesQuery: ({ versionId }) => ({
    data: mocks.files[versionId] ?? mocks.lastFiles,
    currentData: mocks.files[versionId],
    isFetching: false,
    isError: mocks.filesFailed.includes(versionId),
  }),
}));

const { default: CompareSkillContentDiff } = await import('../CompareSkillContentDiff');

const theme = createTheme({ palette: darkPalette });

const renderDiff = props =>
  render(
    <ThemeProvider theme={theme}>
      <CompareSkillContentDiff {...props} />
    </ThemeProvider>,
  );

// The details of a skill without differences start collapsed: open them, as the user would
const openDetails = skillId => fireEvent.click(screen.getByTestId(`compare-skill-toggle-details-${skillId}`));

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
    mocks.detailsFailed = [];
    mocks.lastStored = undefined;
  });

  it('diffs the stored instructions of the two skill versions', () => {
    mocks.stored = { 10: stored('mine'), 11: stored('other') };
    renderDiff({ skill: skill(10), other: skill(11) });
    expect(screen.getByTestId('text-diff')).toHaveAttribute('data-modified', 'mine');
    expect(screen.getByTestId('text-diff')).toHaveAttribute('data-original', 'other');
    expect(screen.queryByTestId('compare-skill-diff-same-1')).not.toBeInTheDocument();
  });

  it('says so when the instructions are the same, behind the details', () => {
    mocks.stored = { 10: stored('same'), 11: stored('same') };
    renderDiff({ skill: skill(10), other: skill(10) });
    expect(screen.queryByTestId('compare-skill-diff-same-1')).not.toBeInTheDocument();
    openDetails(1);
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
    // The two versions differ, so the skill is Changed and its details are already open (no toggle to click)
    expect(screen.getByTestId('compare-skill-status-1')).toHaveTextContent('Changed');
    expect(screen.getByTestId('compare-skill-diff-context-1-input')).not.toBeChecked();
    expect(screen.queryByTestId('compare-skill-diff-context-1-note')).not.toBeInTheDocument();
  });

  it('can be changed only on a side that is editable, and stages the edit with the stored values', () => {
    mocks.stored = { 10: stored('text', false), 11: stored('text', false) };
    const onChange = vi.fn();
    renderDiff({ skill: skill(10), other: skill(10), onChange });
    openDetails(1);
    expect(screen.getByTestId('compare-skill-diff-context-1-input')).toBeDisabled();
    cleanup();
    renderDiff({ skill: skill(10), other: skill(10), editable: true, onChange });
    openDetails(1);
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
    renderDiff({ skill: skill(10), other: skill(10), editable: true });
    openDetails(1);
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
    renderDiff({ skill: skill(10), other: skill(10) });
    openDetails(1);
    expect(screen.getByTestId('compare-skill-files-summary-1')).toHaveTextContent('the same');
  });

  it('lets files be added only on a side that can be changed', () => {
    mocks.stored = { 10: stored('a'), 11: stored('a') };
    mocks.files = { 10: [], 11: [] };
    renderDiff({ skill: skill(10), other: skill(10), editable: true });
    openDetails(1);
    expect(screen.getByTestId('files-bar')).toHaveAttribute('data-can-add', 'true');
    cleanup();
    renderDiff({ skill: skill(10), other: skill(10) });
    openDetails(1);
    expect(screen.getByTestId('files-bar')).toHaveAttribute('data-can-add', 'false');
  });

  it('has the Edit button in the instructions section, when it can be edited', () => {
    mocks.stored = { 10: stored('a'), 11: stored('a') };
    const onEdit = vi.fn();
    renderDiff({
      skill: skill(10),
      other: skill(10),
      onEdit,
      editLabel: 'Edit',
      editTestId: 'edit-here',
    });
    openDetails(1);
    fireEvent.click(screen.getByTestId('edit-here'));
    expect(onEdit).toHaveBeenCalledTimes(1);
    cleanup();
    renderDiff({ skill: skill(10), other: skill(10), editTestId: 'edit-here' });
    openDetails(1);
    expect(screen.queryByTestId('edit-here')).not.toBeInTheDocument();
  });

  it('still shows the instructions, with Edit, for a skill that is only on this side', () => {
    mocks.stored = { 10: stored('only here') };
    renderDiff({ skill: skill(10), onEdit: vi.fn(), editTestId: 'edit-here' });
    // Without a counterpart there is nothing to compare, so the details are shown as they are (no toggle)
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
    renderDiff({ skill: skill(10), other: skill(10) });
    openDetails(1);
    fireEvent.click(screen.getByTestId('files-open'));
    expect(open.mock.calls[0][0]).toMatch(/\/skills\/all\/1\/10\?.*view=files/);
    open.mockRestore();
  });

  it('shows Changed, with the differences open, when the content differs, and No differences, collapsed, when it does not', () => {
    mocks.stored = { 10: stored('mine'), 11: stored('other') };
    renderDiff({ skill: skill(10), other: skill(11) });
    expect(screen.getByTestId('compare-skill-status-1')).toHaveTextContent('Changed');
    expect(screen.getByTestId('compare-skill-toggle-details-1')).toHaveAttribute('aria-expanded', 'true');
    cleanup();
    mocks.stored = { 10: stored('same'), 11: stored('same') };
    renderDiff({ skill: skill(10), other: skill(10) });
    expect(screen.getByTestId('compare-skill-status-1')).toHaveTextContent('No differences');
    expect(screen.getByTestId('compare-skill-toggle-details-1')).toHaveAttribute('aria-expanded', 'false');
  });

  it('counts a change in a run setting or in the files as Changed', () => {
    mocks.stored = {
      10: {
        version_details: {
          instructions: 'a',
          run_settings: { ignore_project_context: false, llm_settings: { reasoning_effort: 'low' } },
        },
      },
      11: {
        version_details: {
          instructions: 'a',
          run_settings: { ignore_project_context: false, llm_settings: { reasoning_effort: 'high' } },
        },
      },
    };
    renderDiff({ skill: skill(10), other: skill(11) });
    expect(screen.getByTestId('compare-skill-status-1')).toHaveTextContent('Changed');
    expect(screen.getByTestId('compare-skill-model-setting-reasoning_effort-1')).toHaveTextContent('Low');
    cleanup();
    mocks.stored = { 10: stored('a'), 11: stored('a') };
    mocks.files = { 10: [file('x.md', '1')], 11: [file('x.md', '2')] };
    renderDiff({ skill: skill(10), other: skill(11) });
    expect(screen.getByTestId('compare-skill-status-1')).toHaveTextContent('Changed');
  });

  it('shows the project context under Run settings and the model settings in their own block', () => {
    mocks.stored = {
      10: {
        version_details: {
          instructions: 'a',
          run_settings: {
            ignore_project_context: false,
            llm_settings: { reasoning_effort: 'low', temperature: 0.8 },
          },
        },
      },
      11: stored('a'),
    };
    renderDiff({ skill: skill(10), other: skill(11) });
    // The two sides differ in the model settings, so the details are already open for this skill
    expect(screen.getByTestId('compare-skill-status-1')).toHaveTextContent('Changed');
    const runSettings = screen.getByTestId('compare-skill-diff-run-settings-1');
    const modelSettings = screen.getByTestId('compare-skill-diff-model-settings-1');
    expect(within(runSettings).getByTestId('compare-skill-diff-context-1')).toBeInTheDocument();
    expect(within(runSettings).getByText('Run settings')).toBeInTheDocument();
    expect(within(modelSettings).getByText('Model settings')).toBeInTheDocument();
    expect(within(modelSettings).getByText('Reasoning effort')).toBeInTheDocument();
    expect(within(modelSettings).getByText('Temperature')).toBeInTheDocument();
    expect(within(modelSettings).getByTestId('compare-skill-model-setting-temperature-1')).toHaveTextContent(
      '0.8',
    );
    // Max tokens is the same on both sides, so it is not listed
    expect(within(modelSettings).queryByText('Max Tokens')).not.toBeInTheDocument();
  });

  it('lists only the model settings that differ, and none when they are all the same', () => {
    const withEffort = effort => ({
      version_details: {
        instructions: 'a',
        run_settings: { ignore_project_context: false, llm_settings: { reasoning_effort: effort } },
      },
    });
    mocks.stored = { 10: withEffort('high'), 11: withEffort('low') };
    renderDiff({ skill: skill(10), other: skill(11) });
    expect(screen.getByTestId('compare-skill-model-setting-reasoning_effort-1')).toHaveTextContent('High');
    expect(screen.queryByTestId('compare-skill-model-setting-temperature-1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('compare-skill-model-setting-max_tokens-1')).not.toBeInTheDocument();
    cleanup();
    mocks.stored = { 10: stored('a'), 11: stored('b') };
    renderDiff({ skill: skill(10), other: skill(11) });
    expect(screen.queryByTestId('compare-skill-diff-model-settings-1')).not.toBeInTheDocument();
  });

  it('shows a legacy skill without run settings with the default model settings, as the details page does', () => {
    mocks.defaultModel = { name: 'luna', project_id: 1, supports_reasoning: true };
    const withDefaults = {
      version_details: {
        instructions: 'a',
        run_settings: {
          ignore_project_context: false,
          llm_settings: {
            model_name: 'luna',
            model_project_id: 1,
            max_tokens: -1,
            reasoning_effort: 'medium',
          },
        },
      },
    };
    // A legacy version (no run settings) against one that saved exactly the default: nothing differs
    mocks.stored = { 10: { version_details: { instructions: 'a', run_settings: null } }, 11: withDefaults };
    renderDiff({ skill: skill(10), other: skill(11, { isPublic: true, instructions: 'a' }) });
    expect(screen.getByTestId('compare-skill-status-1')).toHaveTextContent('No differences');
    cleanup();
    // Shown on its own, the legacy skill lists the default values
    renderDiff({ skill: skill(10) });
    expect(screen.getByTestId('compare-skill-model-setting-reasoning_effort-1')).toHaveTextContent('Medium');
    mocks.defaultModel = null;
  });

  it('shows no status while the models list is loading, so the status is not judged by the stored settings', () => {
    mocks.stored = { 10: stored('same'), 11: stored('same') };
    mocks.isLoadingModels = true;
    renderDiff({ skill: skill(10), other: skill(11, { isPublic: true, instructions: 'same' }) });
    expect(screen.queryByTestId('compare-skill-status-1')).not.toBeInTheDocument();
    mocks.isLoadingModels = false;
  });

  it('does not show No differences when the files of one side could not be read', () => {
    // Same content and no files on either side, but one side's files query failed: it is unknown, not equal
    mocks.stored = { 10: stored('same'), 11: stored('same') };
    mocks.files = {};
    mocks.filesFailed = [11];
    renderDiff({ skill: skill(10), other: skill(11, { isPublic: true, instructions: 'same' }) });
    expect(screen.getByTestId('compare-skill-status-1')).toHaveTextContent('Changed');
    mocks.filesFailed = [];
  });

  it('does not take the files of the previous version when the new version fails to load', () => {
    // The fork skill switches from version 10 (with a file) to version 12, whose files read fails. Its text and
    // settings match the public skill, so only the files decide. The previous version's file must not count.
    mocks.stored = { 10: stored('same'), 12: stored('same') };
    mocks.files = { 10: [file('x.md', '1')] };
    mocks.lastFiles = [file('x.md', '1')];
    mocks.filesFailed = [12];
    const other = skill(99, { isPublic: true, instructions: 'same' });
    mocks.stored[99] = stored('same');
    const { rerender } = renderDiff({ skill: skill(10), other });
    expect(screen.getByTestId('compare-skill-status-1')).toHaveTextContent('Changed');
    rerender(
      <ThemeProvider theme={theme}>
        <CompareSkillContentDiff
          skill={skill(12)}
          other={other}
        />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('compare-skill-status-1')).toHaveTextContent('Changed');
    expect(screen.queryByTestId('compare-skill-status-1')).not.toHaveTextContent('No differences');
    mocks.filesFailed = [];
    mocks.lastFiles = undefined;
  });

  it('does not take the instructions of the previous version when the new version details fail to load', () => {
    // The fork skill switches from version 10 to version 12, whose details read fails. Version 10 matches the public
    // skill's text, version 12 does not. The previous version's text must not decide the status of version 12.
    mocks.stored = { 10: stored('same'), 12: stored('other') };
    mocks.files = { 10: [], 12: [] };
    const other = skill(99, { isPublic: true, instructions: 'same' });
    mocks.stored[99] = stored('same');
    const { rerender } = renderDiff({ skill: skill(10), other });
    expect(screen.getByTestId('compare-skill-status-1')).toHaveTextContent('No differences');
    // RTK Query keeps the last successful details in `data` after the switch: version 10's
    mocks.lastStored = mocks.stored[10];
    mocks.detailsFailed = [12];
    rerender(
      <ThemeProvider theme={theme}>
        <CompareSkillContentDiff
          skill={skill(12)}
          other={other}
        />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('compare-skill-status-1')).not.toHaveTextContent('No differences');
    expect(screen.getByTestId('compare-skill-status-1')).toHaveTextContent('Changed');
  });

  it('counts a different attached version as Changed for the same agent, but not against a public skill', () => {
    // Same agent, same content, different versions: the sub-agent rule counts the version, so this must too
    mocks.stored = { 10: stored('same'), 11: stored('same') };
    renderDiff({ skill: skill(10), other: skill(11) });
    expect(screen.getByTestId('compare-skill-status-1')).toHaveTextContent('Changed');
    cleanup();
    // A public skill's version id never matches the other side's, so the version alone is not a change there
    mocks.stored = { 10: stored('same'), 11: stored('same') };
    renderDiff({ skill: skill(10), other: skill(11, { isPublic: true, instructions: 'same' }) });
    expect(screen.getByTestId('compare-skill-status-1')).toHaveTextContent('No differences');
  });

  it('does not show a skill as equal while its project context is unknown', () => {
    // The public side's details cannot be read (no stored version): its project context is unknown
    mocks.stored = { 10: stored('a', false) };
    renderDiff({ skill: skill(10), other: skill(11, { isPublic: true, instructions: 'a' }) });
    expect(screen.getByTestId('compare-skill-status-1')).toHaveTextContent('Changed');
  });

  it('does not let the project context be changed while the details of the side cannot be read', () => {
    // The side's version details fail to load: nothing is known about it, so nothing can be staged on it
    mocks.stored = { 10: stored('a', false), 11: stored('a', false) };
    mocks.detailsFailed = [10];
    const onChange = vi.fn();
    renderDiff({ skill: skill(10), other: skill(11), editable: true, onChange });
    expect(screen.getByTestId('compare-skill-status-1')).toHaveTextContent('Changed');
    // A Changed skill starts with its details open, so the toggle is there without a click
    expect(screen.getByTestId('compare-skill-diff-context-1-input')).toBeDisabled();
    fireEvent.click(screen.getByTestId('compare-skill-diff-context-1-input'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not offer to open the files of a skill of a published agent', () => {
    mocks.stored = { 10: stored('a'), 99: stored('a') };
    // A public skill carries its instructions in its payload, the same as its stored version here: no differences
    renderDiff({ skill: skill(99, { isPublic: true, instructions: 'a' }), other: skill(10) });
    openDetails(1);
    expect(screen.getByTestId('files-bar')).toHaveAttribute('data-can-open', 'false');
  });
});
