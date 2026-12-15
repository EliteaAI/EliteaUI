import { memo, useMemo } from 'react';

import { Box, Typography, alpha } from '@mui/material';

import { AnalyticsV2Constants } from '@/[fsd]/features/settings/lib/constants';
import { AnalyticsFormatHelpers } from '@/[fsd]/features/settings/lib/helpers';
import { InfoTooltip } from '@/[fsd]/shared/ui/tooltip';

import AnalyticsChange from '../components/AnalyticsChange';
import AnalyticsLink from '../components/AnalyticsLink';
import { tileLabelSx } from '../components/kpiCard.styles';

const { int, percent, share } = AnalyticsFormatHelpers;

// The failed-calls strip: red whenever any call failed, no threshold
const AnalyticsFailedStrip = memo(props => {
  const { kpi, before, onMore } = props;

  const styles = analyticsFailedStripStyles();

  const { rate, change } = useMemo(() => {
    const currentRate = share(kpi.failed, kpi.failedOf);
    const rateBefore = before && share(before.failed, before.failedOf);
    if (rateBefore == null) return { rate: currentRate, change: null };
    if (currentRate > rateBefore + 1)
      return { rate: currentRate, change: { text: `from ${percent(rateBefore)}`, tone: 'bad', arrow: '▲ ' } };
    if (currentRate < rateBefore - 1)
      return {
        rate: currentRate,
        change: { text: `from ${percent(rateBefore)}`, tone: 'down', arrow: '▼ ' },
      };
    return { rate: currentRate, change: { text: `was ${percent(rateBefore)}`, tone: 'flat', arrow: '' } };
  }, [kpi.failed, kpi.failedOf, before]);
  const isAlert = kpi.failed > 0;

  return (
    <Box
      sx={[styles.strip, isAlert && styles.alert]}
      data-testid="analytics-failed-strip"
    >
      <Box sx={styles.label}>
        <Typography
          variant="labelSmall"
          sx={styles.title}
          data-role="tile-label"
        >
          Failed model calls
        </Typography>
        <InfoTooltip
          infoTooltip={{ title: AnalyticsV2Constants.TIPS.failed, icon: { width: 12, height: 12 } }}
        />
      </Box>
      <Typography
        variant="headingSmall"
        sx={[styles.value, isAlert && styles.alertValue]}
      >
        {kpi.failedOf ? percent(rate) : '—'}
      </Typography>
      <Typography
        component="div"
        variant="bodySmall"
        sx={styles.note}
      >
        {change && Boolean(kpi.failedOf) && (
          <>
            <AnalyticsChange change={change} />
            {' · '}
          </>
        )}
        {`${int(kpi.failed)} of ${int(kpi.failedOf)} from users' accounts`}
      </Typography>
      <AnalyticsLink
        onClick={onMore}
        sx={styles.more}
      >
        More details
      </AnalyticsLink>
    </Box>
  );
});

AnalyticsFailedStrip.displayName = 'AnalyticsFailedStrip';

/** @type {MuiSx} */
const analyticsFailedStripStyles = () => ({
  strip: ({ palette }) => ({
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '0.25rem 0.75rem',
    padding: '0.625rem 1rem',
    borderRadius: '0.5rem',
    backgroundColor: palette.background.surface.interactive.default,
    '& > button': { opacity: 0, transition: 'opacity 0.15s' },
    '&:hover > button, &:focus-within > button': { opacity: 1 },
    '@media (hover: none)': { '& > button': { opacity: 1 } },
  }),
  alert: ({ palette }) => ({
    backgroundColor: alpha(palette.error.main, 0.12),
    boxShadow: `inset 0 0 0 0.0625rem ${alpha(palette.error.main, 0.45)}`,
  }),
  alertValue: ({ palette }) => ({ color: palette.text.errorStrong }),
  label: { display: 'flex', alignItems: 'center', gap: '0.25rem' },
  title: tileLabelSx,
  value: ({ palette }) => ({ color: palette.text.secondary }),
  note: ({ palette }) => ({ color: palette.text.metrics || palette.text.disabled }),
  more: { alignSelf: 'center', marginLeft: 'auto' },
});

export default AnalyticsFailedStrip;
