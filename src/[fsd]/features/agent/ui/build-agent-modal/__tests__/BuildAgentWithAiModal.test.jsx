// @vitest-environment jsdom
import { createElement } from 'react';

import { FormikContext } from 'formik';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { act, cleanup, render } from '@testing-library/react';

import BuildAgentWithAiModal from '../BuildAgentWithAiModal';

const mocks = vi.hoisted(() => ({
  modalProps: null,
  generateDraft: vi.fn(),
  createAgent: vi.fn(),
  toastError: vi.fn(),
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
vi.mock('@/[fsd]/features/agent/api', () => ({
  useGenerateAgentDraftMutation: () => [mocks.generateDraft, { error: null, reset: vi.fn() }],
}));
vi.mock('@/[fsd]/features/agent/lib/hooks', () => ({ useCreateAgentFromDraft: () => mocks.createAgent }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 2,
  useToast: () => ({ toastError: mocks.toastError }),
}));
vi.mock('@/common/utils', async importOriginal => ({
  ...(await importOriginal()),
  buildErrorMessage: () => 'failed',
}));
vi.mock('../../ai-edit-agent-modal/steps', () => ({
  SummaryStep: () => null,
  ToolsSkillsStep: () => null,
  UserInteractionStep: () => null,
}));

const formWith = (name = '') => ({
  values: { name, description: '', version_details: { instructions: '' } },
});

const renderModal = (formik, props = {}) =>
  render(
    createElement(
      FormikContext.Provider,
      { value: formik },
      createElement(BuildAgentWithAiModal, { open: true, onClose: vi.fn(), ...props }),
    ),
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.modalProps = null;
});
afterEach(() => cleanup());

describe('BuildAgentWithAiModal', () => {
  it('opens the one-column window with "Create" when nothing was typed', () => {
    renderModal(formWith());

    expect(mocks.modalProps.layout).toBe('single');
    expect(mocks.modalProps.saveLabel).toBe('Create agent');
    expect(mocks.modalProps.mode).toBe('build');
    expect(mocks.modalProps.title).toBe('Build with AI');
  });

  it('opens the two-column window with "Create agent" when anything was typed', () => {
    renderModal(formWith('HR'));

    expect(mocks.modalProps.layout).toBe('comparison');
    expect(mocks.modalProps.saveLabel).toBe('Create agent');
  });

  it('opens the one-column window on the Agents list, where there is no form', () => {
    renderModal(null);

    expect(mocks.modalProps.layout).toBe('single');
  });

  it('sends the form input to the model only when something was typed', () => {
    renderModal(formWith('HR'));
    mocks.modalProps.onGenerate('Make an agent');

    const sent = mocks.generateDraft.mock.calls[0][0];
    expect(sent.projectId).toBe(2);
    expect(sent.user_description).toContain('Make an agent');
    expect(sent.user_description).toContain('Name: HR');
  });

  it('shows every step, and Tools & Skills only when something is suggested', () => {
    renderModal(formWith());
    expect(mocks.modalProps.steps).toEqual([]);

    act(() => {
      mocks.modalProps.onDraftGenerated({ name: 'x' });
    });
    expect(mocks.modalProps.steps.map(step => step.key)).toEqual([
      'general',
      'instructions',
      'user-interaction',
      'summary',
    ]);

    act(() => {
      mocks.modalProps.onDraftGenerated({ suggested_skills: [{ id: 1 }] });
    });
    expect(mocks.modalProps.steps.map(step => step.key)).toContain('tools-skills');
  });

  it('keeps the window open and reports the failure when creating fails', async () => {
    mocks.createAgent.mockRejectedValue(new Error('boom'));
    renderModal(formWith());

    const result = await mocks.modalProps.onSave({ name: 'x' });

    expect(result).toBe(false);
    expect(mocks.toastError).toHaveBeenCalledWith('failed');
  });

  it('creates the agent with the AI values when the form was empty', async () => {
    mocks.createAgent.mockResolvedValue(undefined);
    renderModal(formWith());

    await mocks.modalProps.onSave({ name: 'AI name', instructions: 'AI instructions' });

    const arg = mocks.createAgent.mock.calls[0][0];
    expect(arg.values.name).toBe('AI name');
    expect(arg.values.instructions).toBe('AI instructions');
    expect(arg.selected).toEqual({ toolkits: [], applications: [], skills: [] });
  });
});
