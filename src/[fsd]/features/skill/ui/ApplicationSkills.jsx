import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { useFormikContext } from 'formik';

import { Box, Typography } from '@mui/material';

import { useGetApplicationSkillsQuery } from '@/[fsd]/features/skill/api';
import { ATTACHED_SKILLS_SEARCH_THRESHOLD, MAX_ATTACHED_SKILLS } from '@/[fsd]/features/skill/lib/constants';
import { filterAttachedSkills } from '@/[fsd]/features/skill/lib/helpers';
import { AccordionConstants } from '@/[fsd]/shared/lib/constants';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import BasicAccordion from '@/[fsd]/shared/ui/accordion/BasicAccordion';
import SimpleSearchBar from '@/[fsd]/shared/ui/input/SimpleSearchBar';

import SkillCard from './SkillCard.jsx';
import SkillMenu from './SkillMenu.jsx';

const SKILLS_TITLE = 'Skills';

/**
 * Skills accordion in the agent editor. Lists the skills attached to the current agent
 * version and lets the user attach/detach/change versions. Mirrors ApplicationTools.
 *
 * @param {Object} props
 * @param {string} [props.style]
 * @param {boolean} [props.disabled]
 * @param {string} [props.entityProjectId]
 */
const ApplicationSkills = memo(props => {
  const { style, disabled, entityProjectId } = props;
  const selectedProjectId = useSelectedProjectId();
  const projectId = entityProjectId || selectedProjectId;
  // Skill ids are per project, so a skill from another project must not open against the selected one.
  const isForeignProject = !!entityProjectId && String(entityProjectId) !== String(selectedProjectId);
  const { values } = useFormikContext();

  const entityVersionId = values?.version_details?.id;
  const isEntityUnsaved = !values?.id || !entityVersionId;
  const versionStatus = values?.version_details?.status;
  const isVersionLocked = versionStatus === 'published' || versionStatus === 'embedded';

  const { data: applicationSkills } = useGetApplicationSkillsQuery(
    { projectId, appVersionId: entityVersionId },
    { skip: !projectId || !entityVersionId },
  );

  const skills = useMemo(() => applicationSkills?.skills || [], [applicationSkills?.skills]);
  const maxSkills = applicationSkills?.max_skills ?? MAX_ATTACHED_SKILLS;

  const attachedSkillIds = useMemo(() => skills.map(skill => skill.skill_id), [skills]);
  const isAtLimit = skills.length >= maxSkills;

  const [search, setSearch] = useState('');
  const clearSearch = useCallback(() => setSearch(''), []);
  const isSearchable = skills.length > ATTACHED_SKILLS_SEARCH_THRESHOLD;

  // The bar unmounts below the threshold; a kept query would silently filter the list when it returns.
  useEffect(() => {
    if (!isSearchable) setSearch('');
  }, [isSearchable]);
  const visibleSkills = useMemo(
    () => (isSearchable ? filterAttachedSkills(skills, search) : skills),
    [isSearchable, skills, search],
  );

  return (
    <BasicAccordion
      style={style}
      showMode={AccordionConstants.AccordionShowMode.LeftMode}
      accordionSX={styles.accordionStyles}
      items={[
        {
          title: SKILLS_TITLE,
          content: (
            <Box
              sx={styles.containerStyles}
              data-testid="agent-skills-section"
            >
              <Box sx={styles.headerRow}>
                {!disabled && (
                  <SkillMenu
                    applicationId={values?.id}
                    entityVersionId={entityVersionId}
                    attachedSkillIds={attachedSkillIds}
                    disabled={isAtLimit}
                    isEntityUnsaved={isEntityUnsaved}
                    isVersionLocked={isVersionLocked}
                  />
                )}
                <Typography
                  variant="bodySmall"
                  sx={styles.counter}
                  data-testid="agent-skills-counter"
                >
                  {skills.length}/{maxSkills} skills added.
                </Typography>
              </Box>

              {isSearchable && (
                <SimpleSearchBar
                  searchQuery={search}
                  onSearchChange={setSearch}
                  onSearchClear={clearSearch}
                  placeholder="Search attached skills"
                  autoFocus={false}
                  data-testid="agent-skills-search"
                />
              )}

              {isSearchable && !visibleSkills.length && (
                <Typography
                  variant="bodySmall"
                  sx={styles.emptyMessage}
                  data-testid="agent-skills-search-empty"
                >
                  No attached skills match your search.
                </Typography>
              )}

              {visibleSkills.map(skill => (
                <SkillCard
                  key={skill.skill_id}
                  skill={skill}
                  entityVersionId={entityVersionId}
                  disabled={disabled || isVersionLocked}
                  isPublicView={disabled}
                  isForeignProject={isForeignProject}
                />
              ))}
            </Box>
          ),
        },
      ]}
    />
  );
});

ApplicationSkills.displayName = 'ApplicationSkills';

/** @type {MuiSx} */
const styles = {
  accordionStyles: {
    background: theme => `${theme.palette.background.default.tertiary} !important`,
  },
  containerStyles: {
    display: 'flex',
    flexDirection: 'column',
    gap: 1,
  },
  headerRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: '1rem',
    margin: '.75rem 0',
  },
  emptyMessage: ({ palette }) => ({
    color: palette.text.secondary,
  }),
  counter: ({ palette }) => ({
    color: palette.text.secondary,
    flexShrink: 0,
  }),
};

export default ApplicationSkills;
