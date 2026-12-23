// @vitest-environment jsdom
import { useFormikContext } from 'formik';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

import AIEditAgentModal from '../AIEditAgentModal';

const mocks = vi.hoisted(() => ({
  onClose: vi.fn(),
  createVersion: vi.fn(),
  associateToolkit: vi.fn(),
  fetchVersion: vi.fn(),
  setValues: vi.fn(),
  resetForm: vi.fn(),
  saveNameDescription: vi.fn(),
  dispatch: vi.fn(),
  setFieldValue: vi.fn(),
  toastError: vi.fn(),
  saveResult: undefined,
  defaultDraft: {
    name: 'AI name',
    description: 'AI description',
    instructions: 'AI instructions',
    suggested_toolkits: [{ id: 8, name: 'Jira toolkit', type: 'jira' }],
    suggested_mcp: [],
    suggested_agents: [],
    suggested_pipelines: [],
    suggested_skills: [],
  },
  draft: undefined,
}));

vi.mock('formik', () => ({ useFormikContext: vi.fn() }));
vi.mock('react-redux', () => ({ useDispatch: () => mocks.dispatch }));
vi.mock('react-dom', async importOriginal => ({ ...(await importOriginal()), flushSync: fn => fn() }));

vi.mock('@/[fsd]/entities/edit-entity-with-ai', () => ({
  EditEntityGeneralStep: () => null,
  EditEntityInstructionsStep: () => null,
  resolveEntityType: item => item.type,
  VersionNameDialog: ({ open, name, onNameChange, onConfirm }) =>
    open ? (
      <div>
        <input
          data-testid="version-name"
          value={name}
          onChange={e => onNameChange(e.target.value)}
        />
        <button
          data-testid="confirm-version"
          onClick={onConfirm}
        />
      </div>
    ) : null,
  getSuggestedToolKeys: draft => new Set((draft?.suggested_toolkits || []).map(t => `toolkit:${t.id}`)),
  snapshotCurrentTools: (tools = [], skills = []) => [
    ...tools,
    ...skills.map(s => ({ ...s, id: s.skill_id, type: 'skill' })),
  ],
  EditEntityModal: ({ onSave, onSaveAsVersion, onGenerate, onDraftGenerated, saveLabel }) => (
    <div>
      <span data-testid="save-label">{saveLabel}</span>
      <button
        data-testid="generate"
        onClick={() => {
          onGenerate('describe');
          onDraftGenerated(mocks.draft);
        }}
      />
      <button
        data-testid="save"
        onClick={async () => {
          mocks.saveResult = await onSave(mocks.draft);
        }}
      />
      <button
        data-testid="save-as-version"
        onClick={() => onSaveAsVersion(mocks.draft)}
      />
    </div>
  ),
}));
vi.mock('@/[fsd]/features/agent/api', () => ({
  useGenerateAgentDraftMutation: () => [vi.fn(), { error: null, reset: vi.fn() }],
}));
vi.mock('@/[fsd]/features/agent/lib/constants', () => ({
  EDIT_STEP_KEYS: {},
  DEFAULT_AGENT_FIELD_FLAGS: {
    name: true,
    description: true,
    instructions: true,
    welcome_message: true,
    conversation_starters: true,
  },
}));
vi.mock('@/[fsd]/features/agent/lib/helpers', () => ({
  AgentAIEditionStepsHelpers: { computeVisibleSteps: () => [] },
}));
vi.mock('@/[fsd]/features/agent/lib/hooks', () => ({ useAttachSuggestedSkills: () => vi.fn() }));
vi.mock('@/[fsd]/features/agent/lib/hooks/useSaveApplicationNameDescription.hooks', () => ({
  useSaveApplicationNameDescription: () => mocks.saveNameDescription,
}));
vi.mock('@/[fsd]/features/skill', () => ({
  useGetApplicationSkillsQuery: () => ({ data: undefined }),
  useLazyGetApplicationSkillsQuery: () => [vi.fn().mockResolvedValue({ data: { skills: [] } })],
  useLazySkillDetailsQuery: () => [vi.fn()],
  useUpdateSkillRelationMutation: () => [vi.fn()],
}));
vi.mock('@/[fsd]/shared/lib/constants', () => ({
  ModalConstants: { MODAL_VARIANT: { simple: 'simple' }, MODAL_ICON_TYPE: { success: 'success' } },
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 3,
  useToast: () => ({ toastWarning: vi.fn(), toastError: mocks.toastError, toastSuccess: vi.fn() }),
}));
vi.mock('@/api', () => ({
  useLazyApplicationDetailsQuery: () => [vi.fn().mockResolvedValue({ data: null })],
  useLazyGetApplicationVersionDetailQuery: () => [mocks.fetchVersion],
  useToolkitAssociateMutation: () => [mocks.associateToolkit],
  useUpdateApplicationRelationMutation: () => [vi.fn()],
}));
vi.mock('@/common/applicationUtils', () => ({ filterEmptyStrings: list => (list || []).filter(Boolean) }));
vi.mock('@/common/utils', () => ({ buildErrorMessage: () => 'failed' }));
vi.mock('@/hooks/application/useAgentPipelineAssociation', () => ({ mapAssociationError: () => 'failed' }));
vi.mock('@/hooks/application/useSaveNewVersion', () => ({
  default: options => {
    mocks.saveNewVersionOptions = options;
    return { onCreateNewVersion: mocks.createVersion };
  },
}));
vi.mock('../steps', () => ({
  SummaryStep: () => null,
  ToolsSkillsStep: () => null,
  UserInteractionStep: () => null,
}));

const renderModal = (props = {}) =>
  render(
    <AIEditAgentModal
      open
      onClose={mocks.onClose}
      {...props}
    />,
  );

const saveAsVersion = async () => {
  renderModal();
  fireEvent.click(screen.getByTestId('save-as-version'));
  fireEvent.change(await screen.findByTestId('version-name'), { target: { value: 'v2' } });
  fireEvent.click(screen.getByTestId('confirm-version'));
};

describe('AIEditAgentModal saving', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.createVersion.mockResolvedValue({ data: { id: 77 } });
    mocks.associateToolkit.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    mocks.fetchVersion.mockResolvedValue({ data: { tools: [{ id: 8, type: 'jira' }] } });
    mocks.saveResult = undefined;
    mocks.draft = mocks.defaultDraft;
    mocks.saveNameDescription.mockResolvedValue(true);
    vi.mocked(useFormikContext).mockReturnValue({
      values: {
        id: 45,
        name: 'Old name',
        versions: [{ id: 50, name: 'base' }],
        version_details: { id: 50, agent_type: 'openai', instructions: 'old', tools: [] },
      },
      initialValues: {
        id: 45,
        name: 'Old name',
        version_details: { id: 50, agent_type: 'openai', instructions: 'old', tools: [] },
      },
      setFieldValue: mocks.setFieldValue,
      setValues: mocks.setValues,
      resetForm: mocks.resetForm,
    });
  });

  describe('Save as Version', () => {
    it('hands the new version to onVersionCreated, keeping the version fields of the form, as a normal save does', () => {
      const onVersionCreated = vi.fn();
      renderModal({ onVersionCreated });

      expect(mocks.saveNewVersionOptions.onVersionCreated).toBeTypeOf('function');
      mocks.saveNewVersionOptions.onVersionCreated({ id: 77 });

      expect(onVersionCreated).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 45,
          version_details: expect.objectContaining({
            id: 77,
            agent_type: 'openai',
            instructions: 'old',
          }),
        }),
      );
    });

    it('creates the version first and saves name and description only after it succeeded', async () => {
      const order = [];
      mocks.createVersion.mockImplementation(async () => {
        order.push('create version');
        return { data: { id: 77 } };
      });
      mocks.saveNameDescription.mockImplementation(async () => order.push('save name and description'));

      await saveAsVersion();

      await waitFor(() => expect(mocks.onClose).toHaveBeenCalled());
      expect(order).toEqual(['create version', 'save name and description']);
      expect(mocks.saveNameDescription).toHaveBeenCalledWith(
        expect.objectContaining({ applicationId: 45, name: 'AI name', description: 'AI description' }),
      );
    });

    it('saves nothing and stays open when the version cannot be created', async () => {
      mocks.createVersion.mockResolvedValue({ error: { status: 400 } });

      await saveAsVersion();

      await waitFor(() => expect(mocks.createVersion).toHaveBeenCalled());
      expect(mocks.saveNameDescription).not.toHaveBeenCalled();
      expect(mocks.onClose).not.toHaveBeenCalled();
    });

    it('puts the version fields of the form back when the version cannot be created', async () => {
      mocks.createVersion.mockResolvedValue({ error: { status: 400 } });

      await saveAsVersion();

      await waitFor(() =>
        expect(mocks.setFieldValue).toHaveBeenCalledWith('version_details.instructions', 'old'),
      );
    });
  });

  describe('Apply without Saving', () => {
    it('is the label of the main button', () => {
      renderModal();

      expect(screen.getByTestId('save-label')).toHaveTextContent('Apply without Saving');
    });

    it('writes the applied fields into the form and saves nothing', async () => {
      renderModal();

      fireEvent.click(screen.getByTestId('save'));

      await waitFor(() =>
        expect(mocks.setFieldValue).toHaveBeenCalledWith('version_details.instructions', 'AI instructions'),
      );
      expect(mocks.setFieldValue).toHaveBeenCalledWith('name', 'AI name');
      expect(mocks.saveNameDescription).not.toHaveBeenCalled();
      expect(mocks.createVersion).not.toHaveBeenCalled();
      expect(mocks.resetForm).not.toHaveBeenCalled();
      expect(mocks.associateToolkit).not.toHaveBeenCalled();
    });

    it('attaches the selected tools, then moves the saved baseline so Discard keeps them and nothing else', async () => {
      renderModal();
      fireEvent.click(screen.getByTestId('generate'));

      fireEvent.click(screen.getByTestId('save'));

      await waitFor(() => expect(mocks.associateToolkit).toHaveBeenCalledTimes(1));
      expect(mocks.associateToolkit).toHaveBeenCalledWith(
        expect.objectContaining({ toolkitId: 8, entity_version_id: 50, has_relation: true }),
      );
      await waitFor(() => expect(mocks.resetForm).toHaveBeenCalled());
      const baseline = mocks.resetForm.mock.calls[0][0].values;
      expect(baseline.version_details.tools).toEqual([{ id: 8, type: 'jira' }]);
      expect(baseline.version_details.instructions).toBe('old');
      // Discard detaches what was attached, so it is remembered
      expect(mocks.dispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: [expect.objectContaining({ kind: 'toolkit', toolkitId: 8, versionId: 50 })],
        }),
      );
      expect(mocks.setValues.mock.calls[0][0].version_details.tools).toEqual([{ id: 8, type: 'jira' }]);
      expect(mocks.setFieldValue).toHaveBeenCalledWith('version_details.instructions', 'AI instructions');
    });

    it('hands the suggested toolkit its name, type and description, so the new tool is not listed as a bare id', async () => {
      mocks.draft = {
        ...mocks.draft,
        suggested_toolkits: [{ id: 8, name: 'Jira toolkit', type: 'jira', description: 'Tracks issues' }],
      };
      renderModal();
      fireEvent.click(screen.getByTestId('generate'));

      fireEvent.click(screen.getByTestId('save'));

      await waitFor(() => expect(mocks.associateToolkit).toHaveBeenCalledTimes(1));
      expect(mocks.associateToolkit).toHaveBeenCalledWith(
        expect.objectContaining({
          toolkitId: 8,
          toolkitName: 'Jira toolkit',
          toolkitType: 'jira',
          toolkitDescription: 'Tracks issues',
        }),
      );
    });

    it('does not name the toolkit it removes, since the cache only needs the id to drop it', async () => {
      const values = {
        id: 45,
        name: 'Old name',
        versions: [{ id: 50, name: 'base' }],
        version_details: {
          id: 50,
          agent_type: 'openai',
          instructions: 'old',
          tools: [{ id: 3, type: 'github', settings: { selected_tools: [] } }],
        },
      };
      vi.mocked(useFormikContext).mockReturnValue({
        values,
        initialValues: values,
        setFieldValue: mocks.setFieldValue,
        setValues: mocks.setValues,
        resetForm: mocks.resetForm,
      });
      renderModal();
      fireEvent.click(screen.getByTestId('generate'));

      fireEvent.click(screen.getByTestId('save'));

      await waitFor(() =>
        expect(mocks.associateToolkit).toHaveBeenCalledWith(
          expect.objectContaining({ toolkitId: 3, has_relation: false }),
        ),
      );
      const removeCall = mocks.associateToolkit.mock.calls
        .map(([args]) => args)
        .find(args => args.toolkitId === 3);
      expect(removeCall).not.toHaveProperty('toolkitName');
    });

    it('refreshes the top-level tools of the Chat form too, so the form does not reinitialize and drop the applied text', async () => {
      const chatValues = {
        id: 45,
        name: 'Old name',
        tools: [],
        versions: [{ id: 50, name: 'base' }],
        version_details: { id: 50, agent_type: 'openai', instructions: 'old', tools: [] },
      };
      vi.mocked(useFormikContext).mockReturnValue({
        values: chatValues,
        initialValues: chatValues,
        setFieldValue: mocks.setFieldValue,
        setValues: mocks.setValues,
        resetForm: mocks.resetForm,
      });
      renderModal();
      fireEvent.click(screen.getByTestId('generate'));

      fireEvent.click(screen.getByTestId('save'));

      await waitFor(() => expect(mocks.resetForm).toHaveBeenCalled());
      const freshTools = [{ id: 8, type: 'jira' }];
      const baseline = mocks.resetForm.mock.calls[0][0].values;
      expect(baseline.tools).toEqual(freshTools);
      expect(baseline.version_details.tools).toEqual(freshTools);
      expect(mocks.setValues.mock.calls[0][0].tools).toEqual(freshTools);
      expect(mocks.setValues.mock.calls[0][0].version_details.tools).toEqual(freshTools);
    });

    it('does not add top-level tools to a form that has none, as on the full agent page', async () => {
      renderModal();
      fireEvent.click(screen.getByTestId('generate'));

      fireEvent.click(screen.getByTestId('save'));

      await waitFor(() => expect(mocks.resetForm).toHaveBeenCalled());
      expect(mocks.resetForm.mock.calls[0][0].values).not.toHaveProperty('tools');
      expect(mocks.setValues.mock.calls[0][0]).not.toHaveProperty('tools');
    });

    it('remembers a toolkit it removed, with its selected tools, so Discard can attach it again', async () => {
      const values = {
        id: 45,
        name: 'Old name',
        versions: [{ id: 50, name: 'base' }],
        version_details: {
          id: 50,
          agent_type: 'openai',
          instructions: 'old',
          tools: [{ id: 3, type: 'github', settings: { selected_tools: ['read_file'] } }],
        },
      };
      vi.mocked(useFormikContext).mockReturnValue({
        values,
        initialValues: values,
        setFieldValue: mocks.setFieldValue,
        setValues: mocks.setValues,
        resetForm: mocks.resetForm,
      });
      renderModal();
      fireEvent.click(screen.getByTestId('generate'));

      fireEvent.click(screen.getByTestId('save'));

      await waitFor(() =>
        expect(mocks.associateToolkit).toHaveBeenCalledWith(
          expect.objectContaining({ toolkitId: 3, has_relation: false }),
        ),
      );
      await waitFor(() =>
        expect(mocks.dispatch).toHaveBeenCalledWith(
          expect.objectContaining({
            type: expect.stringContaining('addRemovedAttachments'),
            payload: [
              expect.objectContaining({
                kind: 'toolkit',
                toolkitId: 3,
                versionId: 50,
                selectedTools: ['read_file'],
              }),
            ],
          }),
        ),
      );
    });

    it('does not remember anything when nothing was attached', async () => {
      renderModal();

      fireEvent.click(screen.getByTestId('save'));

      await waitFor(() => expect(mocks.setFieldValue).toHaveBeenCalled());
      expect(mocks.dispatch).not.toHaveBeenCalled();
    });

    it('stays open and applies no field when the agent cannot be refreshed after the tools changed', async () => {
      mocks.fetchVersion.mockResolvedValue({ data: undefined });
      renderModal();
      fireEvent.click(screen.getByTestId('generate'));

      fireEvent.click(screen.getByTestId('save'));

      await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
      expect(mocks.saveResult).toBe(false);
      expect(mocks.setFieldValue).not.toHaveBeenCalled();
    });
  });
});
