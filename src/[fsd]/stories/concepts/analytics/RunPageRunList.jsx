import { memo } from 'react';

import { Box, Link as MuiLink } from '@mui/material';

import ConceptCard from './ConceptCard';
import { useListState } from './analyticsLists.state';

const SHOWN = 8;
const RunPageRunList = memo(props => {
  const { title, rows, color, format, tooltip } = props;
  const [all, setAll] = useListState(`run-list:${title}`, false, true);
  const styles = runPageRunListStyles();
  const list = rows.filter(row => row.value > 0).sort((a, b) => b.value - a.value);
  if (!list.length) return null;
  const max = list[0].value;
  return (
    <ConceptCard
      title={title}
      tooltip={tooltip}
    >
      <Box sx={styles.rows}>
        {(all ? list : list.slice(0, SHOWN)).map(row => (
          <Box
            key={row.name}
            sx={styles.row}
          >
            <Box
              component="span"
              title={row.name}
              sx={styles.rowName}
            >
              {row.content || row.name}
            </Box>
            <Box
              component="span"
              sx={styles.rowValue}
            >
              {format(row.value)}
            </Box>
            <Box sx={styles.track}>
              <Box
                sx={styles.fill}
                style={{ width: `${Math.max(2, (row.value / max) * 100)}%`, backgroundColor: color }}
              />
            </Box>
          </Box>
        ))}
      </Box>
      {list.length > SHOWN && !all && (
        <MuiLink
          component="button"
          type="button"
          onClick={() => setAll(true)}
          sx={styles.more}
        >
          {`${list.length - SHOWN} more`}
        </MuiLink>
      )}
    </ConceptCard>
  );
});
RunPageRunList.displayName = 'RunPageRunList';

/** @type {MuiSx} */
const runPageRunListStyles = () => ({
  rows: { display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.75rem' },
  row: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    gap: '0.25rem 0.75rem',
    fontSize: '0.75rem',
  },
  rowName: ({ palette }) => ({
    color: palette.text.secondary,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    '& a': { textDecoration: 'none' },
  }),
  rowValue: ({ palette }) => ({ color: palette.text.secondary, fontVariantNumeric: 'tabular-nums' }),
  track: ({ palette }) => ({
    gridColumn: '1 / -1',
    height: '0.25rem',
    borderRadius: '0.125rem',
    backgroundColor: palette.background.surface.interactive.active,
  }),
  fill: { height: '100%', borderRadius: '0.125rem' },
  more: { marginTop: '0.5rem', fontSize: '0.75rem' },
});

export default RunPageRunList;
