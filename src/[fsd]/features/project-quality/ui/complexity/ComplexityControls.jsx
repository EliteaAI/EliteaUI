import { memo } from 'react';

import { Box } from '@mui/material';

import { ComplexityConstants } from '@/[fsd]/features/settings/lib/constants';
import ComplexityRefreshButton from '@/[fsd]/features/settings/ui/complexity/components/ComplexityRefreshButton';

import QualityFilterSelect from '../QualityFilterSelect';

// The Complexity tab's controls in the page header: the period and Refresh
const ComplexityControls = memo(props => {
  const { periodDays, onPeriodChange, refetch, disabled } = props;

  return (
    <Box sx={complexityControlsStyles.root}>
      <QualityFilterSelect
        value={periodDays}
        options={ComplexityConstants.PERIOD_OPTIONS}
        onChange={onPeriodChange}
        testId="quality-complexity-period"
      />
      <ComplexityRefreshButton
        refetch={refetch}
        disabled={disabled}
      />
    </Box>
  );
});

ComplexityControls.displayName = 'ComplexityControls';

/** @type {MuiSx} */
const complexityControlsStyles = { root: { display: 'flex', alignItems: 'center', gap: '0.5rem' } };

export default ComplexityControls;
