import { memo } from 'react';

import { Box } from '@mui/material';

import { DiscoverabilityConstants } from '@/[fsd]/features/settings/lib/constants';

import QualityFilterSelect from '../QualityFilterSelect';
import QualitySearch from '../QualitySearch';
import { TABLE_BAR_SPACE } from '../qualityTable.styles';

const { CHECK_OPTIONS, KIND_OPTIONS } = DiscoverabilityConstants;

// The kind and check filters and the search on the table's title line
const DiscoveryFilterBar = memo(props => {
  const { kind, check, search, onKindChange, onCheckChange, onSearchCommit } = props;

  return (
    <Box sx={discoveryFilterBarStyles.root}>
      <QualityFilterSelect
        value={kind}
        options={KIND_OPTIONS}
        onChange={onKindChange}
        testId="quality-discoverability-kind"
      />
      <QualityFilterSelect
        value={check}
        options={CHECK_OPTIONS}
        onChange={onCheckChange}
        testId="quality-discoverability-check"
      />
      <QualitySearch
        value={search}
        onCommit={onSearchCommit}
        placeholder="Search by name"
        testId="quality-discoverability-search"
      />
    </Box>
  );
});

DiscoveryFilterBar.displayName = 'DiscoveryFilterBar';

/** @type {MuiSx} */
const discoveryFilterBarStyles = {
  root: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    flexWrap: 'wrap',
    marginBottom: TABLE_BAR_SPACE,
  },
};

export default DiscoveryFilterBar;
