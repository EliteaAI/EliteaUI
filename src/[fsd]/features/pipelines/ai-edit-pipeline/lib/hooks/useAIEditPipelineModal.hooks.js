import { useCallback, useMemo, useRef, useState } from 'react';

import { useFormikContext } from 'formik';
import YAML from 'js-yaml';
import { useDispatch, useStore } from 'react-redux';

import { useFieldApplyFlags } from '@/[fsd]/entities/edit-entity-with-ai/lib/hooks/useFieldApplyFlags.hooks';
import { useSaveApplicationNameDescription } from '@/[fsd]/features/agent/lib/hooks/useSaveApplicationNameDescription.hooks';
import { useGeneratePipelineDraftMutation } from '@/[fsd]/features/pipelines/api/generatePipelineApi';
import { FlowEditorHelpers } from '@/[fsd]/features/pipelines/flow-editor/lib/helpers';
import { toggleSet } from '@/[fsd]/features/pipelines/lib/helpers';
import { pipelineSkillAttachmentsActions } from '@/[fsd]/features/pipelines/model';
import { getAttachmentKey } from '@/[fsd]/features/pipelines/tool-picker/lib/helpers/attachmentDiff.helpers';
import { useGetApplicationSkillsQuery } from '@/[fsd]/features/skill';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import useSaveNewVersion from '@/hooks/application/useSaveNewVersion';
import { calculateNodesAndEdges } from '@/pages/Pipelines/useSavePipeline';
import { actions, selectActivePipeline } from '@/slices/pipeline';
import { actions as editorActions } from '@/slices/pipelineEditor';

import { DEFAULT_PIPELINE_FIELD_FLAGS } from '../constants/aiEditPipeline.constants';
import {
  applyDraftFlags,
  computeInitialSelections,
  getRemoveId,
  normaliseCurrentTool,
  skillSelectionKey,
  toEditorYaml,
  withoutAttachedSkills,
} from '../helpers';
import { useAttachSkills } from './useAttachSkills.hooks';
import { useSuggestedAttachments } from './useSuggestedAttachments.hooks';

const CANVAS_SETTLE_INTERVAL_MS = 100;
const CANVAS_SETTLE_MAX_CHECKS = 30;

export const useAIEditPipelineModal = ({ onClose, onVersionCreated }) => {
  const formik = useFormikContext();
  const dispatch = useDispatch();
  const store = useStore();
  const projectId = useSelectedProjectId();
  const { toastError, toastSuccess } = useToast();

  const onCreateNewVersionRef = useRef(null);

  const [generateDraft, { error: generateError, reset: resetGenerate }] = useGeneratePipelineDraftMutation();

  const buildSuggestedAttachments = useSuggestedAttachments();
  const attachSkills = useAttachSkills();
  const versionId = formik.values?.version_details?.id;
  const { data: versionSkills } = useGetApplicationSkillsQuery(
    { projectId, appVersionId: versionId },
    { skip: !projectId || !versionId },
  );

  const [showVersionModal, setShowVersionModal] = useState(false);
  const [versionName, setVersionName] = useState('');
  const [isSavingAsVersion, setIsSavingAsVersion] = useState(false);
  const pendingDraftRef = useRef(null);

  const [addToolkitIds, setAddToolkitIds] = useState(new Set());
  const [addMcpIds, setAddMcpIds] = useState(new Set());
  const [addAgentIds, setAddAgentIds] = useState(new Set());
  const [addPipelineIds, setAddPipelineIds] = useState(new Set());
  const [addSkillIds, setAddSkillIds] = useState(new Set());
  const [removeToolRecordIds, setRemoveToolRecordIds] = useState(new Set());
  const { fieldApplyFlags, handleToggleField, resetFieldApplyFlags } = useFieldApplyFlags(
    DEFAULT_PIPELINE_FIELD_FLAGS,
  );

  const handleToggleAddToolkit = useCallback(id => toggleSet(setAddToolkitIds)(id), []);
  const handleToggleAddMcp = useCallback(id => toggleSet(setAddMcpIds)(id), []);
  const handleToggleAddAgent = useCallback(id => toggleSet(setAddAgentIds)(id), []);
  const handleToggleAddPipeline = useCallback(id => toggleSet(setAddPipelineIds)(id), []);
  const handleToggleAddSkill = useCallback(id => toggleSet(setAddSkillIds)(id), []);
  const handleToggleRemoveTool = useCallback(id => toggleSet(setRemoveToolRecordIds)(id), []);

  const currentTools = useMemo(
    () => formik.values?.version_details?.tools || [],
    [formik.values?.version_details?.tools],
  );

  // The skills the pipeline has attached now, shaped like its tools, so the Summary lists them as well
  const currentSkills = useMemo(
    () => (versionSkills?.skills || []).map(s => ({ ...s, id: s.skill_id, type: 'skill' })),
    [versionSkills?.skills],
  );

  const { onCreateNewVersion } = useSaveNewVersion({
    toastError,
    toastSuccess,
    applicationId: formik.values?.id,
    versionDetails: {
      ...formik.values?.version_details,
      id: undefined,
    },
    sourceVersionId: formik.values?.version_details?.id,
    webhook_secret: formik.values?.webhook_secret,
    // Same shape as a normal save: the form's version fields with the new id
    onVersionCreated: newVersion =>
      onVersionCreated?.({
        ...formik.values,
        version_details: { ...formik.values?.version_details, id: newVersion?.id },
      }),
  });

  onCreateNewVersionRef.current = onCreateNewVersion;

  // Saves the name and description of the pipeline, which belong to it and not to a version
  const saveNameDescription = useSaveApplicationNameDescription();

  const handleGenerate = useCallback(
    description =>
      generateDraft({
        projectId,
        user_description: description,
        pipeline_id: formik.values?.id,
        version_id: formik.values?.version_details?.id,
        llm_settings: formik.values?.version_details?.llm_settings,
      }),
    [generateDraft, projectId, formik.values],
  );

  const handleDraftGenerated = useCallback(
    generatedDraft => {
      const attachedSkillIds = new Set((versionSkills?.skills || []).map(s => s.skill_id));
      const draftData = withoutAttachedSkills(generatedDraft, attachedSkillIds);
      const selections = computeInitialSelections(draftData, formik.values?.version_details?.tools);
      setAddToolkitIds(selections.addToolkitIds);
      setAddMcpIds(selections.addMcpIds);
      setAddAgentIds(selections.addAgentIds);
      setAddPipelineIds(selections.addPipelineIds);
      setAddSkillIds(selections.addSkillIds);
      setRemoveToolRecordIds(selections.removeToolRecordIds);
      resetFieldApplyFlags();
      return { ...draftData, pipeline_yaml: toEditorYaml(draftData.pipeline_yaml) };
    },
    [formik.values?.version_details?.tools, resetFieldApplyFlags, versionSkills?.skills],
  );

  const handleSave = useCallback(
    async rawDraft => {
      // A field whose "Apply changes" is off keeps its current value
      const draftData = applyDraftFlags(rawDraft, fieldApplyFlags);

      if (draftData.name) await formik.setFieldValue('name', draftData.name);
      if (draftData.description != null) await formik.setFieldValue('description', draftData.description);
      if (draftData.welcome_message != null)
        await formik.setFieldValue('version_details.welcome_message', draftData.welcome_message);
      if (draftData.conversation_starters != null)
        await formik.setFieldValue('version_details.conversation_starters', draftData.conversation_starters);

      if (draftData.pipeline_yaml != null) {
        const newYaml = draftData.pipeline_yaml;
        await formik.setFieldValue('version_details.instructions', newYaml);

        // The canvas reads the pipeline from Redux, so the draft is loaded there too. Nodes keep their
        // position on the canvas; only the ones the draft adds are arranged.
        const {
          orientation,
          layout_version: layoutVersion,
          nodes: flowNodes = [],
        } = formik.values?.version_details?.pipeline_settings || {};
        const { nodes, edges } = calculateNodesAndEdges(newYaml, orientation, flowNodes);
        let yamlJsonObject = {};
        try {
          yamlJsonObject = YAML.load(newYaml) || {};
        } catch {
          // an unparsable draft leaves an empty canvas, as the YAML editor does
        }
        dispatch(editorActions.resetPipelineEditor());
        // The draft is an unsaved edit, so Discard must still return to the saved version
        dispatch(
          actions.applyPipelineDraft({
            nodes: nodes.map(node => FlowEditorHelpers.convertNode(node, layoutVersion)),
            edges,
            yamlJsonObject,
            yamlCode: newYaml,
            layout_version: layoutVersion,
            orientation,
          }),
        );
      }

      // Selections only change the form: Save applies the relations (useApplyPipelineAttachments), exactly as
      // for tools picked in nodes, and Discard reverts them with the rest of the draft
      const formTools = formik.values?.version_details?.tools || [];
      const kept = formTools.filter(t => !removeToolRecordIds.has(getRemoveId(normaliseCurrentTool(t))));
      const keptKeys = new Set(kept.map(getAttachmentKey));
      const suggested = await buildSuggestedAttachments(rawDraft, {
        toolkitIds: addToolkitIds,
        mcpIds: addMcpIds,
        agentIds: addAgentIds,
        pipelineIds: addPipelineIds,
      });
      const added = suggested.filter(t => !keptKeys.has(getAttachmentKey(t)));
      await formik.setFieldValue('version_details.tools', [...kept, ...added]);

      const skills = (rawDraft.suggested_skills || []).filter(s => addSkillIds.has(skillSelectionKey(s)));
      // Remembered so Discard (or leaving without saving) can detach what this Apply attached
      const attached = await attachSkills(skills, formik.values?.version_details?.id);
      dispatch(pipelineSkillAttachmentsActions.addAttachedSkills(attached));
    },
    [
      addAgentIds,
      addMcpIds,
      addPipelineIds,
      addSkillIds,
      addToolkitIds,
      attachSkills,
      buildSuggestedAttachments,
      dispatch,
      fieldApplyFlags,
      formik,
      removeToolRecordIds,
    ],
  );

  const handleSaveAsVersion = useCallback(draftData => {
    pendingDraftRef.current = draftData;
    setVersionName('');
    setShowVersionModal(true);
  }, []);

  // The canvas fills in node defaults and rewrites the draft in the editor's YAML format after it renders it.
  // A version created before that stores YAML the editor rewrites again on open, so it opens as changed.
  const waitForCanvasYaml = useCallback(async () => {
    // The reducers write the draft to the active key (the pipeline open in Chat has its own), so read that key too
    const readYaml = () => selectActivePipeline(store.getState());
    let previous = null;
    for (let i = 0; i < CANVAS_SETTLE_MAX_CHECKS; i++) {
      await new Promise(resolve => setTimeout(resolve, CANVAS_SETTLE_INTERVAL_MS));
      const { resetFlag, yamlCode } = readYaml();
      if (!resetFlag && yamlCode === previous) break;
      previous = yamlCode;
    }
    return readYaml().yamlCode;
  }, [store]);

  const handleConfirmSaveAsVersion = useCallback(async () => {
    const draftData = pendingDraftRef.current;
    if (!draftData) return;

    setIsSavingAsVersion(true);
    try {
      await handleSave({ ...draftData, name: undefined, description: undefined });
      const yamlCode = await waitForCanvasYaml();
      // Passed in because this callback was created before the canvas re-rendered the draft
      const result = await onCreateNewVersionRef.current?.(
        versionName || formik.values?.version_details?.name,
        { yamlCode },
      );
      // The version was not created (the error is already toasted): nothing else is saved and the window stays open
      if (!result?.data?.id) return;

      // The form and canvas (YAML and layout) now hold the saved version; marking them clean lets the redirect
      // to it through instead of being blocked as leaving with unsaved changes. This comes before the slower
      // name and description request: the new version opens in 300 ms and, resetting after it, the form would
      // be put back to the values of the version that was left.
      formik.resetForm({
        values: {
          ...formik.values,
          version_details: { ...formik.values.version_details, instructions: yamlCode },
        },
      });
      dispatch(actions.markPipelineSaved({ nodes: store.getState().pipelineEditor.nodes }));
      // The new version has the skills now (the backend copies them), so there is nothing left to undo.
      // Only this version's skills: other pipelines open in Chat keep theirs.
      dispatch(
        pipelineSkillAttachmentsActions.removeAttachedSkillsOfVersion(formik.values?.version_details?.id),
      );

      // Name and description belong to the pipeline, not to a version, so they are saved only now that the
      // version exists, and without touching any version. The opened pipeline picks them up when it reloads.
      const savedFields = {
        ...(fieldApplyFlags.name && draftData.name ? { name: draftData.name.trim() } : {}),
        ...(fieldApplyFlags.description && draftData.description != null
          ? { description: draftData.description }
          : {}),
      };
      if (Object.keys(savedFields).length > 0) {
        await saveNameDescription({
          applicationId: formik.values.id,
          ...savedFields,
          agentType: formik.values.version_details?.agent_type,
        });
      }

      setShowVersionModal(false);
      onClose();
    } catch {
      // error already toasted by useSaveNewVersion
    } finally {
      setIsSavingAsVersion(false);
    }
  }, [
    dispatch,
    fieldApplyFlags,
    formik,
    handleSave,
    onClose,
    saveNameDescription,
    store,
    versionName,
    waitForCanvasYaml,
  ]);

  return {
    generateError,
    resetGenerate,
    currentTools,
    currentSkills,
    addToolkitIds,
    addMcpIds,
    addAgentIds,
    addPipelineIds,
    addSkillIds,
    removeToolRecordIds,
    fieldApplyFlags,
    handleToggleField,
    handleToggleAddToolkit,
    handleToggleAddMcp,
    handleToggleAddAgent,
    handleToggleAddPipeline,
    handleToggleAddSkill,
    handleToggleRemoveTool,
    handleGenerate,
    handleDraftGenerated,
    handleSave,
    handleSaveAsVersion,
    showVersionModal,
    setShowVersionModal,
    versionName,
    setVersionName,
    isSavingAsVersion,
    handleConfirmSaveAsVersion,
  };
};
