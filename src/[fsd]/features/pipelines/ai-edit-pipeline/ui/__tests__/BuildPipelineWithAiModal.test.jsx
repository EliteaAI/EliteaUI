// @vitest-environment jsdom
import { createElement } from 'react';

import { FormikContext } from 'formik';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { act, cleanup, render } from '@testing-library/react';

import BuildPipelineWithAiModal from '../BuildPipelineWithAiModal';

const mocks = vi.hoisted(() => ({
  modalProps: null,
  generateDraft: vi.fn(),
  createPipeline: vi.fn(),
  buildAttachments: vi.fn(),
  toastError: vi.fn(),
  yamlCode: '',
  isYamlCodeDirty: false,
}));

vi.mock('react-redux', () => ({
  useSelector: selector => selector({}),
}));
vi.mock('@/slices/pipeline', () => ({ selectActivePipeline: () => ({ yamlCode: mocks.yamlCode }) }));
vi.mock('@/pages/Pipelines/useIsPipelineYamlCodeDirty', () => ({ default: () => mocks.isYamlCodeDirty }));
vi.mock('@/[fsd]/entities/edit-entity-with-ai', () => ({
  EDIT_ENTITY_LAYOUTS: { comparison: 'comparison', single: 'single' },
  EDIT_ENTITY_MODES: { edit: 'edit', build: 'build' },
  EditEntityGeneralStep: () => null,
  EditEntityModal: props => {
    mocks.modalProps = props;
    return null;
  },
}));
vi.mock('@/[fsd]/features/agent/ui/ai-edit-agent-modal/steps', () => ({ UserInteractionStep: () => null }));
vi.mock('@/[fsd]/features/pipelines/api/generatePipelineApi', () => ({
  useGeneratePipelineDraftMutation: () => [mocks.generateDraft, { error: null, reset: vi.fn() }],
}));
vi.mock('@/[fsd]/features/pipelines/lib/helpers', () => ({
  toggleSet: setter => id =>
    setter(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 2,
  useToast: () => ({ toastError: mocks.toastError }),
}));
vi.mock('@/common/utils', () => ({ buildErrorMessage: () => 'failed' }));
vi.mock('../../lib/hooks', () => ({
  useCreatePipelineFromDraft: () => mocks.createPipeline,
  useSuggestedAttachments: () => mocks.buildAttachments,
}));
vi.mock('../../lib/helpers', async importOriginal => ({
  ...(await importOriginal()),
  toEditorYaml: yaml => `editor:${yaml}`,
}));
vi.mock('../PipelineDraftWarnings', () => ({ default: () => null }));
vi.mock('../PipelineSummaryStep', () => ({ default: () => null }));
vi.mock('../PipelineToolsDiffStep', () => ({ default: () => null }));
vi.mock('../PipelineYamlFlowStep', () => ({ default: () => null }));

const formWith = (values = {}, dirty = false) => ({
  dirty,
  values: { name: '', description: '', version_details: { tools: [] }, ...values },
});

const renderModal = (formik, props = {}) =>
  render(
    createElement(
      FormikContext.Provider,
      { value: formik },
      createElement(BuildPipelineWithAiModal, { open: true, onClose: vi.fn(), ...props }),
    ),
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.modalProps = null;
  mocks.yamlCode = '';
  mocks.isYamlCodeDirty = false;
  mocks.buildAttachments.mockResolvedValue([]);
});
afterEach(() => cleanup());

describe('BuildPipelineWithAiModal', () => {
  it('opens the one-column window with "Create pipeline" on the Pipelines list, where there is no form', () => {
    renderModal(null);

    expect(mocks.modalProps.layout).toBe('single');
    expect(mocks.modalProps.saveLabel).toBe('Create pipeline');
    expect(mocks.modalProps.mode).toBe('build');
    expect(mocks.modalProps.title).toBe('Build with AI');
  });

  it('opens the one-column window on a create page that was not changed, even with the pre-filled name', () => {
    renderModal(formWith({ name: 'Pipeline 1' }, false));

    expect(mocks.modalProps.layout).toBe('single');
  });

  it('opens the two-column window with "Create pipeline" when the form was changed', () => {
    renderModal(formWith({ name: 'My flow' }, true));

    expect(mocks.modalProps.layout).toBe('comparison');
    expect(mocks.modalProps.saveLabel).toBe('Create pipeline');
  });

  it('opens the two-column window when only the YAML was changed', () => {
    mocks.isYamlCodeDirty = true;
    mocks.yamlCode = 'nodes: [x]';
    renderModal(formWith());

    expect(mocks.modalProps.layout).toBe('comparison');
  });

  it('sends the form input, including the YAML, to the model only when something was changed', () => {
    mocks.yamlCode = 'nodes: [x]';
    renderModal(formWith({ name: 'My flow' }, true));
    mocks.modalProps.onGenerate('Make a pipeline');

    const sent = mocks.generateDraft.mock.calls[0][0];
    expect(sent.projectId).toBe(2);
    expect(sent.user_description).toContain('Make a pipeline');
    expect(sent.user_description).toContain('Name: My flow');
    expect(sent.user_description).toContain('Pipeline YAML: nodes: [x]');
  });

  it('shows every step, and Tools & Skills only when something is suggested', () => {
    renderModal(null);
    expect(mocks.modalProps.steps).toEqual([]);

    let result;
    act(() => {
      result = mocks.modalProps.onDraftGenerated({ pipeline_yaml: 'nodes: []' });
    });
    expect(result.pipeline_yaml).toBe('editor:nodes: []');
    expect(mocks.modalProps.steps.map(step => step.key)).toEqual([
      'general',
      'yaml-flow',
      'user-interaction',
      'summary',
    ]);

    act(() => {
      mocks.modalProps.onDraftGenerated({ suggested_skills: [{ id: 1 }] });
    });
    expect(mocks.modalProps.steps.map(step => step.key)).toContain('tools-skills');
  });

  it('creates the pipeline with the AI values and the ticked suggestions', async () => {
    mocks.createPipeline.mockResolvedValue(undefined);
    mocks.buildAttachments.mockResolvedValue([{ id: 'attached' }]);
    renderModal(null);
    act(() => {
      mocks.modalProps.onDraftGenerated({ suggested_skills: [{ id: 4 }] });
    });

    await act(async () => {
      await mocks.modalProps.onSave({
        name: 'AI name',
        description: 'AI description',
        pipeline_yaml: 'nodes: ai',
        welcome_message: 'hi',
        conversation_starters: ['a'],
        suggested_skills: [{ id: 4 }],
      });
    });

    const arg = mocks.createPipeline.mock.calls[0][0];
    expect(arg.values).toEqual({
      name: 'AI name',
      description: 'AI description',
      pipeline_yaml: 'nodes: ai',
      welcome_message: 'hi',
      conversation_starters: ['a'],
    });
    expect(arg.tools).toEqual([{ id: 'attached' }]);
    expect(arg.skills).toEqual([{ id: 4 }]);
  });

  it('keeps the tools the user already attached on the create page', async () => {
    mocks.createPipeline.mockResolvedValue(undefined);
    mocks.buildAttachments.mockResolvedValue([{ id: 'new' }]);
    renderModal(formWith({ name: 'x', version_details: { tools: [{ id: 'old' }] } }, true));
    mocks.modalProps.onGenerate('go');

    await act(async () => {
      await mocks.modalProps.onSave({ name: 'AI' });
    });

    expect(mocks.createPipeline.mock.calls[0][0].tools).toEqual([{ id: 'old' }, { id: 'new' }]);
  });

  it('keeps the window open and reports the failure when creating fails', async () => {
    mocks.createPipeline.mockRejectedValue(new Error('boom'));
    renderModal(null);

    let result;
    await act(async () => {
      result = await mocks.modalProps.onSave({ name: 'x' });
    });

    expect(result).toBe(false);
    expect(mocks.toastError).toHaveBeenCalledWith('failed');
  });
});
