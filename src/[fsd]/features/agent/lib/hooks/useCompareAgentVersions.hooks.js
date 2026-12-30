import { useCallback, useMemo, useRef, useState } from 'react';

import { useDispatch } from 'react-redux';

import {
  COMPARE_ENTITY_TYPES,
  COMPARE_MESSAGES,
  SKILLS_EDIT_KEY,
  buildLocalNestedFetcher,
  extractAgentCompareData,
  extractPipelineCompareData,
  isEditUnsaved,
  isSkillContentEdit,
  loadNestedAgents,
  matchNestedAgents,
  splitSkillEdits,
} from '@/[fsd]/entities/compare-versions';
import { rebuildPipelineSettingsFromYaml } from '@/[fsd]/features/pipelines/lib/helpers/pipelineCanvasSync.helpers';
import {
  useLazyGetApplicationSkillsQuery,
  useLazySkillDetailsQuery,
  useLazySkillVersionFilesQuery,
  useResolveDefaultSkillModel,
  useSkillUpdateMutation,
  useUpdateSkillRelationMutation,
  withDefaultSkillModelForCompare,
} from '@/[fsd]/features/skill';
import { WebhookConstants } from '@/[fsd]/shared/lib/constants';
import { useToast } from '@/[fsd]/shared/lib/hooks';
import {
  useLazyGetApplicationVersionDetailQuery,
  useSaveApplicationNewVersionMutation,
  useUpdateApplicationVersionMutation,
} from '@/api/applications';
import { eliteaApi } from '@/api/eliteaApi';
import clearTools from '@/common/applicationUtils';
import { buildErrorMessage } from '@/common/utils';

import { applySkillChanges } from '../helpers/skillSave.helpers';

// The fields the compare wizard edits; every other field of the version is sent back as stored
const EDITABLE_FIELDS = ['instructions', 'welcome_message', 'conversation_starters'];
const { TRIGGER_TYPES } = WebhookConstants;

const pickMeta = detail => ({
  id: detail.id,
  name: detail.name,
  created_at: detail.created_at,
  author: detail.author,
  status: detail.status,
});

// Compare and save two versions of an agent or a pipeline (entityType 'agent' or 'pipeline')
export const useCompareAgentVersions = ({
  projectId,
  applicationId,
  entityType = COMPARE_ENTITY_TYPES.agent,
}) => {
  const dispatch = useDispatch();
  const { toastSuccess, toastError } = useToast();
  const isPipeline = entityType === COMPARE_ENTITY_TYPES.pipeline;

  const [fetchAgentVersion] = useLazyGetApplicationVersionDetailQuery();
  const [updateAgentVersion] = useUpdateApplicationVersionMutation();
  const [createVersion] = useSaveApplicationNewVersionMutation();
  const [fetchApplicationSkills] = useLazyGetApplicationSkillsQuery();
  const [updateSkillRelation] = useUpdateSkillRelationMutation();
  const [fetchSkillDetails] = useLazySkillDetailsQuery();
  const [fetchSkillFiles] = useLazySkillVersionFilesQuery();
  const [updateSkillVersion] = useSkillUpdateMutation();
  const resolveDefaultSkillModel = useResolveDefaultSkillModel();
  // The skills of a sub-agent are read the same way as the skills of the compared versions
  const skillApi = useMemo(
    () => ({ fetchSkills: fetchApplicationSkills, fetchSkillDetails, fetchSkillFiles }),
    [fetchApplicationSkills, fetchSkillDetails, fetchSkillFiles],
  );

  const versionDetailsRef = useRef({ left: null, right: null });
  const savedLeftFieldsRef = useRef({});
  // Saves of one version run in turn, so each one sends what the previous one stored
  const saveQueuesRef = useRef({ left: Promise.resolve(), right: Promise.resolve() });

  const [savingLeftKeys, setSavingLeftKeys] = useState({});
  const [savingRightKeys, setSavingRightKeys] = useState({});

  const resetSavingState = useCallback(() => {
    setSavingLeftKeys({});
    setSavingRightKeys({});
  }, []);

  const loadVersions = useCallback(
    async (leftId, rightId) => {
      // The fields saved to the open version stay until the dialog closes (flushLeftSaves clears them),
      // also when the user goes back to the selection and compares again
      const versionRequests = [
        fetchAgentVersion({ projectId, applicationId, versionId: leftId }).unwrap(),
        fetchAgentVersion({ projectId, applicationId, versionId: rightId }).unwrap(),
      ];

      if (isPipeline) {
        // Pipelines have no skills
        const [leftDetail, rightDetail] = await Promise.all(versionRequests);
        versionDetailsRef.current = { left: leftDetail, right: rightDetail };
        return {
          leftData: extractPipelineCompareData(leftDetail),
          rightData: extractPipelineCompareData(rightDetail),
          leftVersionMeta: pickMeta(leftDetail),
          rightVersionMeta: pickMeta(rightDetail),
        };
      }

      const [leftDetail, rightDetail, leftSkillsResult, rightSkillsResult] = await Promise.all([
        ...versionRequests,
        fetchApplicationSkills({ projectId, appVersionId: leftId }).unwrap(),
        fetchApplicationSkills({ projectId, appVersionId: rightId }).unwrap(),
      ]);
      versionDetailsRef.current = { left: leftDetail, right: rightDetail };

      // A skill that saved no model is shown with the default one, so it is compared with it. The default is waited for
      // here: a comparison loaded without it would judge a skill by its stored values and show another status.
      const defaultModel = await resolveDefaultSkillModel();
      const withRunSettingsDefaults = runSettings =>
        withDefaultSkillModelForCompare(runSettings, defaultModel);

      // A sub-agent that cannot be read is kept as unavailable by the loader, so the rest still compares
      const fetchChild = buildLocalNestedFetcher(
        fetchAgentVersion,
        projectId,
        skillApi,
        withRunSettingsDefaults,
      );
      const [leftNested, rightNested] = await Promise.all([
        loadNestedAgents({ tools: leftDetail.tools, fetchChild }),
        loadNestedAgents({ tools: rightDetail.tools, fetchChild }),
      ]);

      return {
        nestedRows: matchNestedAgents(leftNested, rightNested),
        leftData: extractAgentCompareData({ ...leftDetail, skills: leftSkillsResult?.skills ?? [] }),
        rightData: extractAgentCompareData({ ...rightDetail, skills: rightSkillsResult?.skills ?? [] }),
        leftVersionMeta: pickMeta(leftDetail),
        rightVersionMeta: pickMeta(rightDetail),
      };
    },
    [
      fetchAgentVersion,
      fetchApplicationSkills,
      isPipeline,
      projectId,
      applicationId,
      skillApi,
      resolveDefaultSkillModel,
    ],
  );

  const saveVersion = useCallback(
    async ({ fieldPayload, data, edits, versionId, versionName, setSavingKeys, setEdits, setData }) => {
      const keys = Object.keys(fieldPayload);
      setSavingKeys(prev => {
        const next = { ...prev };
        keys.forEach(k => {
          next[k] = true;
        });
        return next;
      });
      const side = versionId === versionDetailsRef.current.left?.id ? 'left' : 'right';
      const save = async () => {
        try {
          const mergedData = { ...data, ...edits, ...fieldPayload };
          const versionDetails = versionDetailsRef.current[side];
          // Only the saved fields change: the other edited fields keep their stored value until saved
          const storedFields = Object.fromEntries(
            EDITABLE_FIELDS.map(field => [
              field,
              field in fieldPayload ? fieldPayload[field] : (versionDetails?.[field] ?? data[field]),
            ]),
          );
          await updateAgentVersion({
            ...(versionDetails ?? {}),
            projectId,
            applicationId,
            versionId,
            ...(isPipeline
              ? storedFields
              : {
                  instructions: mergedData.instructions,
                  welcome_message: mergedData.welcome_message,
                  conversation_starters: mergedData.conversation_starters,
                }),
          }).unwrap();
          // The next save of this version sends what is stored now, not what was loaded
          versionDetailsRef.current = {
            ...versionDetailsRef.current,
            [side]: { ...(versionDetails ?? {}), ...fieldPayload },
          };
          setEdits(prev => {
            const next = { ...prev };
            keys.forEach(k => {
              if (!isEditUnsaved(prev[k], fieldPayload[k])) delete next[k];
            });
            return next;
          });
          setData(prev => ({ ...prev, ...fieldPayload }));
          toastSuccess(`Version "${versionName}" has been updated.`);
          if (side === 'left') {
            savedLeftFieldsRef.current = {
              ...savedLeftFieldsRef.current,
              [versionId]: { ...savedLeftFieldsRef.current[versionId], ...fieldPayload },
            };
          }
        } catch {
          toastError('Failed to save. Please try again.');
        } finally {
          setSavingKeys(prev => {
            const next = { ...prev };
            keys.forEach(k => delete next[k]);
            return next;
          });
        }
      };
      saveQueuesRef.current[side] = saveQueuesRef.current[side].then(save);
      return saveQueuesRef.current[side];
    },
    [updateAgentVersion, isPipeline, projectId, applicationId, toastSuccess, toastError],
  );

  // For a comparison loaded elsewhere (a public version): the stored version of the agent that can be saved
  const registerLeftVersionDetail = useCallback(detail => {
    versionDetailsRef.current = { ...versionDetailsRef.current, left: detail };
  }, []);

  // Puts the fields saved to the open (left) version into the editor cache when the dialog closes.
  // When the user can pick the version of this agent (public comparison), openVersionId says which one the editor
  // shows: the fields saved to any other version are not put there.
  const flushLeftSaves = useCallback(
    openVersionId => {
      const savedByVersion = savedLeftFieldsRef.current;
      savedLeftFieldsRef.current = {};
      const fields =
        openVersionId === undefined
          ? Object.assign({}, ...Object.values(savedByVersion))
          : (savedByVersion[openVersionId] ?? {});
      if (Object.keys(fields).length === 0) return null;
      // A new pipeline YAML brings its canvas: kept positions, new nodes placed, removed ones dropped
      const withCanvas = (target, cached) => {
        Object.entries(fields).forEach(([key, value]) => {
          target[key] = value;
        });
        if (!isPipeline || fields.instructions === undefined) return;
        const pipelineSettings = rebuildPipelineSettingsFromYaml(
          fields.instructions,
          cached?.pipeline_settings,
        );
        if (pipelineSettings) target.pipeline_settings = pipelineSettings;
      };
      const patchVersionDetails = draft => {
        draft.version_details = draft.version_details ?? {};
        withCanvas(draft.version_details, draft.version_details);
      };
      dispatch(
        eliteaApi.util.updateQueryData(
          'applicationDetails',
          { projectId, applicationId },
          patchVersionDetails,
        ),
      );
      const leftVersionId = openVersionId ?? versionDetailsRef.current.left?.id;
      if (isPipeline && leftVersionId) {
        // The pipeline editors that read a single version build their YAML and flow from this entry
        dispatch(
          eliteaApi.util.updateQueryData(
            'getApplicationVersionDetail',
            { projectId, applicationId, versionId: leftVersionId },
            draft => withCanvas(draft, draft),
          ),
        );
      }
      return fields;
    },
    [dispatch, isPipeline, projectId, applicationId],
  );

  // Changes the skills attached to the version (detach first, so a switched version and the skill limit are
  // fine), then the content of the skill versions that were edited. What is stored is read back afterwards.
  const saveSkills = useCallback(
    async ({
      fieldPayload,
      data,
      versionId,
      versionName,
      matchSkillsByName,
      setSavingKeys,
      setEdits,
      setData,
    }) => {
      const keys = Object.keys(fieldPayload);
      setSavingKeys(prev => ({ ...prev, ...Object.fromEntries(keys.map(key => [key, true])) }));
      const side = versionId === versionDetailsRef.current.left?.id ? 'left' : 'right';
      const save = async () => {
        try {
          const { failures, savedContentKeys, storedSkills } = await applySkillChanges({
            api: { updateSkillRelation, fetchSkillDetails, updateSkillVersion, fetchApplicationSkills },
            projectId,
            versionId,
            data,
            edits: fieldPayload,
            matchSkillsByName,
          });
          setData(prev => ({
            ...prev,
            tools: [...(prev.tools ?? []).filter(tool => tool.entityType !== 'skill'), ...storedSkills],
          }));
          setEdits(prev => {
            const next = { ...prev };
            savedContentKeys.forEach(key => delete next[key]);
            if (SKILLS_EDIT_KEY in next && !isEditUnsaved(next[SKILLS_EDIT_KEY], storedSkills)) {
              delete next[SKILLS_EDIT_KEY];
            }
            return next;
          });
          if (failures.length) toastError(failures.join(' '));
          else toastSuccess(`Skills of version "${versionName}" have been updated.`);
        } catch {
          toastError('Failed to save the skills. Please try again.');
        } finally {
          setSavingKeys(prev => {
            const next = { ...prev };
            keys.forEach(key => delete next[key]);
            return next;
          });
        }
      };
      saveQueuesRef.current[side] = saveQueuesRef.current[side].then(save);
      return saveQueuesRef.current[side];
    },
    [
      projectId,
      updateSkillRelation,
      fetchSkillDetails,
      updateSkillVersion,
      fetchApplicationSkills,
      toastSuccess,
      toastError,
    ],
  );

  // One save can carry both: the version fields and the attached skills are stored by different requests
  const saveSide = useCallback(
    async args => {
      const { skillEdits, fieldEdits } = splitSkillEdits(args.fieldPayload);
      if (Object.keys(skillEdits).length) await saveSkills({ ...args, fieldPayload: skillEdits });
      if (Object.keys(fieldEdits).length) await saveVersion({ ...args, fieldPayload: fieldEdits });
    },
    [saveSkills, saveVersion],
  );

  const onSaveLeft = useCallback(args => saveSide({ ...args, setSavingKeys: setSavingLeftKeys }), [saveSide]);

  const onSaveRight = useCallback(
    args => saveSide({ ...args, setSavingKeys: setSavingRightKeys }),
    [saveSide],
  );

  const onSaveAsVersion = useCallback(
    async ({ name, versionId, data, edits }) => {
      const source = versionDetailsRef.current.left;
      if (!source || String(source.id) !== String(versionId)) {
        toastError('The source version is no longer loaded. Please compare the versions again.');
        return false;
      }
      const { skillEdits, fieldEdits } = splitSkillEdits(edits);
      if (Object.values(skillEdits).some(isSkillContentEdit)) {
        toastError(COMPARE_MESSAGES.sharedSkillEdits);
        return false;
      }
      let created;
      try {
        const instructions = fieldEdits.instructions ?? source.instructions;
        let pipelineSettings = source.pipeline_settings;
        if (isPipeline) {
          pipelineSettings = rebuildPipelineSettingsFromYaml(instructions, source.pipeline_settings);
          if (!pipelineSettings) throw new Error('The Pipeline YAML could not be parsed.');
          pipelineSettings = { ...pipelineSettings, trigger: { type: TRIGGER_TYPES.chat_message } };
        }
        created = await createVersion({
          ...source,
          id: undefined,
          name,
          projectId,
          applicationId,
          ...fieldEdits,
          tools: clearTools(source.tools ?? []),
          pipeline_settings: pipelineSettings,
          copy_skills_from_version_id: versionId,
        }).unwrap();
        if (!created?.id) throw new Error('The server did not return the new version ID.');
      } catch (error) {
        toastError(`Failed to create version: ${buildErrorMessage(error)}`);
        return false;
      }
      if (Object.keys(skillEdits).length) {
        try {
          const { failures } = await applySkillChanges({
            api: { updateSkillRelation, fetchSkillDetails, updateSkillVersion, fetchApplicationSkills },
            projectId,
            versionId: created.id,
            data,
            edits: skillEdits,
          });
          if (failures.length) {
            toastError(
              `Version "${name}" was created, but some skills were not saved: ${failures.join(' ')}`,
            );
            return { created: true, complete: false };
          }
        } catch (error) {
          toastError(
            `Version "${name}" was created, but its skills could not be saved: ${buildErrorMessage(error)}`,
          );
          return { created: true, complete: false };
        }
      }
      toastSuccess(`Version "${name}" created.`);
      return { created: true, complete: true };
    },
    [
      applicationId,
      createVersion,
      fetchApplicationSkills,
      fetchSkillDetails,
      isPipeline,
      projectId,
      toastError,
      toastSuccess,
      updateSkillRelation,
      updateSkillVersion,
    ],
  );

  return {
    loadVersions,
    savingLeftKeys,
    savingRightKeys,
    onSaveLeft,
    onSaveRight,
    onSaveAsVersion,
    resetSavingState,
    flushLeftSaves,
    registerLeftVersionDetail,
  };
};
