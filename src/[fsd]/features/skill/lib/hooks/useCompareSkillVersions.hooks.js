import { useCallback, useRef, useState } from 'react';

import { extractSkillCompareData } from '@/[fsd]/entities/compare-versions';
import {
  useLazySkillDetailsQuery,
  useLazySkillVersionFilesQuery,
  useSaveSkillVersionFileTextMutation,
  useSkillCreateVersionMutation,
  useSkillUpdateMutation,
} from '@/[fsd]/features/skill/api';
import {
  instructionsTooLongMessage,
  normalizeTagsForSave,
  pickFileEdits,
  toRunSettingsPayload,
} from '@/[fsd]/features/skill/lib/helpers';
import { useToast } from '@/[fsd]/shared/lib/hooks';
import { buildErrorMessage } from '@/common/utils';

import { useSkillInstructionsMaxLength } from './useSkillInstructionsMaxLength.hooks';

export const useCompareSkillVersions = ({ projectId, skillId }) => {
  const { toastSuccess, toastError } = useToast();

  const [fetchSkillVersion] = useLazySkillDetailsQuery();
  const [fetchVersionFiles] = useLazySkillVersionFilesQuery();
  const [updateSkillVersion] = useSkillUpdateMutation();
  const [saveFileText] = useSaveSkillVersionFileTextMutation();
  const [createVersion] = useSkillCreateVersionMutation();
  const maxInstructionsLength = useSkillInstructionsMaxLength();

  const versionDetailsRef = useRef({ left: null, right: null });

  const [savingLeftKeys, setSavingLeftKeys] = useState({});
  const [savingRightKeys, setSavingRightKeys] = useState({});

  const resetSavingState = useCallback(() => {
    setSavingLeftKeys({});
    setSavingRightKeys({});
  }, []);

  const loadVersions = useCallback(
    async (leftId, rightId) => {
      const [leftDetail, rightDetail, [leftFiles, rightFiles]] = await Promise.all([
        fetchSkillVersion({ projectId, skillId, versionId: leftId }).unwrap(),
        fetchSkillVersion({ projectId, skillId, versionId: rightId }).unwrap(),
        Promise.all([
          fetchVersionFiles({ projectId, skillId, versionId: leftId }).unwrap(),
          fetchVersionFiles({ projectId, skillId, versionId: rightId }).unwrap(),
        ]).catch(() => [[], []]),
      ]);
      versionDetailsRef.current = { left: leftDetail, right: rightDetail };
      const pickMeta = d => {
        const vd = d.version_details ?? d;
        return { id: vd.id, name: vd.name, created_at: vd.created_at, author: vd.author, status: vd.status };
      };
      return {
        leftData: { ...extractSkillCompareData(leftDetail), files: leftFiles },
        rightData: { ...extractSkillCompareData(rightDetail), files: rightFiles },
        leftVersionMeta: pickMeta(leftDetail),
        rightVersionMeta: pickMeta(rightDetail),
      };
    },
    [fetchSkillVersion, fetchVersionFiles, projectId, skillId],
  );

  const saveVersion = useCallback(
    async ({ fieldPayload, data, edits, versionId, versionName, setSavingKeys, setEdits, setData }) => {
      const keys = Object.keys(fieldPayload);
      const fileEdits = pickFileEdits(fieldPayload);
      const fileKeys = fileEdits.map(fileEdit => fileEdit.key);
      const versionKeys = keys.filter(key => !fileKeys.includes(key));
      const savedKeys = [];
      const failures = [];
      setSavingKeys(prev => {
        const next = { ...prev };
        keys.forEach(k => {
          next[k] = true;
        });
        return next;
      });
      try {
        if (versionKeys.length) {
          const mergedData = { ...data, ...edits, ...fieldPayload };
          const versionDetails =
            versionId === versionDetailsRef.current.left?.version_details?.id
              ? versionDetailsRef.current.left
              : versionDetailsRef.current.right;
          try {
            await updateSkillVersion({
              ...(versionDetails?.version_details ?? {}),
              projectId,
              skillId,
              versionId,
              instructions: mergedData.instructions,
            }).unwrap();
            savedKeys.push(...versionKeys);
          } catch {
            failures.push('Failed to save. Please try again.');
          }
        }
        for (const { key, path, content } of fileEdits) {
          try {
            await saveFileText({ projectId, skillId, versionId, path, content }).unwrap();
            savedKeys.push(key);
          } catch (error) {
            failures.push(`${path} was not saved: ${buildErrorMessage(error)}`);
          }
        }
        setEdits(prev => {
          const next = { ...prev };
          savedKeys.forEach(k => delete next[k]);
          return next;
        });
        setData(prev => ({
          ...prev,
          ...Object.fromEntries(savedKeys.map(key => [key, fieldPayload[key]])),
        }));
        if (failures.length) toastError(failures.join(' '));
        else toastSuccess(`Version "${versionName}" has been updated.`);
      } finally {
        setSavingKeys(prev => {
          const next = { ...prev };
          keys.forEach(k => delete next[k]);
          return next;
        });
      }
    },
    [updateSkillVersion, saveFileText, projectId, skillId, toastSuccess, toastError],
  );

  const onSaveLeft = useCallback(
    args => saveVersion({ ...args, setSavingKeys: setSavingLeftKeys }),
    [saveVersion],
  );

  const onSaveRight = useCallback(
    args => saveVersion({ ...args, setSavingKeys: setSavingRightKeys }),
    [saveVersion],
  );

  const onSaveAsVersion = useCallback(
    async ({ name, versionId, data, edits }) => {
      const source = versionDetailsRef.current.left?.version_details;
      if (!source || String(source.id) !== String(versionId)) {
        toastError('The source version is no longer loaded. Please compare the versions again.');
        return false;
      }
      const instructions = edits.instructions ?? data?.instructions ?? source.instructions ?? '';
      if (instructions.length > maxInstructionsLength) {
        toastError(instructionsTooLongMessage(instructions.length, maxInstructionsLength));
        return false;
      }
      let created;
      try {
        created = await createVersion({
          projectId,
          skillId,
          name,
          instructions,
          tags: normalizeTagsForSave(source.tags),
          meta: source.meta ?? {},
          run_settings: toRunSettingsPayload(source.run_settings),
          filesFromVersionId: versionId,
        }).unwrap();
        if (!created?.id) throw new Error('The server did not return the new version ID.');
      } catch (error) {
        toastError(`Failed to create version: ${buildErrorMessage(error)}`);
        return false;
      }
      const failures = [];
      for (const { path, content } of pickFileEdits(edits)) {
        try {
          await saveFileText({ projectId, skillId, versionId: created.id, path, content }).unwrap();
        } catch (error) {
          failures.push(`${path}: ${buildErrorMessage(error)}`);
        }
      }
      if (failures.length) {
        toastError(`Version "${name}" was created, but some files were not saved: ${failures.join(' ')}`);
        return { created: true, complete: false };
      } else {
        toastSuccess(`Version "${name}" created.`);
      }
      return { created: true, complete: true };
    },
    [createVersion, maxInstructionsLength, projectId, saveFileText, skillId, toastError, toastSuccess],
  );

  return {
    loadVersions,
    savingLeftKeys,
    savingRightKeys,
    onSaveLeft,
    onSaveRight,
    onSaveAsVersion,
    resetSavingState,
  };
};
