import { memo, useCallback, useMemo } from 'react';

import { Box, Typography } from '@mui/material';

import { SKILL_EDITOR_VIEWS, SKILL_FILES_SEARCH_PARAMS } from '@/[fsd]/features/skill/lib/constants';
import { SearchParams } from '@/common/constants';
import { getBasename } from '@/routes';

import { buildCompareFileEntries, summarizeCompareFiles } from '../lib/helpers';
import { useCompareSkillOwnerProjectId } from '../lib/hooks/useCompareSkillContent.hooks';
import { useCompareSkillFiles } from '../lib/hooks/useCompareSkillFiles.hooks';
import { useSkillFileTreeActions } from '../lib/hooks/useSkillFileTreeActions.hooks';
import SkillFileActionDialogs from './skill-files/SkillFileActionDialogs';
import SkillFilesBar from './skill-files/SkillFilesBar';

const noop = () => {};

// The Files card of the Skill Details page, for an attached skill: what the skill version holds, files to add (the
// same file picker, stored at once as on that page), Open Files to see them there, and, when the skill is also
// on the other side, how the files of the two differ.
const CompareSkillFiles = memo(props => {
  const { skill, other, readOnly = false } = props;
  const styles = compareSkillFilesStyles();

  const projectId = useCompareSkillOwnerProjectId(skill);
  const own = useCompareSkillFiles(skill);
  const counterpart = useCompareSkillFiles(other ?? skill);

  const scope = useMemo(
    () => ({ projectId, skillId: skill.skill_id, versionId: skill.version_id }),
    [projectId, skill.skill_id, skill.version_id],
  );
  const treeActions = useSkillFileTreeActions({
    scope,
    files: own.files,
    openPath: null,
    onOpenPathChange: noop,
  });

  const handleOpen = useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    const viewMode = params.get(SearchParams.ViewMode);
    const query = new URLSearchParams({
      ...(viewMode ? { [SearchParams.ViewMode]: viewMode } : {}),
      [SKILL_FILES_SEARCH_PARAMS.view]: SKILL_EDITOR_VIEWS.files,
    });
    // The version id is part of the path: without it the page opens the skill's default version, not this one
    const versionPath = skill.version_id ? `/${skill.version_id}` : '';
    const path = `skills/all/${skill.skill_id}${versionPath}`;
    window.open(
      `${window.location.protocol}//${window.location.host}${getBasename()}/${path}?${query}`,
      '_blank',
    );
  }, [skill.skill_id, skill.version_id]);

  // Seen from this side, a file only here is new and a file only on the other side is removed
  const summary = useMemo(
    () => (other ? summarizeCompareFiles(buildCompareFileEntries(counterpart.files, own.files)) : ''),
    [other, own.files, counterpart.files],
  );

  if (own.isLoading || counterpart.isLoading) return null;

  return (
    <Box
      sx={styles.root}
      data-testid={`compare-skill-files-${skill.skill_id}`}
    >
      <SkillFilesBar
        files={own.files}
        // A skill of a published agent is a copy in the public project, which is not opened from here
        onOpen={skill.isPublic ? undefined : handleOpen}
        onAdd={readOnly ? undefined : treeActions.onAddFiles}
        sx={styles.bar}
      />
      {other && (
        <Typography
          variant="bodySmall"
          color={summary ? 'text.warning' : 'text.secondary'}
          data-testid={`compare-skill-files-summary-${skill.skill_id}`}
        >
          {summary ? `Compared with the other side: ${summary}` : 'The files are the same on both sides.'}
        </Typography>
      )}
      <SkillFileActionDialogs treeActions={treeActions} />
    </Box>
  );
});

CompareSkillFiles.displayName = 'CompareSkillFiles';

/** @type {MuiSx} */
const compareSkillFilesStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  bar: {
    padding: 0,
  },
});

export default CompareSkillFiles;
