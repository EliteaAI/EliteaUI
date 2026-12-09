import { memo, useMemo } from 'react';

import { Chip, Tooltip } from '@mui/material';

import { AnalyticsCommonConstants } from '@/[fsd]/features/settings/lib/constants';
import BriefcaseIcon from '@/assets/briefcase-icon.svg?react';
import ShareIcon from '@/assets/share-icon.svg?react';

const ModelScopeChip = memo(props => {
  const { scope } = props;

  const label = AnalyticsCommonConstants.MODEL_SCOPE_LABELS[scope];

  const styles = useMemo(() => modelScopeChipStyles(), []);

  if (!label) return null;

  return (
    <Tooltip
      title={AnalyticsCommonConstants.MODEL_SCOPE_DESCRIPTIONS[scope]}
      placement="top"
    >
      <Chip
        size="small"
        variant="outlined"
        label={label}
        icon={scope === 'shared' ? <ShareIcon /> : <BriefcaseIcon />}
        sx={styles.chip}
        data-testid={`model-scope-chip-${scope}`}
      />
    </Tooltip>
  );
});

ModelScopeChip.displayName = 'ModelScopeChip';

/** @type {MuiSx} */
const modelScopeChipStyles = () => ({
  chip: ({ palette }) => ({
    fontSize: '0.6875rem',
    padding: '0.25rem',
    flexShrink: 0,
    color: palette.text.secondary,
    // The text label carries the meaning; the border only reinforces it
    borderColor: palette.border.lines,
    '& .MuiChip-icon': {
      width: '.75rem',
      height: '.75rem',
    },
  }),
});

export default ModelScopeChip;
