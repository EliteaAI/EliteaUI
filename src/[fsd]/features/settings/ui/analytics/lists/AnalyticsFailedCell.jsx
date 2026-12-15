import { memo } from 'react';

import { Box } from '@mui/material';

import { AnalyticsFormatHelpers, AnalyticsListsHelpers } from '@/[fsd]/features/settings/lib/helpers';

const { int, percent, share } = AnalyticsFormatHelpers;

// The count of failed runs and its share beside it; from a tenth of the runs both turn red
const AnalyticsFailedCell = memo(props => {
  const { failed, of } = props;

  const styles = analyticsFailedCellStyles();

  if (failed < 0) return '—';

  const rate = share(failed, of);
  const alert = failed > 0 && rate >= AnalyticsListsHelpers.FAILED_SHARE_ALERT;

  return (
    <Box
      component="span"
      sx={[styles.root, alert && styles.alert]}
    >
      <Box component="span">{int(failed)}</Box>
      <Box
        component="small"
        sx={styles.percent}
      >
        {failed ? percent(rate) : ''}
      </Box>
    </Box>
  );
});

AnalyticsFailedCell.displayName = 'AnalyticsFailedCell';

/** @type {MuiSx} */
const analyticsFailedCellStyles = () => ({
  root: { display: 'inline-flex', alignItems: 'baseline', gap: '0.5rem' },
  percent: ({ palette }) => ({
    minWidth: '2.25rem',
    fontSize: '0.6875rem',
    color: palette.text.metrics || palette.text.disabled,
  }),
  alert: ({ palette }) => ({ color: palette.text.errorStrong, '& small': { color: 'inherit' } }),
});

export default AnalyticsFailedCell;
