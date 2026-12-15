import { memo, useMemo } from 'react';

import { Box, Tooltip } from '@mui/material';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import { AnalyticsFormatHelpers, AnalyticsListsHelpers } from '@/[fsd]/features/settings/lib/helpers';

import AnalyticsCard from '../components/AnalyticsCard';
import {
  analyticsColumnSx,
  analyticsHeaderCellSx,
  analyticsRowMinWidthSx,
  analyticsTableStyles,
} from '../components/analyticsTable.styles';

const { COLORS, FAILURE_TYPE_LABELS, LIST_TIPS } = AnalyticsV2Constants;
const { duration, int, percent, share } = AnalyticsFormatHelpers;
const { FAILED_SHARE_ALERT, failureTypes } = AnalyticsListsHelpers;

const COLUMNS = [
  { key: 'type', label: 'Type', flex: 1.5 },
  { key: 'bar', label: '', flex: 3 },
  { key: 'failed', label: 'Failed', flex: 1 },
  { key: 'calls', label: 'Calls', flex: 1 },
  { key: 'time', label: 'Avg time', flex: 1 },
];

const ROW_MIN_WIDTH = analyticsRowMinWidthSx(COLUMNS);

// Every kind of call, by the share of it that failed: a bar, the share, the calls and the average time.
// `health`: type -> [calls, failed, average ms]
const AnalyticsFailureRates = memo(props => {
  const { health } = props;

  const styles = analyticsFailureRatesStyles();

  const types = useMemo(() => failureTypes(health), [health]);

  if (!types.length) return null;

  return (
    <AnalyticsCard
      title="Failure rate by type"
      tooltip={LIST_TIPS.failureRates}
      testId="analytics-failure-types"
    >
      <Box sx={[analyticsTableStyles.tableWrapper, styles.wrapper]}>
        <Box sx={[analyticsTableStyles.tableHeader, ROW_MIN_WIDTH]}>
          {COLUMNS.map(column => (
            <Box
              key={column.key}
              sx={[
                analyticsTableStyles.tableCell,
                analyticsHeaderCellSx,
                analyticsColumnSx(column),
                column.key !== 'type' && column.key !== 'bar' && styles.number,
              ]}
            >
              {column.label}
            </Box>
          ))}
        </Box>
        {types.map(type => {
          const [calls, failed, ms] = health[type];
          const rate = share(failed, calls);
          const alert = rate >= FAILED_SHARE_ALERT;
          return (
            <Box
              key={type}
              sx={[analyticsTableStyles.tableRow, styles.row, ROW_MIN_WIDTH]}
              data-testid={`analytics-failure-type-${type}`}
            >
              <Box sx={[analyticsTableStyles.tableCellValue, analyticsColumnSx(COLUMNS[0])]}>
                {FAILURE_TYPE_LABELS[type] || type}
              </Box>
              <Box sx={[analyticsTableStyles.tableCellValue, analyticsColumnSx(COLUMNS[1])]}>
                <Box
                  sx={styles.track}
                  aria-hidden
                >
                  <Box
                    sx={styles.bar(Math.max(rate, failed ? 0.6 : 0), alert ? COLORS.failure : COLORS.chart)}
                  />
                </Box>
              </Box>
              <Box sx={[analyticsTableStyles.tableCellValue, analyticsColumnSx(COLUMNS[2]), styles.number]}>
                <Tooltip title={`${int(failed)} of ${int(calls)} calls failed`}>
                  <Box
                    component="span"
                    tabIndex={0}
                    sx={alert ? styles.alert : undefined}
                  >
                    {percent(rate)}
                  </Box>
                </Tooltip>
              </Box>
              <Box sx={[analyticsTableStyles.tableCellValue, analyticsColumnSx(COLUMNS[3]), styles.number]}>
                {int(calls)}
              </Box>
              <Box sx={[analyticsTableStyles.tableCellValue, analyticsColumnSx(COLUMNS[4]), styles.number]}>
                {duration(ms)}
              </Box>
            </Box>
          );
        })}
      </Box>
    </AnalyticsCard>
  );
});

AnalyticsFailureRates.displayName = 'AnalyticsFailureRates';

/** @type {MuiSx} */
const analyticsFailureRatesStyles = () => ({
  wrapper: { marginTop: '0.5rem' },
  row: { alignItems: 'center', '&:hover': { backgroundColor: 'transparent' } },
  number: { textAlign: 'right', fontVariantNumeric: 'tabular-nums' },
  track: ({ palette }) => ({
    height: '0.5rem',
    borderRadius: '0.25rem',
    overflow: 'hidden',
    backgroundColor: palette.components.usageMeter.trackBackground,
  }),
  bar: (width, color) => ({
    height: '100%',
    borderRadius: '0.25rem',
    width: `${width}%`,
    backgroundColor: color,
  }),
  alert: ({ palette }) => ({ color: palette.text.errorStrong }),
});

export default AnalyticsFailureRates;
