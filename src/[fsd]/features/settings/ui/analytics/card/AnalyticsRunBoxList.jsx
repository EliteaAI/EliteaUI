import { memo, useCallback, useState } from 'react';

import { Box, Typography } from '@mui/material';

import { Text } from '@/[fsd]/shared/ui';

import AnalyticsLink from '../components/AnalyticsLink';

const SHOWN = 5;

// One list of a run box (models, tools, agents it called): a name and its numbers, five rows and «N more»
const AnalyticsRunBoxList = memo(props => {
  const { title, rows, columns } = props;

  const styles = analyticsRunBoxListStyles(columns.length);
  const [isAll, setIsAll] = useState(false);

  const handleMore = useCallback(() => setIsAll(true), []);

  if (!rows.length) return null;

  return (
    <Box data-testid={`analytics-run-box-${title}`}>
      <Box sx={[styles.grid, styles.head]}>
        <Typography
          variant="labelSmall"
          component="h6"
          sx={styles.title}
        >
          {title}
        </Typography>
        {columns.map(column => (
          <Box
            component="span"
            key={column.label}
          >
            {column.label}
          </Box>
        ))}
      </Box>
      {(isAll ? rows : rows.slice(0, SHOWN)).map(row => (
        <Box
          key={row.key}
          sx={[styles.grid, styles.line]}
        >
          <Text.EllipsisTypography
            variant="inherit"
            color="inherit"
            sx={styles.name}
          >
            {row.name}
          </Text.EllipsisTypography>
          {columns.map(column => (
            <Box
              component="span"
              key={column.label}
              sx={column.isBad && column.value(row) > 0 ? styles.error : undefined}
            >
              {column.value(row) > 0 ? column.format(column.value(row)) : '—'}
            </Box>
          ))}
        </Box>
      ))}
      {rows.length > SHOWN && !isAll && (
        <AnalyticsLink
          onClick={handleMore}
          sx={styles.more}
        >
          {`${rows.length - SHOWN} more`}
        </AnalyticsLink>
      )}
    </Box>
  );
});

AnalyticsRunBoxList.displayName = 'AnalyticsRunBoxList';

/** @type {MuiSx} */
const analyticsRunBoxListStyles = (columns = 0) => ({
  grid: {
    display: 'grid',
    gridTemplateColumns: `minmax(0, 1fr)${' 3.75rem'.repeat(columns)}`,
    gap: '0.75rem',
    alignItems: 'baseline',
    fontSize: '0.75rem',
    '& > :not(:first-of-type)': { textAlign: 'right', fontVariantNumeric: 'tabular-nums' },
  },
  head: ({ palette }) => ({
    paddingBottom: '0.25rem',
    borderBottom: `0.0625rem solid ${palette.border.lines}`,
    color: palette.text.metrics || palette.text.disabled,
  }),
  title: ({ palette }) => ({ color: palette.text.metrics || palette.text.disabled }),
  line: ({ palette }) => ({ padding: '0.25rem 0', color: palette.text.secondary }),
  name: { marginRight: 0 },
  more: { fontSize: '0.75rem', marginTop: '0.25rem' },
  error: ({ palette }) => ({ color: palette.text.errorStrong }),
});

export default AnalyticsRunBoxList;
