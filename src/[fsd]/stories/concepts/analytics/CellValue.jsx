import { memo } from 'react';

import { Box } from '@mui/material';

import CutTableCardLink from './CutTableCardLink';
import TypeIcon from './TypeIcon';
import { int, percent, share } from './analytics.helpers';
import { hasCard } from './analyticsCards.helpers';

const CellValue = memo(props => {
  const { column, row, days } = props;
  const styles = cellValueStyles();
  const value = column.getValue(row);
  if (column.failed) {
    if (value < 0) return '—';
    const all = column.failed.total(row);
    const bad = value > 0 && share(value, all) >= 10;
    return (
      <Box
        component="span"
        sx={[styles.failure, bad && styles.error]}
      >
        <span>{int(value)}</span>
        <small>{value ? percent(share(value, all)) : ''}</small>
      </Box>
    );
  }
  if (column.status)
    return value ? (
      <Box
        component="span"
        sx={styles.error}
      >
        Failed
      </Box>
    ) : (
      'Success'
    );
  const text = column.getText ? column.getText(row) : column.format(value, row);
  if (!column.isText) return text;
  const target = column.link?.(row);
  return (
    <Box
      component="span"
      sx={styles.name}
    >
      {column.kind && (
        <TypeIcon
          kind={column.kind(row)}
          linked={Boolean(target && hasCard(target.tab, target.id, days))}
        />
      )}
      <CutTableCardLink
        target={target}
        days={days}
      >
        {text}
      </CutTableCardLink>
    </Box>
  );
});
CellValue.displayName = 'CellValue';

/** @type {MuiSx} */
const cellValueStyles = () => ({
  name: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.375rem',
    minWidth: 0,
    '& > :last-child': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  },
  failure: ({ palette }) => ({
    display: 'inline-flex',
    alignItems: 'baseline',
    gap: '0.5rem',
    '& small': {
      minWidth: '2.25rem',
      fontSize: '0.6875rem',
      color: palette.text.metrics || palette.text.disabled,
    },
  }),
  error: ({ palette }) => ({
    color: palette.text.errorStrong,
    '& small': { color: 'inherit' },
  }),
});

export default CellValue;
