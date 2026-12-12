import { memo, useState } from 'react';

import { Box, Link as MuiLink, Typography } from '@mui/material';

const SHOWN = 5;
const RunBoxRunList = memo(props => {
  const { title, rows, columns } = props;
  const [all, setAll] = useState(false);
  const styles = runBoxRunListStyles(columns.length);
  if (!rows.length) return null;
  return (
    <Box>
      <Box sx={[styles.grid, styles.head]}>
        <Typography
          variant="labelSmall"
          component="h6"
          sx={styles.listTitle}
        >
          {title}
        </Typography>
        {columns.map(column => (
          <span key={column.label}>{column.label}</span>
        ))}
      </Box>
      {(all ? rows : rows.slice(0, SHOWN)).map((row, i) => (
        <Box
          key={`${row.name}:${i}`}
          sx={[styles.grid, styles.line]}
        >
          <span title={String(row.name)}>{row.name}</span>
          {columns.map(column => (
            <Box
              component="span"
              key={column.label}
              sx={column.bad && column.value(row) > 0 ? styles.error : undefined}
            >
              {column.show(row)}
            </Box>
          ))}
        </Box>
      ))}
      {rows.length > SHOWN && !all && (
        <MuiLink
          component="button"
          type="button"
          onClick={() => setAll(true)}
          sx={styles.more}
        >
          {`${rows.length - SHOWN} more`}
        </MuiLink>
      )}
    </Box>
  );
});
RunBoxRunList.displayName = 'RunBoxRunList';

/** @type {MuiSx} */
const runBoxRunListStyles = (columns = 0) => ({
  grid: {
    display: 'grid',
    gridTemplateColumns: `minmax(0, 1fr)${' 3.75rem'.repeat(columns)}`,
    gap: '0.75rem',
    alignItems: 'baseline',
    fontSize: '0.75rem',
    '& > :not(:first-child)': { textAlign: 'right', fontVariantNumeric: 'tabular-nums' },
  },
  head: ({ palette }) => ({
    paddingBottom: '0.25rem',
    borderBottom: `0.0625rem solid ${palette.border.lines}`,
    color: palette.text.metrics || palette.text.disabled,
  }),
  listTitle: ({ palette }) => ({ color: palette.text.metrics || palette.text.disabled }),
  line: ({ palette }) => ({
    padding: '0.25rem 0',
    color: palette.text.secondary,
    '& > :first-child': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  }),
  more: { fontSize: '0.75rem', marginTop: '0.25rem' },
  error: ({ palette }) => ({ color: palette.text.errorStrong }),
});

export default RunBoxRunList;
