import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { StatusDot, Text } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS, BaseBtn } from '@/[fsd]/shared/ui/button';
import EditIcon from '@/components/Icons/EditIcon';
import LockSimple from '@/components/Icons/LockSimple';
import PlayIcon from '@/components/Icons/PlayIcon';

import { NEED_ACTIONS } from '../lib/constants/projectQuality.constants';

// One trouble of «What needs you»: what is wrong, which tab says so, the counts, and one button to act on it
const QualityNeedRow = memo(props => {
  const { need, onAction, busy = false } = props;
  const { title, source, detail, color, action } = need;
  const styles = qualityNeedRowStyles();

  const actionIcons = {
    [NEED_ACTIONS.run]: (
      <PlayIcon
        fill="currentColor"
        sx={styles.icon}
      />
    ),
    [NEED_ACTIONS.rework]: <EditIcon fontSize="small" />,
    [NEED_ACTIONS.signIn]: (
      <LockSimple
        fill="currentColor"
        sx={styles.icon}
      />
    ),
  };

  return (
    <Box
      sx={styles.root}
      data-testid="quality-overview-need"
    >
      <Box sx={styles.title}>
        <StatusDot color={color} />
        <Typography
          variant="labelMedium"
          sx={styles.text}
        >
          {title}
        </Typography>
        <Typography
          variant="bodySmall"
          sx={styles.source}
        >
          {source}
        </Typography>
      </Box>
      <Text.EllipsisTypography sx={styles.detail}>{detail}</Text.EllipsisTypography>
      {action && (
        <BaseBtn
          variant={BUTTON_VARIANTS.secondary}
          color="secondary"
          onClick={() => onAction(need)}
          disabled={busy}
          startIcon={actionIcons[action.type]}
          sx={styles.action}
          data-testid={`quality-overview-action-${action.type}`}
        >
          {action.label}
        </BaseBtn>
      )}
    </Box>
  );
});

QualityNeedRow.displayName = 'QualityNeedRow';

/** @type {MuiSx} */
const qualityNeedRowStyles = () => ({
  root: ({ palette }) => ({
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    gap: '0.125rem 1rem',
    padding: '0.75rem 1rem',
    // the row itself does nothing, so it is not lit on hover; only its button is
    '& + &': { borderTop: `0.0625rem solid ${palette.border.default}` },
  }),
  title: { display: 'flex', alignItems: 'center', gap: '0.625rem', minWidth: 0 },
  // the trouble in semibold, its tab small and grey next to it, so the two read apart
  text: ({ palette }) => ({ color: palette.text.secondary, fontWeight: 600, fontSize: '0.8125rem' }),
  source: ({ palette }) => ({ fontSize: '0.6875rem', color: palette.text.metrics || palette.text.disabled }),
  detail: ({ palette }) => ({
    gridColumn: 1,
    paddingLeft: '1.125rem',
    marginRight: 0,
    color: palette.text.metrics || palette.text.disabled,
  }),
  icon: { fontSize: '1rem' },
  // the button stands in the middle of the row, both lines high
  action: { gridColumn: 2, gridRow: '1 / span 2', alignSelf: 'center', minWidth: '6.75rem' },
});

export default QualityNeedRow;
