// @vitest-environment jsdom
import { Formik } from 'formik';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import CreateSkillForm from '../CreateSkillForm';

const editor = vi.hoisted(() => ({ extensions: null }));

vi.mock('@/[fsd]/features/entity-icon-editor', () => ({ EditableEntityIcon: () => null }));
vi.mock('@/[fsd]/features/skill/lib/constants', () => ({
  SKILL_NAME_MAX_LENGTH: 64,
  SPEC_MAX_DESCRIPTION_LENGTH: 1024,
}));
vi.mock('@/[fsd]/features/skill/lib/hooks', async () => ({
  ...(await vi.importActual('@/[fsd]/features/skill/lib/hooks/useSkillFrontmatterEditor.hooks')),
  useSkillInstructionsMaxLength: () => 50000,
  useSkillModels: () => ({ models: [] }),
}));
vi.mock('@/[fsd]/features/skill/ui/generate-skill-modal', () => ({ GenerateSkillButton: () => null }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useFieldFocus: () => ({ toggleFieldFocus: vi.fn(), isFocused: () => false }),
  useSelectedProjectId: () => 1,
}));
vi.mock('@/[fsd]/shared/ui', () => ({
  Field: {
    CodeMirrorEditor: ({ extensions }) => {
      editor.extensions = extensions;
      return <div data-testid="codemirror-editor" />;
    },
  },
  Input: { StyledInputEnhancer: () => null },
  Markdown: () => (
    <div data-testid="instructions-markdown">
      <a href="scripts/fill.py">scripts/fill.py</a>
      <a href="https://example.com/docs">docs</a>
    </div>
  ),
  MarkdownEditorActions: () => null,
  Text: { CharacterCounter: () => null },
}));
vi.mock('@/[fsd]/shared/ui/accordion/BasicAccordion', () => ({
  default: ({ items }) =>
    items.map(item => (
      <div key={item.title}>
        {item.summaryAction}
        {item.content}
      </div>
    )),
}));
vi.mock('@/[fsd]/shared/config/store', () => ({ default: {} }));
vi.mock('@/api/tags.js', () => ({ useTagListQuery: () => ({ data: {} }) }));
vi.mock('@/hooks/useCheckPermission', () => ({ default: () => ({ checkPermission: () => false }) }));
vi.mock('@/components/StyledInputModal', () => ({ default: () => null }));
vi.mock('@/pages/Common/Components/TagEditor', () => ({ default: () => null }));
vi.mock('../SkillRunSettings', () => ({ default: () => null }));

const theme = createTheme({ palette: lightPalette });
const FILES = [{ path: 'scripts/fill.py' }, { path: 'FORMS.md' }];

const renderForm = props =>
  render(
    <ThemeProvider theme={theme}>
      <Formik
        initialValues={{
          name: 'Skill',
          description: '',
          version_details: { instructions: 'Run [the script](scripts/fill.py).' },
        }}
        onSubmit={() => {}}
      >
        <CreateSkillForm {...props} />
      </Formik>
    </ThemeProvider>,
  );

const openEditMode = () => fireEvent.click(screen.getByTestId('markdown-edit-mode-toggle'));

describe('CreateSkillForm links to skill files', () => {
  afterEach(() => {
    cleanup();
    editor.extensions = null;
  });

  it('opens the linked skill file from the preview', () => {
    const onOpenFile = vi.fn();
    renderForm({ files: FILES, onOpenFile });

    fireEvent.click(screen.getByText('scripts/fill.py'));

    expect(onOpenFile).toHaveBeenCalledWith('scripts/fill.py');
  });

  it('leaves a link that is not a skill file alone', () => {
    const onOpenFile = vi.fn();
    renderForm({ files: FILES, onOpenFile });

    fireEvent.click(screen.getByText('docs'));

    expect(onOpenFile).not.toHaveBeenCalled();
  });

  it('marks skill file paths in the editor only when files can be opened', () => {
    renderForm({ files: FILES, onOpenFile: vi.fn() });
    openEditMode();
    const withLinks = editor.extensions.length;
    cleanup();

    renderForm();
    openEditMode();

    expect(withLinks).toBeGreaterThan(editor.extensions.length);
  });
});
