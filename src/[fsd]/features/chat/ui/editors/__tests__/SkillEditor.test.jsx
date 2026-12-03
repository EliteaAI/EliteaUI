// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';

import SkillEditor from '../SkillEditor';

const captured = vi.hoisted(() => ({
  onSaved: null,
  onCreated: null,
  onCreatingChange: null,
  formDisabled: null,
  canvasSkill: null,
  initialValues: null,
  title: null,
  isPublic: null,
  error: null,
}));
const DEFAULT_MODEL = vi.hoisted(() => ({ name: 'haiku', project_id: 1 }));
const models = vi.hoisted(() => ({ isLoadingModels: false }));
const details = vi.hoisted(() => ({ data: undefined, error: undefined, isPublic: false }));
const skillFiles = vi.hoisted(() => ({
  files: [],
  scope: {},
  readOnly: true,
  error: undefined,
  isLoading: false,
  calls: [],
}));
const formLifecycle = vi.hoisted(() => ({ mounts: 0, unmounts: 0 }));

vi.mock('@/[fsd]/features/chat/ui/editors/BaseEditor', () => ({
  default: ({ saveButton, children, initialValues, title, isPublic, error, formContent, contentSX }) => {
    captured.contentSX = contentSX;
    captured.initialValues = initialValues;
    captured.title = title;
    captured.isPublic = isPublic;
    captured.error = error;
    return (
      <>
        {formContent}
        {!isPublic && saveButton}
        {children}
      </>
    );
  },
}));
vi.mock('@/[fsd]/features/chat/ui/editors/SkillEditorSaveButton', () => ({
  default: ({ onSaved }) => {
    captured.onSaved = onSaved;
    return null;
  },
}));
vi.mock('@/[fsd]/features/chat/ui/editors/SkillEditorCreateButton', () => ({
  default: ({ onSkillCreated, onCreatingChange }) => {
    captured.onCreated = onSkillCreated;
    captured.onCreatingChange = onCreatingChange;
    return <div data-testid="skill-create-button" />;
  },
}));
vi.mock('@/[fsd]/features/chat/ui/editors/SkillCanvasModelSelector', () => ({
  default: ({ skill }) => {
    captured.canvasSkill = skill;
    return <div data-testid="skill-canvas-model-selector" />;
  },
}));
vi.mock('@/[fsd]/features/chat/lib/hooks/useSkillEditorDetails.hooks', () => ({
  useSkillEditorDetails: () => ({ data: details.data, error: details.error, isPublic: details.isPublic }),
}));
vi.mock('@/[fsd]/features/chat/lib/hooks/useSkillEditorFiles.hooks', () => ({
  useSkillEditorFiles: props => {
    skillFiles.calls.push(props);
    return {
      files: skillFiles.files,
      scope: skillFiles.scope,
      readOnly: skillFiles.readOnly,
      error: skillFiles.error,
      isLoading: skillFiles.isLoading,
    };
  },
}));
vi.mock('@/[fsd]/features/chat/ui/editors/EditorTabBar', () => ({
  default: ({ tabs, value, onChange }) => (
    <div data-testid="editor-tabs">
      {tabs.map((tab, index) => (
        <button
          key={tab.testId}
          type="button"
          data-testid={tab.testId}
          data-selected={String(index === value)}
          onClick={event => onChange(event, index)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  ),
}));
vi.mock('@/[fsd]/features/skill/lib/hooks', () => ({
  useSkillModels: () => ({ defaultModel: DEFAULT_MODEL, isLoadingModels: models.isLoadingModels }),
  useSkillValidationSchema: () => undefined,
}));
vi.mock('@/[fsd]/features/skill/ui', async () => {
  const { useEffect } = await vi.importActual('react');
  return {
    CreateSkillForm: ({ disabled, onOpenFile }) => {
      captured.formDisabled = disabled;
      captured.onOpenFile = onOpenFile;
      useEffect(() => {
        formLifecycle.mounts += 1;
        return () => {
          formLifecycle.unmounts += 1;
        };
      }, []);
      return <div data-testid="skill-form" />;
    },
    SkillFilesPane: ({ files, scope, readOnly, error, isLoading, selectedPath }) => (
      <div
        data-testid="skill-files-pane"
        data-count={files.length}
        data-version={scope.versionId}
        data-read-only={String(readOnly)}
        data-error={error ? error.status : ''}
        data-loading={String(isLoading)}
        data-selected-path={selectedPath ?? ''}
      />
    ),
  };
});

const skill = (llmSettings, meta) => ({
  id: 4,
  entity_name: 'skill',
  entity_meta: { id: 174 },
  entity_settings: { version_id: 8, ...(llmSettings ? { llm_settings: llmSettings } : {}) },
  ...(meta ? { meta } : {}),
});

const savedVersion = (frontmatter, id = 8) => ({ version_details: { id, meta: { frontmatter } } });

describe('SkillEditor initial values', () => {
  afterEach(() => cleanup());

  it('pins the project default model on a version without one', () => {
    render(
      <SkillEditor
        skill={skill()}
        isVisible
      />,
    );

    expect(captured.initialValues.version_details.run_settings.llm_settings).toMatchObject({
      model_name: 'haiku',
      model_project_id: 1,
    });
  });
});

describe('SkillEditor while the models load', () => {
  afterEach(() => {
    cleanup();
    models.isLoadingModels = false;
  });

  it('holds the form back so a late default model cannot reset typed edits', () => {
    models.isLoadingModels = true;
    const { queryByTestId } = render(
      <SkillEditor
        skill={skill()}
        isVisible
      />,
    );

    expect(queryByTestId('skill-form')).toBeNull();
  });
});

describe('SkillEditor save', () => {
  afterEach(() => {
    cleanup();
    captured.onSaved = null;
  });

  it("drops the chat's model so the saved version model takes effect", async () => {
    const onChangeSkillSettings = vi.fn();
    render(
      <SkillEditor
        skill={skill({ model_name: 'sonnet' })}
        isVisible
        onChangeSkillSettings={onChangeSkillSettings}
      />,
    );

    await act(async () => captured.onSaved(savedVersion({}), true));

    const [saved, hasBeenChanged, options] = onChangeSkillSettings.mock.calls[0];
    expect(hasBeenChanged).toBe(true);
    expect(saved.entity_settings).toEqual({ version_id: 8, llm_settings: undefined });
    expect(options).toEqual({ persist: true });
  });

  it('keeps the chat model when the saved version model did not change', async () => {
    const onChangeSkillSettings = vi.fn();
    render(
      <SkillEditor
        skill={skill({ model_name: 'sonnet' })}
        isVisible
        onChangeSkillSettings={onChangeSkillSettings}
      />,
    );

    await act(async () => captured.onSaved(savedVersion({}), false));

    expect(onChangeSkillSettings).not.toHaveBeenCalled();
  });

  it('offers the skill in the ~ menu again once user-invocable: false is removed', async () => {
    const onChangeSkillSettings = vi.fn();
    render(
      <SkillEditor
        skill={skill(undefined, { name: 'style-demo', user_invocable: false })}
        isVisible
        onChangeSkillSettings={onChangeSkillSettings}
      />,
    );

    await act(async () => captured.onSaved(savedVersion({}), false));

    const [saved, hasBeenChanged, options] = onChangeSkillSettings.mock.calls[0];
    expect(hasBeenChanged).toBe(true);
    expect(saved.meta).toEqual({ name: 'style-demo' });
    expect(saved.entity_settings).toEqual({ version_id: 8 });
    expect(options).toEqual({ persist: false });
  });

  it('hides the skill from the ~ menu once user-invocable: false is saved', async () => {
    const onChangeSkillSettings = vi.fn();
    render(
      <SkillEditor
        skill={skill(undefined, { name: 'style-demo' })}
        isVisible
        onChangeSkillSettings={onChangeSkillSettings}
      />,
    );

    await act(async () => captured.onSaved(savedVersion({ 'user-invocable': false }), false));

    expect(onChangeSkillSettings.mock.calls[0][0].meta).toEqual({
      name: 'style-demo',
      user_invocable: false,
    });
  });

  it('shows the saved argument-hint in the composer placeholder', async () => {
    const onChangeSkillSettings = vi.fn();
    render(
      <SkillEditor
        skill={skill(undefined, { name: 'style-demo', argument_hint: '[old]' })}
        isVisible
        onChangeSkillSettings={onChangeSkillSettings}
      />,
    );

    await act(async () => captured.onSaved(savedVersion({ 'argument-hint': '[topic]' }), false));

    expect(onChangeSkillSettings.mock.calls[0][0].meta).toEqual({
      name: 'style-demo',
      argument_hint: '[topic]',
    });
  });

  it('applies a dropped chat model and new flags in one update', async () => {
    const onChangeSkillSettings = vi.fn();
    render(
      <SkillEditor
        skill={skill({ model_name: 'sonnet' }, { name: 'style-demo' })}
        isVisible
        onChangeSkillSettings={onChangeSkillSettings}
      />,
    );

    await act(async () => captured.onSaved(savedVersion({ 'user-invocable': false }), true));

    expect(onChangeSkillSettings).toHaveBeenCalledTimes(1);
    const [saved, , options] = onChangeSkillSettings.mock.calls[0];
    expect(saved.entity_settings).toEqual({ version_id: 8, llm_settings: undefined });
    expect(saved.meta).toEqual({ name: 'style-demo', user_invocable: false });
    expect(options).toEqual({ persist: true });
  });

  it('keeps the flags of the version the chat runs when another version was saved', async () => {
    const onChangeSkillSettings = vi.fn();
    render(
      <SkillEditor
        skill={skill({ model_name: 'sonnet' }, { name: 'style-demo' })}
        isVisible
        onChangeSkillSettings={onChangeSkillSettings}
      />,
    );

    await act(async () => captured.onSaved(savedVersion({ 'user-invocable': false }, 7), true));

    const [saved] = onChangeSkillSettings.mock.calls[0];
    expect(saved.meta).toEqual({ name: 'style-demo' });
    expect(saved.entity_settings).toEqual({ version_id: 8, llm_settings: undefined });
  });

  it('ignores flags saved on a version the chat does not run', async () => {
    const onChangeSkillSettings = vi.fn();
    render(
      <SkillEditor
        skill={skill(undefined, { name: 'style-demo' })}
        isVisible
        onChangeSkillSettings={onChangeSkillSettings}
      />,
    );

    await act(async () => captured.onSaved(savedVersion({ 'user-invocable': false }, 7), false));

    expect(onChangeSkillSettings).not.toHaveBeenCalled();
  });

  it('leaves the participant alone when the flags did not change', async () => {
    const onChangeSkillSettings = vi.fn();
    render(
      <SkillEditor
        skill={skill(undefined, { name: 'style-demo', user_invocable: false })}
        isVisible
        onChangeSkillSettings={onChangeSkillSettings}
      />,
    );

    await act(async () => captured.onSaved(savedVersion({ 'user-invocable': false }), false));

    expect(onChangeSkillSettings).not.toHaveBeenCalled();
  });

  it('leaves the chat alone when it has no model of its own', async () => {
    const onChangeSkillSettings = vi.fn();
    render(
      <SkillEditor
        skill={skill()}
        isVisible
        onChangeSkillSettings={onChangeSkillSettings}
      />,
    );

    await act(async () => captured.onSaved(savedVersion({}), true));

    expect(onChangeSkillSettings).not.toHaveBeenCalled();
  });
});

describe('SkillEditor dirty state', () => {
  afterEach(() => cleanup());

  it('reports clean once closed, not when its callback changes', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = render(
      <SkillEditor
        skill={skill()}
        isVisible
        onDirtyStateChange={first}
      />,
    );
    rerender(
      <SkillEditor
        skill={skill()}
        isVisible
        onDirtyStateChange={second}
      />,
    );
    expect(first).not.toHaveBeenCalledWith(false);

    unmount();

    expect(second).toHaveBeenCalledWith(false);
  });
});

describe('SkillEditor create mode', () => {
  afterEach(() => {
    cleanup();
    captured.onCreated = null;
  });

  it('starts from a blank skill pinned to the default model', () => {
    render(
      <SkillEditor
        isCreateMode
        isVisible
      />,
    );

    expect(captured.title).toBe('Create New Skill');
    expect(captured.initialValues).toMatchObject({ id: null, name: '', description: '' });
    expect(captured.initialValues.version_details.run_settings.llm_settings).toMatchObject({
      model_name: 'haiku',
    });
  });

  it('saves through the create button and reports the created skill', () => {
    const onSkillCreated = vi.fn();
    const { getByTestId, queryByTestId } = render(
      <SkillEditor
        isCreateMode
        isVisible
        onSkillCreated={onSkillCreated}
      />,
    );

    expect(getByTestId('skill-create-button')).toBeTruthy();
    expect(queryByTestId('skill-canvas-model-selector')).toBeNull();
    expect(captured.onCreated).toBe(onSkillCreated);
  });
});

describe('SkillEditor locks the form across the create-to-edit transition', () => {
  afterEach(() => {
    cleanup();
    details.data = undefined;
  });

  const createdSkill = {
    entity_name: 'skill',
    entity_meta: { id: 42 },
    entity_settings: { version_id: 900 },
  };

  it('keeps edits out while the create request is pending', () => {
    render(
      <SkillEditor
        isCreateMode
        isVisible
      />,
    );
    expect(captured.formDisabled).toBe(false);

    act(() => captured.onCreatingChange(true));
    expect(captured.formDisabled).toBe(true);

    act(() => captured.onCreatingChange(false));
    expect(captured.formDisabled).toBe(false);
  });

  it('keeps edits out until the saved skill details arrive', () => {
    const { rerender } = render(
      <SkillEditor
        isCreateMode
        isVisible
      />,
    );

    rerender(
      <SkillEditor
        skill={createdSkill}
        isVisible
      />,
    );
    expect(captured.formDisabled).toBe(true);

    details.data = { id: 42, name: 'triage', version_details: { id: 900 } };
    rerender(
      <SkillEditor
        skill={{ ...createdSkill }}
        isVisible
      />,
    );
    expect(captured.formDisabled).toBe(false);
    expect(captured.initialValues.name).toBe('triage');
  });
});

describe('SkillEditor for a catalog skill', () => {
  afterEach(() => {
    cleanup();
    details.data = undefined;
    details.error = undefined;
    details.isPublic = false;
  });

  const catalogSkill = {
    entity_name: 'skill',
    entity_meta: { id: 178, project_id: 1 },
    entity_settings: { version_id: 202 },
  };
  const publishedDetails = {
    id: 178,
    name: 'e2e-7029-skill-pub',
    version_details: {
      id: 202,
      status: 'published',
      run_settings: { llm_settings: { model_name: 'sonnet', model_project_id: 1, max_tokens: 4096 } },
    },
  };

  it('shows the published model settings and keeps the skill itself read-only', () => {
    details.isPublic = true;
    details.data = publishedDetails;
    const { getByTestId } = render(
      <SkillEditor
        skill={catalogSkill}
        isVisible
      />,
    );

    expect(captured.isPublic).toBe(true);
    expect(captured.error).toBeUndefined();
    expect(captured.formDisabled).toBe(true);
    expect(captured.initialValues.version_details.run_settings.llm_settings).toMatchObject({
      model_name: 'sonnet',
      max_tokens: 4096,
    });
    expect(getByTestId('skill-canvas-model-selector')).toBeTruthy();
  });

  it('offers no save that would write the catalog skill into the selected project', () => {
    details.isPublic = true;
    details.data = publishedDetails;
    captured.onSaved = null;
    render(
      <SkillEditor
        skill={catalogSkill}
        isVisible
      />,
    );

    expect(captured.onSaved).toBeNull();
  });

  it('keeps an own skill editable once its details arrive', () => {
    details.data = { id: 174, version_details: { id: 8 } };
    render(
      <SkillEditor
        skill={skill()}
        isVisible
      />,
    );

    expect(captured.isPublic).toBe(false);
    expect(captured.formDisabled).toBe(false);
  });
});

describe('SkillEditor files tab', () => {
  const FILES = [{ path: 'FORMS.md' }, { path: 'scripts/fill.py' }];

  afterEach(() => {
    cleanup();
    details.data = undefined;
    details.isPublic = false;
    skillFiles.files = [];
    skillFiles.scope = {};
    skillFiles.readOnly = true;
    skillFiles.error = undefined;
    skillFiles.isLoading = false;
    skillFiles.calls = [];
    formLifecycle.mounts = 0;
    formLifecycle.unmounts = 0;
  });

  it('opens a file linked from the instructions on Files', () => {
    details.data = { id: 174, version_details: { id: 8 } };
    skillFiles.files = FILES;
    const { getByTestId } = render(
      <SkillEditor
        skill={skill()}
        isVisible
      />,
    );

    act(() => captured.onOpenFile('scripts/fill.py'));

    expect(getByTestId('skill-canvas-tab-files')).toHaveAttribute('data-selected', 'true');
    expect(getByTestId('skill-files-pane')).toHaveAttribute('data-selected-path', 'scripts/fill.py');
  });

  it('opens on Settings with Files and their count beside it', () => {
    details.data = { id: 174, version_details: { id: 8 } };
    skillFiles.files = FILES;
    const { getByTestId, queryByTestId } = render(
      <SkillEditor
        skill={skill()}
        isVisible
      />,
    );

    expect(getByTestId('skill-canvas-tab-configuration')).toHaveAttribute('data-selected', 'true');
    expect(getByTestId('skill-canvas-tab-configuration')).toHaveTextContent(/^Settings$/);
    expect(getByTestId('skill-canvas-tab-files')).toHaveTextContent('Files – 2');
    expect(getByTestId('skill-form')).toBeTruthy();
    expect(queryByTestId('skill-files-pane')).toBeNull();
  });

  it('shows the files of the participant version on Files, with the form hidden', () => {
    details.data = { id: 174, version_details: { id: 8 } };
    skillFiles.files = FILES;
    skillFiles.scope = { projectId: 2, skillId: 174, versionId: 8 };
    skillFiles.readOnly = false;
    const { getByTestId, queryByTestId } = render(
      <SkillEditor
        skill={skill()}
        isVisible
      />,
    );

    fireEvent.click(getByTestId('skill-canvas-tab-files'));

    const pane = getByTestId('skill-files-pane');
    expect(pane).toHaveAttribute('data-count', '2');
    expect(pane).toHaveAttribute('data-version', '8');
    expect(pane).toHaveAttribute('data-read-only', 'false');
    expect(getByTestId('skill-canvas-configuration')).not.toBeVisible();
    expect(queryByTestId('skill-files-pane')).toBeVisible();
    expect(captured.contentSX).toMatchObject({ padding: 0 });
  });

  it('keeps the form and its unsaved editor text mounted across a visit to Files', () => {
    details.data = { id: 174, version_details: { id: 8 } };
    const { getByTestId } = render(
      <SkillEditor
        skill={skill()}
        isVisible
      />,
    );

    fireEvent.click(getByTestId('skill-canvas-tab-files'));
    fireEvent.click(getByTestId('skill-canvas-tab-configuration'));

    expect(formLifecycle).toEqual({ mounts: 1, unmounts: 0 });
    expect(getByTestId('skill-canvas-configuration')).toBeVisible();
  });

  it('claims no file count while the files load', () => {
    details.data = { id: 174, version_details: { id: 8 } };
    skillFiles.isLoading = true;
    const { getByTestId } = render(
      <SkillEditor
        skill={skill()}
        isVisible
      />,
    );

    expect(getByTestId('skill-canvas-tab-files')).toHaveTextContent(/^Files$/);
    fireEvent.click(getByTestId('skill-canvas-tab-files'));
    expect(getByTestId('skill-files-pane')).toHaveAttribute('data-loading', 'true');
  });

  it('claims no file count when the files could not be read', () => {
    details.data = { id: 188, version_details: { id: 215 } };
    skillFiles.error = { status: 403 };
    const { getByTestId } = render(
      <SkillEditor
        skill={skill()}
        isVisible
      />,
    );

    expect(getByTestId('skill-canvas-tab-files')).toHaveTextContent(/^Files$/);
    fireEvent.click(getByTestId('skill-canvas-tab-files'));
    expect(getByTestId('skill-files-pane')).toHaveAttribute('data-error', '403');
  });

  it('tells the files hook why the skill details failed', () => {
    details.data = undefined;
    details.error = { status: 403 };
    render(
      <SkillEditor
        skill={skill()}
        isVisible
      />,
    );

    expect(skillFiles.calls.at(-1).detailsError).toEqual({ status: 403 });
    details.error = undefined;
  });

  it('asks for files of the pinned version only, never of the version it replaces', () => {
    details.data = { id: 174, version_details: { id: 7 } };
    render(
      <SkillEditor
        skill={skill()}
        isVisible
      />,
    );

    expect(skillFiles.calls.at(-1).details).toBeUndefined();
  });

  it('asks for files once the details of the pinned version arrive', () => {
    details.data = { id: 174, version_details: { id: 8 } };
    render(
      <SkillEditor
        skill={skill()}
        isVisible
      />,
    );

    expect(skillFiles.calls.at(-1).details).toBe(details.data);
  });

  it('asks for files of the loaded skill only, never of the one it replaces', () => {
    details.data = { id: 99, version_details: { id: 3 } };
    render(
      <SkillEditor
        skill={skill()}
        isVisible
      />,
    );

    expect(skillFiles.calls.at(-1).details).toBeUndefined();
  });

  it('returns to Configuration when another skill opens', () => {
    details.data = { id: 174, version_details: { id: 8 } };
    const { getByTestId, rerender } = render(
      <SkillEditor
        skill={skill()}
        isVisible
      />,
    );
    fireEvent.click(getByTestId('skill-canvas-tab-files'));

    details.data = { id: 175, version_details: { id: 9 } };
    rerender(
      <SkillEditor
        skill={{ ...skill(), entity_meta: { id: 175 } }}
        isVisible
      />,
    );

    expect(getByTestId('skill-canvas-tab-configuration')).toHaveAttribute('data-selected', 'true');
  });

  it('has no tabs while creating a skill', () => {
    const { queryByTestId } = render(
      <SkillEditor
        isVisible
        isCreateMode
      />,
    );

    expect(queryByTestId('editor-tabs')).toBeNull();
  });
});
