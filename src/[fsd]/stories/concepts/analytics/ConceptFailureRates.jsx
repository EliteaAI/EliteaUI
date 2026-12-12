// «Failure rate by type»: one row per kind of call with a bar, Failed as a percent (the count on hover), Calls and Avg time
// The same block on the Health tab and on the run page's Health.
import { memo } from 'react';

import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
} from '@mui/material';

import ConceptCard from './ConceptCard';
import { COLORS } from './analytics.constants';
import { int, percent, share } from './analytics.helpers';
import { FAILURE_COLOR } from './analyticsLists.constants';
import { duration } from './analyticsLists.helpers';

const TYPES = {
  llm: 'Model calls',
  tool: 'Tool calls',
  api: 'API requests',
  rpc: 'Internal calls',
  socketio: 'Chat connection',
  agent: 'Agent events',
  guardrail: 'Guardrail checks',
  schedule: 'Schedules',
};

const ConceptFailureRates = memo(props => {
  // health: type -> [calls, failed, average ms]
  const { health: h } = props;
  const styles = conceptFailureRatesStyles();
  const types = Object.keys(h)
    .filter(type => h[type]?.[0])
    .sort((a, b) => share(h[b][1], h[b][0]) - share(h[a][1], h[a][0]) || h[b][0] - h[a][0]);
  if (!types.length) return null;
  return (
    <ConceptCard
      title="Failure rate by type"
      testId="concept-failure-types"
    >
      <TableContainer sx={styles.container}>
        <Table
          size="small"
          sx={styles.table}
          aria-label="Failure rate by type"
        >
          <TableHead>
            <TableRow>
              <TableCell>Type</TableCell>
              <TableCell
                aria-label="Failure rate bar"
                sx={styles.barCell}
              />
              <TableCell align="right">Failed</TableCell>
              <TableCell align="right">Calls</TableCell>
              <TableCell align="right">Avg time</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {types.map(type => {
              const [total, errors, ms] = h[type],
                rate = share(errors, total);
              return (
                <TableRow key={type}>
                  <TableCell>{TYPES[type] || type}</TableCell>
                  <TableCell sx={styles.barCell}>
                    <Box sx={styles.track}>
                      <Box
                        sx={styles.bar}
                        style={{
                          width: `${Math.max(rate, errors ? 0.6 : 0)}%`,
                          backgroundColor: rate >= 10 ? FAILURE_COLOR : COLORS.chart,
                        }}
                      />
                    </Box>
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title={`${int(errors)} of ${int(total)} calls failed`}>
                      <Box
                        component="span"
                        tabIndex={0}
                        sx={rate >= 10 ? styles.error : undefined}
                      >
                        {percent(rate)}
                      </Box>
                    </Tooltip>
                  </TableCell>
                  <TableCell align="right">{int(total)}</TableCell>
                  <TableCell align="right">{duration(ms)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </ConceptCard>
  );
});
ConceptFailureRates.displayName = 'ConceptFailureRates';
/** @type {MuiSx} */
const conceptFailureRatesStyles = () => ({
  container: { marginTop: '0.5rem' },
  table: ({ palette }) => ({
    minWidth: '32rem',
    '& .MuiTableCell-root': {
      border: 0,
      padding: '0.5rem 0.375rem',
      color: palette.text.secondary,
      fontSize: '0.75rem',
      fontVariantNumeric: 'tabular-nums',
      whiteSpace: 'nowrap',
    },
    '& .MuiTableHead-root .MuiTableCell-root': {
      color: palette.text.metrics || palette.text.disabled,
      fontSize: '0.6875rem',
    },
  }),
  barCell: { width: '40%' },
  track: ({ palette }) => ({
    height: '0.5rem',
    borderRadius: '0.25rem',
    overflow: 'hidden',
    backgroundColor: palette.background.surface.interactive.active,
  }),
  bar: { height: '100%', borderRadius: '0.25rem' },
  error: ({ palette }) => ({ color: palette.text.errorStrong }),
});
export default ConceptFailureRates;
