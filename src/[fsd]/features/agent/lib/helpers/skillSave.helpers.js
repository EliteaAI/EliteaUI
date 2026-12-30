import {
  SKILLS_EDIT_KEY,
  buildPublicCompareKey,
  diffSkillSelection,
  getSavedSkillItems,
  isSkillContentEdit,
  isSkillSelectionEdit,
  toCompareSkill,
} from '@/[fsd]/entities/compare-versions';
import { toRunSettingsPayload } from '@/[fsd]/features/skill';
import { buildErrorMessage } from '@/common/utils';

/**
 * Stores the staged skill changes of one agent version, one request at a time, and tells what happened.
 * A request that fails does not stop the others: it is reported in `failures`.
 *
 * `api` carries the requests (so this stays free of React and of the store):
 * `updateSkillRelation`, `fetchSkillDetails`, `updateSkillVersion` and `fetchApplicationSkills`.
 *
 * @returns {Promise<{ failures: string[], savedContentKeys: string[], storedSkills: object[] }>}
 *   `storedSkills` is what the server has attached now, also after a partial failure.
 */
export const applySkillChanges = async ({ api, projectId, versionId, data, edits, matchSkillsByName }) => {
  const failures = [];
  const savedContentKeys = [];

  const relate = async (skill, hasRelation) => {
    try {
      await api
        .updateSkillRelation({
          projectId,
          skillId: skill.skill_id,
          entity_version_id: versionId,
          ...(hasRelation ? { skill_version_id: skill.version_id } : {}),
          has_relation: hasRelation,
        })
        .unwrap();
      return true;
    } catch (error) {
      failures.push(`${skill.name}: ${buildErrorMessage(error)}`);
      return false;
    }
  };

  const selection = edits[SKILLS_EDIT_KEY];
  if (isSkillSelectionEdit(selection)) {
    const { detach, attach } = diffSkillSelection(getSavedSkillItems(data), selection.items);
    const detached = [];
    for (const skill of detach) {
      if (await relate(skill, false)) detached.push(skill.skill_id);
    }
    for (const skill of attach) {
      // A skill that could not be detached keeps its version: attaching it again would only fail
      if (!detach.some(old => old.skill_id === skill.skill_id) || detached.includes(skill.skill_id)) {
        await relate(skill, true);
      }
    }
  }

  for (const key of Object.keys(edits).filter(name => isSkillContentEdit(edits[name]))) {
    const edit = edits[key];
    try {
      const detail = await api
        .fetchSkillDetails({ projectId, skillId: edit.skillId, versionId: edit.skillVersionId }, false)
        .unwrap();
      const stored = detail?.version_details ?? {};
      await api
        .updateSkillVersion({
          ...stored,
          projectId,
          skillId: edit.skillId,
          versionId: edit.skillVersionId,
          instructions: edit.instructions,
          run_settings: toRunSettingsPayload({
            ...(stored.run_settings ?? {}),
            ignore_project_context: edit.ignoreProjectContext,
          }),
        })
        .unwrap();
      savedContentKeys.push(key);
    } catch (error) {
      failures.push(`${edit.name ?? 'Skill'}: ${buildErrorMessage(error)}`);
    }
  }

  // The changes are stored by now: when the server cannot be read back, they are not reported as lost.
  // The skills that were wanted stand in for what is stored (a skill that failed to change is then shown as wanted).
  let storedSkills;
  try {
    const stored = await api.fetchApplicationSkills({ projectId, appVersionId: versionId }).unwrap();
    // Compared with a public version, skills pair by name, as the public side has other ids. A skill that was paired
    // with its public original keeps that pairing.
    const pairedKeys = new Map(
      getSavedSkillItems(data)
        .filter(skill => skill.matchKey)
        .map(skill => [String(skill.skill_id), skill.matchKey]),
    );
    storedSkills = (stored?.skills ?? [])
      .map(toCompareSkill)
      .map(skill =>
        matchSkillsByName
          ? { ...skill, matchKey: pairedKeys.get(String(skill.skill_id)) ?? buildPublicCompareKey(skill) }
          : skill,
      );
  } catch (error) {
    failures.push(`The saved skills could not be read again: ${buildErrorMessage(error)}`);
    storedSkills = isSkillSelectionEdit(selection) ? selection.items : getSavedSkillItems(data);
  }

  return { failures, savedContentKeys, storedSkills };
};
