/**
 * The edit the compare dialog stages for an attached skill version: its instructions and "Include project context"
 * as typed, with the stored values they started from (`saved`), so an edit reverted to them counts as saved.
 */
export const buildSkillContentEdit = ({ skill, instructions, ignoreProjectContext, saved }) => ({
  skillId: skill.skill_id,
  skillVersionId: skill.version_id,
  name: skill.name,
  instructions,
  ignoreProjectContext,
  saved,
});
