import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useFormikContext } from 'formik';
import { flushSync } from 'react-dom';
import { useDispatch } from 'react-redux';

import {
  EditEntityGeneralStep,
  EditEntityInstructionsStep,
  EditEntityModal,
  VersionNameDialog,
  getSuggestedToolKeys,
  resolveEntityType,
  snapshotCurrentTools,
} from '@/[fsd]/entities/edit-entity-with-ai';
import { useFieldApplyFlags } from '@/[fsd]/entities/edit-entity-with-ai/lib/hooks/useFieldApplyFlags.hooks';
import { useGenerateAgentDraftMutation } from '@/[fsd]/features/agent/api';
import { DEFAULT_AGENT_FIELD_FLAGS, EDIT_STEP_KEYS } from '@/[fsd]/features/agent/lib/constants';
import { AgentAIEditionStepsHelpers } from '@/[fsd]/features/agent/lib/helpers';
import { useAttachSuggestedSkills } from '@/[fsd]/features/agent/lib/hooks';
import { useSaveApplicationNameDescription } from '@/[fsd]/features/agent/lib/hooks/useSaveApplicationNameDescription.hooks';
import { agentAppliedAttachmentsActions } from '@/[fsd]/features/agent/model';
import {
  useGetApplicationSkillsQuery,
  useLazyGetApplicationSkillsQuery,
  useLazySkillDetailsQuery,
  useUpdateSkillRelationMutation,
} from '@/[fsd]/features/skill';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import {
  useLazyApplicationDetailsQuery,
  useLazyGetApplicationVersionDetailQuery,
  useToolkitAssociateMutation,
  useUpdateApplicationRelationMutation,
} from '@/api';
import { filterEmptyStrings } from '@/common/applicationUtils';
import { buildErrorMessage } from '@/common/utils';
import { mapAssociationError } from '@/hooks/application/useAgentPipelineAssociation';
import useSaveNewVersion from '@/hooks/application/useSaveNewVersion';

import { SummaryStep, ToolsSkillsStep, UserInteractionStep } from './steps';

const AIEditAgentModal = memo(props => {
  const { open, onClose, onVersionCreated, hideSaveAsVersion = false } = props;

  const currentDataRef = useRef(null);
  const pendingDraftDataRef = useRef(null);
  const onCreateNewVersionRef = useRef(null);

  const formik = useFormikContext();
  const dispatch = useDispatch();
  const projectId = useSelectedProjectId();
  const { toastWarning, toastError, toastSuccess } = useToast();

  const [generateDraft, { error: generateError, reset: resetGenerate }] = useGenerateAgentDraftMutation();
  const [associateToolkit] = useToolkitAssociateMutation();
  const [updateApplicationRelation] = useUpdateApplicationRelationMutation();
  const [updateSkillRelation] = useUpdateSkillRelationMutation();
  const [fetchApplicationDetails] = useLazyApplicationDetailsQuery();
  const [fetchVersionDetails] = useLazyGetApplicationVersionDetailQuery();
  const [fetchSkillDetails] = useLazySkillDetailsQuery();
  const [fetchVersionSkills] = useLazyGetApplicationSkillsQuery();
  const attachSkills = useAttachSuggestedSkills();
  const saveNameDescription = useSaveApplicationNameDescription();

  const [steps, setSteps] = useState([]);
  const { fieldApplyFlags, handleToggleField, resetFieldApplyFlags } =
    useFieldApplyFlags(DEFAULT_AGENT_FIELD_FLAGS);
  const [toolSelections, setToolSelections] = useState({
    toAdd: new Set(),
    toRemove: new Set(),
    toKeep: new Set(),
  });
  const [showVersionModal, setShowVersionModal] = useState(false);
  const [versionName, setVersionName] = useState('');
  const [isSavingAsVersion, setIsSavingAsVersion] = useState(false);

  const { onCreateNewVersion } = useSaveNewVersion({
    toastError,
    toastSuccess,
    applicationId: formik.values.id,
    versionDetails: {
      ...formik.values.version_details,
      id: undefined,
    },
    sourceVersionId: formik.values.version_details?.id,
    webhook_secret: formik.values.webhook_secret,
    // Same shape as a normal save: the form's version fields (llm_settings, variables, tools) with the new id,
    // so the chat participant does not lose them when it switches to the new version
    onVersionCreated: newVersion =>
      onVersionCreated?.({
        ...formik.values,
        version_details: { ...formik.values.version_details, id: newVersion?.id },
      }),
  });

  onCreateNewVersionRef.current = onCreateNewVersion;

  useEffect(() => {
    if (!open) {
      setSteps([]);
      resetFieldApplyFlags();
      setToolSelections({ toAdd: new Set(), toRemove: new Set(), toKeep: new Set() });
      setShowVersionModal(false);
      setVersionName('');
      setIsSavingAsVersion(false);
      currentDataRef.current = null;
      pendingDraftDataRef.current = null;
    }
  }, [open, resetFieldApplyFlags]);

  const entityVersionId = formik.values.version_details?.id;
  const { data: applicationSkills } = useGetApplicationSkillsQuery(
    { projectId, appVersionId: entityVersionId },
    { skip: !projectId || !entityVersionId },
  );

  const handleGenerate = useCallback(
    description => {
      currentDataRef.current = structuredClone(formik.values);

      return generateDraft({
        projectId,
        user_description: description,
        application_id: formik.values.id,
        version_id: formik.values.version_details?.id,
        llm_settings: formik.values.version_details?.llm_settings,
      });
    },
    [generateDraft, projectId, formik.values],
  );

  const handleDraftGenerated = useCallback(
    draftData => {
      const currentAppId = currentDataRef.current?.id;

      const filtered = {
        ...draftData,
        suggested_agents: (draftData.suggested_agents || []).filter(a => a.application_id !== currentAppId),
        suggested_pipelines: (draftData.suggested_pipelines || []).filter(
          p => p.application_id !== currentAppId,
        ),
      };

      const visibleSteps = AgentAIEditionStepsHelpers.computeVisibleSteps(currentDataRef.current, filtered);

      setSteps(visibleSteps);
      resetFieldApplyFlags();

      const allCurrentTools = snapshotCurrentTools(
        currentDataRef.current?.version_details?.tools,
        applicationSkills?.skills,
      );

      const currentKeys = new Set(allCurrentTools.map(t => `${resolveEntityType(t)}:${t.id}`));

      const allSuggestedKeys = getSuggestedToolKeys(filtered);

      const addIds = new Set([...allSuggestedKeys].filter(key => !currentKeys.has(key)));
      const keepIds = new Set([...allSuggestedKeys].filter(key => currentKeys.has(key)));
      const removeIds = new Set([...currentKeys].filter(key => !allSuggestedKeys.has(key)));

      setToolSelections({ toAdd: addIds, toRemove: removeIds, toKeep: keepIds });

      return filtered;
    },
    [applicationSkills?.skills, resetFieldApplyFlags],
  );

  const handleToggleTool = useCallback((group, id) => {
    setToolSelections(prev => {
      const next = new Set(prev[group]);

      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { ...prev, [group]: next };
    });
  }, []);

  const applyToolAssociations = useCallback(
    async (draftData, targetVersionId) => {
      const entityId = formik.values.id;
      const versionId = targetVersionId || formik.values.version_details?.id;

      if (!versionId) return false;

      const allCurrent = snapshotCurrentTools(
        formik.values.version_details?.tools,
        applicationSkills?.skills,
      );
      const allSuggestedKeys = getSuggestedToolKeys(draftData);

      const toolkitsToRemove = [];
      const appsToRemove = [];
      const skillsToRemove = [];

      allCurrent.forEach(t => {
        const type = resolveEntityType(t);
        const key = `${type}:${t.id}`;

        const shouldRemove = allSuggestedKeys.has(key)
          ? !toolSelections.toKeep.has(key)
          : toolSelections.toRemove.has(key);

        if (!shouldRemove) return;

        if (type === 'skill') skillsToRemove.push(t);
        else if (t.type === 'application') appsToRemove.push(t);
        else toolkitsToRemove.push(t);
      });

      const toolkitsToAdd = [
        ...(draftData.suggested_toolkits || []).filter(t => toolSelections.toAdd.has(`toolkit:${t.id}`)),
        ...(draftData.suggested_mcp || []).filter(m => toolSelections.toAdd.has(`mcp:${m.id}`)),
      ];

      const appsToAdd = [
        ...(draftData.suggested_agents || []).filter(a => toolSelections.toAdd.has(`agent:${a.id}`)),
        ...(draftData.suggested_pipelines || []).filter(p => toolSelections.toAdd.has(`pipeline:${p.id}`)),
      ];

      const skillsToAdd = (draftData.suggested_skills || []).filter(s =>
        toolSelections.toAdd.has(`skill:${s.id}`),
      );

      const hasRelationChanges = Boolean(
        toolkitsToAdd.length ||
        toolkitsToRemove.length ||
        appsToAdd.length ||
        appsToRemove.length ||
        skillsToAdd.length ||
        skillsToRemove.length,
      );

      // What this call attaches, so Discard can detach it again (and attach again what it removes). Only "Apply without Saving" (no target version) is
      // undone by Discard: a new version is saved with what is attached to it.
      const attachedNow = [];
      // What this call removes, so Discard can attach it again, with what is needed to attach it as it was
      const removedNow = [];

      if (toolkitsToAdd.length > 0) {
        const results = await Promise.allSettled(
          toolkitsToAdd.map(t =>
            associateToolkit({
              projectId,
              toolkitId: t.id,
              entity_version_id: versionId,
              entity_id: entityId,
              entity_type: 'agent',
              has_relation: true,
              // The version cache is updated with these before the server answers, so the new tool has a
              // name and type right away instead of being listed as a bare id
              toolkitName: t.name,
              toolkitType: t.type,
              toolkitDescription: t.description,
            }).unwrap(),
          ),
        );
        results.forEach((result, index) => {
          if (result.status === 'fulfilled') {
            attachedNow.push({ kind: 'toolkit', toolkitId: toolkitsToAdd[index].id, entityId, versionId });
          }
        });
      }

      if (toolkitsToRemove.length > 0) {
        const results = await Promise.allSettled(
          toolkitsToRemove.map(t =>
            associateToolkit({
              projectId,
              toolkitId: t.id,
              entity_version_id: versionId,
              entity_id: entityId,
              entity_type: 'agent',
              has_relation: false,
            }).unwrap(),
          ),
        );
        results.forEach((result, index) => {
          if (result.status === 'fulfilled') {
            const toolkit = toolkitsToRemove[index];
            removedNow.push({
              kind: 'toolkit',
              toolkitId: toolkit.id,
              entityId,
              versionId,
              selectedTools: toolkit.settings?.selected_tools,
            });
          }
        });
      }

      if (appsToAdd.length > 0) {
        const results = await Promise.allSettled(
          appsToAdd.map(async a => {
            const appProjectId = a.project_id ?? projectId;
            const { data: appDetails } = await fetchApplicationDetails({
              projectId: appProjectId,
              applicationId: a.id,
            });

            if (!appDetails?.version_details?.id) return;
            try {
              const attached = await updateApplicationRelation({
                projectId: appProjectId,
                selectedApplicationId: a.id,
                selectedVersionId: appDetails.version_details.id,
                application_id: entityId,
                version_id: versionId,
                has_relation: true,
              }).unwrap();
              attachedNow.push({
                kind: 'application',
                applicationId: a.id,
                applicationProjectId: appProjectId,
                applicationVersionId: appDetails.version_details.id,
                entityId,
                versionId,
              });
              return attached;
            } catch (error) {
              throw { name: a.name, entityLabel: a.agent_type === 'pipeline' ? 'pipeline' : 'agent', error };
            }
          }),
        );

        results
          .filter(r => r.status === 'rejected')
          .forEach(r => {
            const { name, entityLabel, error } = r.reason || {};
            const rawMsg = error?.data?.error || buildErrorMessage(error);

            toastWarning(mapAssociationError(rawMsg, name || 'agent', { action: 'add', entityLabel }));
          });
      }

      if (appsToRemove.length > 0) {
        await Promise.allSettled(
          appsToRemove.map(async a => {
            const appProjectId = a.project_id ?? projectId;
            const { data: appDetails } = await fetchApplicationDetails({
              projectId: appProjectId,
              applicationId: a.id,
            });

            if (!appDetails?.version_details?.id) return;
            const removed = await updateApplicationRelation({
              projectId: appProjectId,
              selectedApplicationId: a.id,
              selectedVersionId: appDetails.version_details.id,
              application_id: entityId,
              version_id: versionId,
              has_relation: false,
            }).unwrap();
            removedNow.push({
              kind: 'application',
              applicationId: a.id,
              applicationProjectId: appProjectId,
              applicationVersionId: appDetails.version_details.id,
              entityId,
              versionId,
            });
            return removed;
          }),
        );
      }

      if (skillsToAdd.length > 0) {
        // A catalog skill is attached as a copy in this project, so what was attached is found by comparing the
        // skills of the version before and after
        const before = new Set(snapshotCurrentTools([], applicationSkills?.skills).map(skill => skill.id));
        await attachSkills(skillsToAdd, versionId);
        const { data: after } = await fetchVersionSkills({ projectId, appVersionId: versionId });
        (after?.skills || [])
          .filter(skill => !before.has(skill.skill_id))
          .forEach(skill =>
            attachedNow.push({
              kind: 'skill',
              skillId: skill.skill_id,
              skillProjectId: projectId,
              versionId,
            }),
          );
      }

      if (skillsToRemove.length > 0) {
        await Promise.allSettled(
          skillsToRemove.map(async skill => {
            const { data: skillDetails } = await fetchSkillDetails({
              projectId,
              skillId: skill.id,
            });

            if (!skillDetails?.version_details?.id) return;

            const removed = await updateSkillRelation({
              projectId,
              skillId: skill.id,
              entity_version_id: versionId,
              skill_version_id: skillDetails.version_details.id,
              has_relation: false,
            }).unwrap();
            removedNow.push({
              kind: 'skill',
              skillId: skill.id,
              skillProjectId: projectId,
              skillVersionId: skillDetails.version_details.id,
              versionId,
            });
            return removed;
          }),
        );
      }

      if (!targetVersionId) {
        if (attachedNow.length > 0)
          dispatch(agentAppliedAttachmentsActions.addAppliedAttachments(attachedNow));
        if (removedNow.length > 0) dispatch(agentAppliedAttachmentsActions.addRemovedAttachments(removedNow));
      }

      return hasRelationChanges;
    },
    [
      formik.values,
      toolSelections,
      applicationSkills?.skills,
      associateToolkit,
      updateApplicationRelation,
      updateSkillRelation,
      fetchApplicationDetails,
      fetchSkillDetails,
      attachSkills,
      fetchVersionSkills,
      dispatch,
      projectId,
      toastWarning,
    ],
  );

  const applyFieldChanges = useCallback(
    draftData => {
      if (fieldApplyFlags.name) formik.setFieldValue('name', draftData.name || '');

      if (fieldApplyFlags.description) formik.setFieldValue('description', draftData.description || '');

      if (fieldApplyFlags.instructions)
        formik.setFieldValue('version_details.instructions', draftData.instructions || '');

      if (fieldApplyFlags.welcome_message)
        formik.setFieldValue('version_details.welcome_message', draftData.welcome_message || '');

      if (fieldApplyFlags.conversation_starters)
        formik.setFieldValue(
          'version_details.conversation_starters',
          filterEmptyStrings(draftData.conversation_starters),
        );
    },
    [fieldApplyFlags, formik],
  );

  // "Apply without Saving": the suggested fields go into the form only, so the agent is saved (or discarded)
  // with the page's own Save and Discard. Tools and skills are relations the backend stores straight away,
  // as when they are picked on the agent page, so the form's tool list is refreshed to match.
  const handleSave = useCallback(
    async draftData => {
      const hasRelationChanges = await applyToolAssociations(draftData);

      if (hasRelationChanges) {
        const versionId = formik.values.version_details?.id;
        const { data: freshVersion } = await fetchVersionDetails({
          projectId,
          applicationId: formik.values.id,
          versionId,
        });
        if (!freshVersion) {
          toastError(
            'The tools and skills were applied, but the agent could not be refreshed. Reload the page.',
          );
          return false;
        }
        // The backend has the new tools already, so they belong to the saved baseline (Discard keeps them), while
        // everything else the user changed on the page stays an unsaved edit
        const currentValues = formik.values;
        const withFreshTools = values => ({
          ...values,
          // The Chat form also holds the version's tools at the top level, and a stale copy there makes the
          // form reinitialize and drop the text that was just applied
          ...('tools' in values && { tools: freshVersion.tools }),
          version_details: { ...values.version_details, tools: freshVersion.tools },
        });
        formik.resetForm({ values: withFreshTools(formik.initialValues) });
        formik.setValues(withFreshTools(currentValues));
      }

      applyFieldChanges(draftData);
    },
    [applyFieldChanges, applyToolAssociations, fetchVersionDetails, formik, projectId, toastError],
  );

  const handleSaveAsVersionClick = useCallback(draftData => {
    pendingDraftDataRef.current = draftData;
    setShowVersionModal(true);
  }, []);

  const handleConfirmVersion = useCallback(async () => {
    const trimmedName = versionName.trim();
    if (!trimmedName) return;

    const versions = formik.values.versions || [];
    if (versions.find(v => v.name === trimmedName)) {
      toastError('A version with that name already exists. Please pick a unique name.');
      return;
    }

    const draftData = pendingDraftDataRef.current;
    if (!draftData) return;

    setIsSavingAsVersion(true);

    const previousVersionFields = {
      instructions: formik.values.version_details?.instructions,
      welcome_message: formik.values.version_details?.welcome_message,
      conversation_starters: formik.values.version_details?.conversation_starters,
    };

    try {
      // Apply version-level fields to formik so useSaveNewVersion picks them up.
      flushSync(() => {
        if (fieldApplyFlags.instructions)
          formik.setFieldValue('version_details.instructions', draftData.instructions || '');
        if (fieldApplyFlags.welcome_message)
          formik.setFieldValue('version_details.welcome_message', draftData.welcome_message || '');
        if (fieldApplyFlags.conversation_starters)
          formik.setFieldValue(
            'version_details.conversation_starters',
            filterEmptyStrings(draftData.conversation_starters),
          );
      });

      // Create the new version — tools are applied to it afterwards.
      const result = await onCreateNewVersionRef.current(trimmedName);
      const newVersionId = result?.data?.id;

      if (!newVersionId) {
        // The version was not created (the error is already toasted): nothing is saved, the window stays open
        // and the form goes back to what it held
        flushSync(() => {
          Object.entries(previousVersionFields).forEach(([field, value]) =>
            formik.setFieldValue(`version_details.${field}`, value),
          );
        });
        setIsSavingAsVersion(false);
        return;
      }

      await applyToolAssociations(draftData, newVersionId);

      // Name and description are application-level (shared across versions), so they are saved only now,
      // once the version exists, and without touching any version.
      if (fieldApplyFlags.name || fieldApplyFlags.description) {
        await saveNameDescription({
          applicationId: formik.values.id,
          name: fieldApplyFlags.name ? draftData.name : undefined,
          description: fieldApplyFlags.description ? draftData.description || '' : undefined,
          agentType: formik.values.version_details?.agent_type,
        });
      }

      setShowVersionModal(false);
      setVersionName('');
      pendingDraftDataRef.current = null;
      onClose();
    } catch {
      setIsSavingAsVersion(false);
    }
  }, [versionName, formik, toastError, fieldApplyFlags, applyToolAssociations, saveNameDescription, onClose]);

  const handleCancelVersion = useCallback(() => {
    setShowVersionModal(false);
    setVersionName('');
    pendingDraftDataRef.current = null;
  }, []);

  const currentData = currentDataRef.current || formik.values;

  const currentTools = useMemo(
    () => snapshotCurrentTools(currentData?.version_details?.tools, applicationSkills?.skills),
    [currentData?.version_details?.tools, applicationSkills?.skills],
  );

  // The version whose tool validation errors the tool items show
  const validationScope = useMemo(
    () => ({ projectId, applicationId: formik.values.id, versionId: formik.values.version_details?.id }),
    [projectId, formik.values.id, formik.values.version_details?.id],
  );

  const renderStep = useCallback(
    (stepKey, draftData, setDraftData, onValidationChange) => {
      const stepProps = {
        currentData,
        draftData,
        onDraftChange: newDraft => setDraftData(newDraft),
        fieldApplyFlags,
        onToggleField: handleToggleField,
      };

      switch (stepKey) {
        case EDIT_STEP_KEYS.GENERAL:
          return <EditEntityGeneralStep {...stepProps} />;
        case EDIT_STEP_KEYS.INSTRUCTIONS:
          return <EditEntityInstructionsStep {...stepProps} />;
        case EDIT_STEP_KEYS.USER_INTERACTION:
          return <UserInteractionStep {...stepProps} />;
        case EDIT_STEP_KEYS.TOOLS_SKILLS:
          return (
            <ToolsSkillsStep
              currentTools={currentTools}
              draftData={draftData}
              toolSelections={toolSelections}
              onToggleTool={handleToggleTool}
              validationScope={validationScope}
            />
          );
        case EDIT_STEP_KEYS.SUMMARY:
          return (
            <SummaryStep
              currentData={currentData}
              currentTools={currentTools}
              draftData={draftData}
              onDraftChange={newDraft => setDraftData(newDraft)}
              fieldApplyFlags={fieldApplyFlags}
              onToggleField={handleToggleField}
              toolSelections={toolSelections}
              onValidationChange={onValidationChange}
              validationScope={validationScope}
            />
          );
        default:
          return null;
      }
    },
    [
      currentData,
      currentTools,
      fieldApplyFlags,
      handleToggleField,
      toolSelections,
      handleToggleTool,
      validationScope,
    ],
  );

  return (
    <>
      <EditEntityModal
        open={open}
        onClose={onClose}
        entityLabel="agent"
        placeholder="Describe the changes you'd like to make to the agent. AI can help update its description, instructions, tools, skills, and other configuration details."
        onGenerate={handleGenerate}
        generateError={generateError}
        resetGenerate={resetGenerate}
        onDraftGenerated={handleDraftGenerated}
        steps={steps}
        renderStep={renderStep}
        onSave={handleSave}
        onSaveAsVersion={hideSaveAsVersion ? undefined : handleSaveAsVersionClick}
        isSavingAsVersion={isSavingAsVersion}
        saveLabel="Apply without Saving"
        savingLabel="Applying..."
        modalTestId="ai-edit-agent-modal"
        closeButtonTestId="ai-edit-agent-close-button"
        promptInputTestId="ai-edit-agent-prompt-input"
        errorAlertTestId="ai-edit-agent-error-alert"
        loadingIndicatorTestId="ai-edit-agent-loading-indicator"
        generateButtonTestId="ai-edit-agent-generate-button"
        cancelButtonTestId="ai-edit-agent-cancel-button"
      />
      <VersionNameDialog
        open={showVersionModal}
        name={versionName}
        onNameChange={setVersionName}
        onConfirm={handleConfirmVersion}
        onCancel={handleCancelVersion}
        isSaving={isSavingAsVersion}
        closeButtonTestId="ai-edit-version-dialog-close-button"
        cancelButtonTestId="ai-edit-version-dialog-cancel-button"
        confirmButtonTestId="ai-edit-version-dialog-save-button"
        inputTestId="ai-edit-version-dialog-name-input"
      />
    </>
  );
});

AIEditAgentModal.displayName = 'AIEditAgentModal';

export default AIEditAgentModal;
