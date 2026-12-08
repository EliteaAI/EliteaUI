import { memo, useCallback, useMemo } from 'react';

import { LATEST_VERSION_NAME } from '@/[fsd]/entities/version';
import { useSkillDetailsQuery } from '@/[fsd]/features/skill/api';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { Select } from '@/[fsd]/shared/ui';

// Moves an attached skill to another of its versions, inside the compare dialog (nothing is saved here)
const CompareSkillVersionSelect = memo(props => {
  const { skill, onSelect } = props;
  const projectId = useSelectedProjectId();

  const { data: skillDetails } = useSkillDetailsQuery(
    { projectId, skillId: skill.skill_id },
    { skip: !projectId || !skill.skill_id },
  );

  const versions = useMemo(
    () =>
      [...(skillDetails?.versions ?? [])].sort((a, b) => {
        const aLatest = a.name === LATEST_VERSION_NAME;
        const bLatest = b.name === LATEST_VERSION_NAME;
        if (aLatest !== bLatest) return aLatest ? -1 : 1;
        return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
      }),
    [skillDetails?.versions],
  );

  // The attached version is always on offer, so it shows while the versions of the skill are still loading
  const options = useMemo(() => {
    const list = versions.map(version => ({ label: version.name, value: version.id }));
    return list.some(option => option.value === skill.version_id)
      ? list
      : [{ label: skill.version_name ?? 'unknown', value: skill.version_id }, ...list];
  }, [versions, skill.version_id, skill.version_name]);

  const handleChange = useCallback(
    versionId => {
      const version = versions.find(item => item.id === versionId);
      if (version && version.id !== skill.version_id) onSelect?.(version);
    },
    [versions, onSelect, skill.version_id],
  );

  return (
    <Select.SingleSelect
      value={skill.version_id}
      options={options}
      onValueChange={handleChange}
      label="Version"
      showBorder
      inputProps={{ 'data-testid': `compare-skill-version-select-${skill.skill_id}` }}
    />
  );
});

CompareSkillVersionSelect.displayName = 'CompareSkillVersionSelect';

export default CompareSkillVersionSelect;
