import { memo } from 'react';

import { Box } from '@mui/material';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import { AnalyticsFormatHelpers } from '@/[fsd]/features/settings/lib/helpers';

import AnalyticsCard from '../components/AnalyticsCard';

const { LIST_TIPS, PARTS } = AnalyticsV2Constants;
const { money, percent, share, short } = AnalyticsFormatHelpers;

// «Tokens and cost»: input, output, cache read and cache write of one row, with their share of the spent
const AnalyticsPartsTable = memo(props => {
  const { row } = props;

  const styles = analyticsPartsTableStyles();

  if (!(row.tokens > 0 || row.cost > 0)) return null;

  return (
    <AnalyticsCard
      title="Tokens and cost"
      tooltip={LIST_TIPS.chatParts}
      testId="analytics-card-parts"
    >
      <Box
        component="table"
        sx={styles.table}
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
              <td>{short(row.tokenParts[i])}</td>
              <td>{money(row.costParts[i])}</td>
              <td>{row.cost > 0 ? percent(share(row.costParts[i], row.cost)) : '—'}</td>
            </tr>
          ))}
          <tr className="total">
            <td>Total</td>
            <td>{short(row.tokens)}</td>
            <td>{money(row.cost)}</td>
            <td />
          </tr>
        </tbody>
      </Box>
    </AnalyticsCard>
  );
});

AnalyticsPartsTable.displayName = 'AnalyticsPartsTable';

/** @type {MuiSx} */
const analyticsPartsTableStyles = () => ({
  table: ({ palette }) => ({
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

export default AnalyticsPartsTable;
