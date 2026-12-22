import { memo } from 'react';

import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight';
import { Box } from '@mui/material';

import { toVersionLabel, versionChangedHint } from '@/[fsd]/features/agent-monitoring/lib';
import { Text } from '@/[fsd]/shared/ui';
import BaseBtn, { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';

import { monitoringCellsStyles } from './monitoringCells.styles';

// The agent's name and who owns it, with the chevron that opens «What happened» when the row has it
const MonitoringAgentCell = memo(props => {
  const { row, canOpen, isOpen, onToggle } = props;
  const styles = monitoringAgentCellStyles();

  return (
    <Box sx={styles.root}>
      {canOpen ? (
        <BaseBtn
          variant={BUTTON_VARIANTS.tertiary}
          onClick={() => onToggle(row.application_id)}
          aria-label={isOpen ? 'Close what happened' : 'Open what happened'}
          aria-expanded={isOpen}
          sx={styles.toggle}
          data-testid="quality-monitoring-row-toggle"
          startIcon={isOpen ? <KeyboardArrowDownIcon /> : <KeyboardArrowRightIcon />}
        />
      ) : (
        <Box sx={styles.place} />
      )}
      <Box sx={monitoringCellsStyles.twoLines}>
        <Text.EllipsisTypography
          variant="inherit"
          sx={styles.name}
        >
          {row.agent_name}
        </Text.EllipsisTypography>
        <Text.EllipsisTypography sx={monitoringCellsStyles.onHover}>
          {[
            row.owner_name ?? `User ${row.owner_id}`,
            `version ${toVersionLabel(row)}`,
            versionChangedHint(row),
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text.EllipsisTypography>
      </Box>
    </Box>
  );
});

MonitoringAgentCell.displayName = 'MonitoringAgentCell';

/** @type {MuiSx} */
const monitoringAgentCellStyles = () => ({
  root: { display: 'flex', alignItems: 'flex-start', gap: '0.25rem', minWidth: 0 },
  // a 28 px button centred on the row's first 16 px line, without making the row taller
  toggle: { flexShrink: 0, marginBlock: '-0.375rem' },
  place: { width: '1.75rem', flexShrink: 0 },
  name: ({ palette }) => ({ marginRight: 0, color: palette.text.secondary, lineHeight: '1rem' }),
});

export default MonitoringAgentCell;
