import { memo } from 'react';

import { Box } from '@mui/material';

import { DiscoverabilityConstants } from '@/[fsd]/features/settings/lib/constants';
import { DiscoverabilityHelpers } from '@/[fsd]/features/settings/lib/helpers';
import AnalyticsKindIcon from '@/[fsd]/features/settings/ui/analytics/components/AnalyticsKindIcon';
import { AppLink } from '@/[fsd]/shared/ui';

import { DISCOVERY_ICON_KINDS } from '../../lib/constants/projectQuality.constants';

const { KIND_LABELS } = DiscoverabilityConstants;

// The name with the kind's icon (there is no Kind column); the name opens the entity's editor
const DiscoveryNameCell = memo(props => {
  const { row } = props;
  const styles = discoveryNameCellStyles();

  return (
    <Box sx={styles.root}>
      <AnalyticsKindIcon
        kind={DISCOVERY_ICON_KINDS[row.kind] ?? row.kind}
        label={KIND_LABELS[row.kind] ?? row.kind}
      />
      <AppLink
        to={DiscoverabilityHelpers.buildEntityEditorPath(row.kind, row.entity_id, row.name)}
        sx={styles.link}
        data-testid="quality-discoverability-entity-link"
      >
        {row.name}
      </AppLink>
    </Box>
  );
});

DiscoveryNameCell.displayName = 'DiscoveryNameCell';

/** @type {MuiSx} */
const discoveryNameCellStyles = () => ({
  root: { display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 },
  link: ({ palette }) => ({
    color: palette.text.secondary,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }),
});

export default DiscoveryNameCell;
