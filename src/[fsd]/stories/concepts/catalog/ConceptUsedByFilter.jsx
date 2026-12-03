// «Used by» of the concept's filter panel, own skills only: All, or the skills no agent uses, each with its number in
// the project. The choice is not_in_agents in the address and in the list request, which dev does not take yet.
// Rows as «Created by» (the team's folder rows), the number as a folder's.
import { memo, useCallback } from 'react';

import { useSearchParams } from 'react-router-dom';

import { Box, Typography } from '@mui/material';

import { useTotalSkillsQuery } from '@/[fsd]/features/skill/api';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';

import { NOT_IN_AGENTS_PARAM } from './catalog.constants';
import { panelChoiceRowStyle, panelTitleStyle } from './panelStyles';

const ConceptUsedByFilter = memo(props => {
  const { onChange } = props;
  const projectId = useSelectedProjectId();
  const [searchParams, setSearchParams] = useSearchParams();
  const isNotInAgents = searchParams.get(NOT_IN_AGENTS_PARAM) === 'true';
  const { data: all } = useTotalSkillsQuery({ projectId, params: {} }, { skip: !projectId });
  const { data: unused } = useTotalSkillsQuery(
    { projectId, params: { [NOT_IN_AGENTS_PARAM]: true } },
    { skip: !projectId },
  );

  const onSelect = useCallback(
    value => () => {
      setSearchParams(
        current => {
          const next = new URLSearchParams(current);
          if (value) next.set(NOT_IN_AGENTS_PARAM, 'true');
          else next.delete(NOT_IN_AGENTS_PARAM);
          return next;
        },
        { replace: true },
      );
      onChange?.();
    },
    [onChange, setSearchParams],
  );

  const rows = [
    { value: false, name: 'All', count: all?.total },
    { value: true, name: 'Not in any agent', count: unused?.total },
  ];
  const styles = conceptUsedByFilterStyles();

  return (
    <Box sx={styles.container}>
      <Typography
        component="div"
        variant="subtitle"
        sx={[panelTitleStyle, styles.title]}
      >
        Used by
      </Typography>
      <Box sx={styles.list}>
        {rows.map(row => (
          <Box
            key={row.name}
            role="button"
            tabIndex={0}
            aria-pressed={isNotInAgents === row.value}
            onClick={onSelect(row.value)}
            onKeyDown={event => (event.key === 'Enter' || event.key === ' ') && onSelect(row.value)()}
            sx={panelChoiceRowStyle(isNotInAgents === row.value)}
            data-testid={`used-by-${row.value ? 'none' : 'all'}`}
          >
            <Typography
              variant="labelMedium"
              sx={styles.name}
            >
              {row.name}
            </Typography>
            {row.count != null && (
              <Typography
                variant="labelSmall"
                sx={styles.count}
              >
                ({row.count})
              </Typography>
            )}
          </Box>
        ))}
      </Box>
    </Box>
  );
});

ConceptUsedByFilter.displayName = 'ConceptUsedByFilter';

/** @type {MuiSx} */
const conceptUsedByFilterStyles = () => ({
  container: {
    marginBottom: '1.5rem',
    flexShrink: 0,
  },
  title: {
    marginBottom: '0.5rem',
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '.5rem',
    padding: '0.25rem 0 0.375rem',
  },
  name: ({ palette }) => ({
    color: palette.text.secondary,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }),
  // FolderItem's number
  count: ({ palette }) => ({
    color: palette.text.primary,
    flexShrink: 0,
    marginLeft: '.375rem',
  }),
});

export default ConceptUsedByFilter;
