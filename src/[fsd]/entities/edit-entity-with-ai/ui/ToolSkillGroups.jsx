import { memo, useMemo } from 'react';

import { Box, Typography } from '@mui/material';

import { splitToolsAndSkills } from '../lib/helpers';

/**
 * Lists items in two groups under their own headings: tools (toolkits, MCP servers, agents, pipelines) and
 * skills. A group without items is not shown.
 * stickyLabels keeps a group heading at the top of the scrolling container while its group is scrolled through.
 */
const ToolSkillGroups = memo(props => {
  const {
    items = [],
    renderItem,
    getKey,
    getEntityType,
    toolsLabel = 'Tools:',
    skillsLabel = 'Skills:',
    testIdPrefix = 'tool-skill-groups',
    stickyLabels = false,
  } = props;

  const { tools, skills } = useMemo(() => splitToolsAndSkills(items, getEntityType), [items, getEntityType]);

  const styles = toolSkillGroupsStyles(stickyLabels);

  const groups = [
    { id: 'tools', label: toolsLabel, groupItems: tools },
    { id: 'skills', label: skillsLabel, groupItems: skills },
  ].filter(group => group.groupItems.length > 0);

  return (
    <Box sx={styles.root}>
      {groups.map(({ id, label, groupItems }) => (
        <Box
          key={id}
          sx={styles.group}
          data-testid={`${testIdPrefix}-${id}`}
        >
          <Typography sx={styles.groupLabel}>{label}</Typography>
          <Box sx={styles.list}>
            {groupItems.map((item, index) => (
              <Box
                key={getKey ? getKey(item) : `${item.entityType}:${item.id}`}
                sx={styles.entry}
              >
                {renderItem(item, index)}
              </Box>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
});

ToolSkillGroups.displayName = 'ToolSkillGroups';

/** @type {MuiSx} */
const toolSkillGroupsStyles = stickyLabels => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
  },
  group: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  groupLabel: ({ palette }) => ({
    fontSize: '0.75rem',
    fontWeight: 500,
    lineHeight: '1rem',
    letterSpacing: '0.045rem',
    textTransform: 'uppercase',
    color: 'text.primary',
    ...(stickyLabels && {
      position: 'sticky',
      top: 0,
      zIndex: 1,
      padding: '0.5rem 0',
      // The pinned heading must cover the list scrolling under it, so this background has to match the
      // surface the groups are rendered on (here the non-simple BaseModal paper).
      backgroundColor: palette.background.default.tertiary,
    }),
  }),
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  entry: {
    display: 'block',
  },
});

export default ToolSkillGroups;
