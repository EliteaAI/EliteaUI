import { Box } from '@mui/material';

import { DiscoverabilityConstants } from '@/[fsd]/features/settings/lib/constants';
import { DiscoverabilityHelpers } from '@/[fsd]/features/settings/lib/helpers';
import { DiscoveryCheckChip, DiscoverySwitch } from '@/[fsd]/features/settings/ui/discoverability';

import DiscoveryNameCell from './DiscoveryNameCell';

const { DISCOVERY_SWITCH_LABEL } = DiscoverabilityConstants;

// The team's check mark and 24 px switch centred on the row's text line, without making the row taller
const LINE_CELL_SX = { display: 'flex', alignItems: 'center', height: '1.125rem' };

// The Discoverability table's columns: name, check, last checked and the Auto-discovery switch
export const buildDiscoveryColumns = ({ projectId, checkPermission }) => [
  { key: 'name', label: 'Name', flex: 2.6, render: row => <DiscoveryNameCell row={row} /> },
  {
    key: 'check',
    label: 'Check',
    flex: 1.2,
    render: row => (
      <Box sx={LINE_CELL_SX}>
        <DiscoveryCheckChip check={row.check} />
      </Box>
    ),
  },
  {
    key: 'checked_at',
    label: 'Last checked',
    flex: 1.2,
    render: row => DiscoverabilityHelpers.formatCheckedAt(row.checked_at),
  },
  {
    key: 'discovery_off',
    label: DISCOVERY_SWITCH_LABEL,
    flex: 1,
    sortable: false,
    render: row =>
      DiscoverabilityHelpers.hasDiscoverySwitch(row) && (
        <Box sx={LINE_CELL_SX}>
          <DiscoverySwitch
            projectId={projectId}
            toolkitId={row.entity_type === 'toolkit' ? row.entity_id : undefined}
            applicationId={row.entity_id}
            versionId={row.version_id}
            listedState={{ discovery_off: row.discovery_off, frozen: row.frozen }}
            disabled={!checkPermission(DiscoverabilityHelpers.getDiscoverySwitchPermission(row))}
          />
        </Box>
      ),
  },
];
