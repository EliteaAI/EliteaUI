import { memo } from 'react';

import { Box } from '@mui/material';

import ConceptCard from './ConceptCard';
import { PARTS } from './analytics.constants';
import { percent, share } from './analytics.helpers';
import { HINT } from './analyticsLists.constants';
import { compact, spend } from './analyticsLists.helpers';

const money = spend,
  short = compact;
const PartsTable = memo(props => {
  const { row } = props;
  const styles = partsTableStyles();
  if (!row?.tp || !(row.tp[4] > 0 || row.cost > 0)) return null;
  return (
    <ConceptCard
      title="Tokens and cost"
      tooltip={HINT.parts}
    >
      <Box
        component="table"
        sx={styles.parts}
      >
        <thead>
          <tr>
            <th>Part</th>
            <th>Tokens</th>
            <th>Spent</th>
            <th>Share</th>
          </tr>
        </thead>
        <tbody>
          {PARTS.map((part, i) => (
            <tr key={part.label}>
              <td>
                <Box
                  component="i"
                  sx={styles.dot}
                  style={{ background: part.color }}
                />
                {part.label}
              </td>
              <td>{short(row.tp[i])}</td>
              <td>{money(row.cp[i])}</td>
              <td>{row.cost > 0 ? percent(share(row.cp[i], row.cost)) : '—'}</td>
            </tr>
          ))}
          <tr className="total">
            <td>Total</td>
            <td>{short(row.tp[4])}</td>
            <td>{money(row.cost)}</td>
            <td />
          </tr>
        </tbody>
      </Box>
    </ConceptCard>
  );
});
PartsTable.displayName = 'PartsTable';

/** @type {MuiSx} */
const partsTableStyles = () => ({
  parts: ({ palette }) => ({
    width: '100%',
    marginTop: '0.75rem',
    borderCollapse: 'collapse',
    fontSize: '0.75rem',
    color: palette.text.secondary,
    fontVariantNumeric: 'tabular-nums',
    '& th': {
      fontWeight: 500,
      color: palette.text.metrics || palette.text.disabled,
      textAlign: 'right',
      padding: '0.5rem',
      borderBottom: `0.0625rem solid ${palette.border.lines}`,
    },
    '& td': {
      textAlign: 'right',
      padding: '0.5rem',
      borderBottom: `0.0625rem solid ${palette.border.lines}`,
    },
    '& th:first-of-type, & td:first-of-type': { textAlign: 'left' },
    '& th:not(:first-of-type)': { width: '6.875rem' },
    '& tr.total td': { fontWeight: 600, borderBottom: 'none' },
  }),
  dot: {
    display: 'inline-block',
    width: '0.5rem',
    height: '0.5rem',
    borderRadius: '50%',
    marginRight: '0.5rem',
  },
});

export default PartsTable;
