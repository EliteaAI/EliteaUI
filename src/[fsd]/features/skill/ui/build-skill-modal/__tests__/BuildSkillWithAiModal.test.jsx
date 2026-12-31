// @vitest-environment jsdom
import { createElement } from 'react';

import { FormikContext } from 'formik';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { act, cleanup, render } from '@testing-library/react';

import BuildSkillWithAiModal from '../BuildSkillWithAiModal';

const mocks = vi.hoisted(() => ({
  modalProps: null,
  generateDraft: vi.fn(),
  createSkill: vi.fn(),
  toastError: vi.fn(),
  onSkillCreatedArg: null,
}));

vi.mock('@/[fsd]/entities/edit-entity-with-ai', () => ({
  EDIT_ENTITY_LAYOUTS: { comparison: 'comparison', single: 'single' },
  EDIT_ENTITY_MODES: { edit: 'edit', build: 'build' },
  EditEntityGeneralStep: () => null,
  EditEntityInstructionsStep: () => null,
  EditEntityModal: props => {
    mocks.modalProps = props;
    return null;
  },
}));
vi.mock('@/[fsd]/features/skill/api', () => ({
  useGenerateSkillDraftMutation: () => [mocks.generateDraft, { error: null, reset: vi.fn() }],
}));
vi.mock('@/[fsd]/features/skill/lib/hooks', () => ({
  useCreateSkillFromDraft: args => {
    mocks.onSkillCreatedArg = args?.onSkillCreated;
    return mocks.createSkill;
  },
  useSkillInstructionsMaxLength: () => 1000,
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 2,
  useToast: () => ({ toastError: mocks.toastError }),
}));
vi.mock('@/common/utils', async importOriginal => ({
  ...(await importOriginal()),
  buildErrorMessage: () => 'failed',
}));
vi.mock('../../ai-edit-skill-modal/steps', () => ({ SummaryStep: () => null }));

const formWith = (name = '') => ({
  values: { name, description: '', version_details: { instructions: '' } },
});

const renderModal = (formik, props = {}) =>
  render(
    createElement(
      FormikContext.Provider,
      { value: formik },
      createElement(BuildSkillWithAiModal, { open: true, onClose: vi.fn(), ...props }),
    ),
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.modalProps = null;
});
afterEach(() => cleanup());

describe('BuildSkillWithAiModal', () => {
  it('opens the one-column window with "Create skill" when nothing was typed', () => {
    renderModal(formWith());

    expect(mocks.modalProps.layout).toBe('single');
    expect(mocks.modalProps.saveLabel).toBe('Create skill');
    expect(mocks.modalProps.mode).toBe('build');
    expect(mocks.modalProps.title).toBe('Build with AI');
  });

  it('opens the two-column window when anything was typed', () => {
    renderModal(formWith('pdf-reader'));

    expect(mocks.modalProps.layout).toBe('comparison');
    expect(mocks.modalProps.saveLabel).toBe('Create skill');
    expect(mocks.modalProps.mode).toBe('build');
  });

  it('has a single Create skill button: no Save as Version', () => {
    renderModal(formWith('pdf-reader'));

    expect(mocks.modalProps.onSaveAsVersion).toBeUndefined();
  });

  it('opens the one-column window on the Skills list, where there is no form', () => {
    renderModal(null);

    expect(mocks.modalProps.layout).toBe('single');
  });

  it('passes onSkillCreated to the create hook', () => {
    const onSkillCreated = vi.fn();
    renderModal(formWith(), { onSkillCreated });

    expect(mocks.onSkillCreatedArg).toBe(onSkillCreated);
  });

  it('sends the form input to the model only when something was typed', () => {
    renderModal(formWith('pdf-reader'));
    mocks.modalProps.onGenerate('Make a skill');

    const sent = mocks.generateDraft.mock.calls[0][0];
    expect(sent.projectId).toBe(2);
    expect(sent.user_description).toContain('Make a skill');
    expect(sent.user_description).toContain('Name: pdf-reader');
  });

  it('sends only the prompt when the form is empty', () => {
    renderModal(formWith());
    mocks.modalProps.onGenerate('Make a skill');

    expect(mocks.generateDraft.mock.calls[0][0].user_description).toBe('Make a skill');
  });

  it('shows General, Instructions and Summary once a draft arrives', () => {
    renderModal(formWith());
    expect(mocks.modalProps.steps).toEqual([]);

    act(() => {
      mocks.modalProps.onDraftGenerated({ name: 'x' });
    });

    expect(mocks.modalProps.steps.map(step => step.key)).toEqual(['general', 'instructions', 'summary']);
  });

  it('keeps the window open and reports the failure when creating fails', async () => {
    mocks.createSkill.mockRejectedValue(new Error('boom'));
    renderModal(formWith());

    const result = await mocks.modalProps.onSave({ name: 'x' });

    expect(result).toBe(false);
    expect(mocks.toastError).toHaveBeenCalledWith('failed');
  });

  it('creates the skill with the AI values when the form was empty', async () => {
    mocks.createSkill.mockResolvedValue(undefined);
    renderModal(formWith());

    await mocks.modalProps.onSave({ name: 'ai-name', description: 'AI', instructions: 'AI instructions' });

    const arg = mocks.createSkill.mock.calls[0][0];
    expect(arg.values).toEqual({ name: 'ai-name', description: 'AI', instructions: 'AI instructions' });
  });

  it('keeps the typed value of a field whose "Use suggested" is unchecked', async () => {
    mocks.createSkill.mockResolvedValue(undefined);
    renderModal(formWith('pdf-reader'));

    // Generate first so the snapshot of the form is taken
    mocks.modalProps.onGenerate('Make a skill');
    act(() => {
      mocks.modalProps.onDraftGenerated({});
    });
    const stepProps = { name: 'ai-name', description: 'AI', instructions: 'AI instructions' };
    const rendered = mocks.modalProps.renderStep('general', stepProps, vi.fn(), vi.fn());
    act(() => {
      rendered.props.onToggleField('name');
    });

    await mocks.modalProps.onSave(stepProps);

    expect(mocks.createSkill.mock.calls[0][0].values.name).toBe('pdf-reader');
    expect(mocks.createSkill.mock.calls[0][0].values.description).toBe('AI');
  });
});
