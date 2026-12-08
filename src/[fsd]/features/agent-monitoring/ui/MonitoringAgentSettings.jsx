import { memo, useCallback, useMemo } from 'react';

import { Box, Typography } from '@mui/material';

import { Input } from '@/[fsd]/shared/ui';
import { SingleSelect } from '@/[fsd]/shared/ui/select';

import {
  HISTORY_MAX_TURNS,
  HISTORY_WINDOW_DAYS,
  MONITORING_MODE_HINTS,
  MONITORING_MODE_LABELS,
  VERSION_POLICIES,
} from '../lib/constants/agentMonitoring.constants';
import MonitoringTagSelect from './MonitoringTagSelect';

const MODE_OPTIONS = [
  { value: '', label: 'Environment default' },
  ...Object.entries(MONITORING_MODE_LABELS).map(([value, label]) => ({
    value,
    label,
    description: MONITORING_MODE_HINTS[value],
  })),
];
const VERSION_OPTIONS = [
  { value: VERSION_POLICIES.default, label: 'Default version' },
  { value: VERSION_POLICIES.tag, label: 'Versions with a tag' },
];

// An empty field means "the environment's value": it is sent as unset, not as 0
const toNumberOrNull = text => {
  const number = Number.parseInt(text, 10);
  return Number.isFinite(number) ? number : null;
};

// The version choice, mode and sampling of one picked agent
const MonitoringAgentSettings = memo(props => {
  const { entry, onChange, projectId } = props;
  const isHistory = Boolean(entry.mode) && entry.mode !== 'live';
  const testIdSuffix = entry.applicationId;

  const styles = monitoringAgentSettingsStyles();

  const update = useCallback(patch => onChange({ ...entry, ...patch }), [entry, onChange]);
  const handleMode = useCallback(mode => update({ mode }), [update]);
  const handleVersionPolicy = useCallback(versionPolicy => update({ versionPolicy }), [update]);
  const handleTag = useCallback(versionTag => update({ versionTag }), [update]);
  const handleWindow = useCallback(
    event => update({ historyWindowDays: toNumberOrNull(event.target.value) }),
    [update],
  );
  const handleTurns = useCallback(
    event => update({ historyMaxTurns: toNumberOrNull(event.target.value) }),
    [update],
  );
  const windowInputProps = useMemo(
    () => ({
      min: HISTORY_WINDOW_DAYS.min,
      max: HISTORY_WINDOW_DAYS.max,
      'aria-label': 'Window in days',
      'data-testid': `monitoring-picker-window-${testIdSuffix}`,
    }),
    [testIdSuffix],
  );
  const turnsInputProps = useMemo(
    () => ({
      min: HISTORY_MAX_TURNS.min,
      max: HISTORY_MAX_TURNS.max,
      'aria-label': 'Maximum turns',
      'data-testid': `monitoring-picker-turns-${testIdSuffix}`,
    }),
    [testIdSuffix],
  );

  return (
    <Box sx={styles.root}>
      <Box
        sx={styles.field}
        data-testid={`monitoring-picker-version-${testIdSuffix}`}
      >
        <SingleSelect
          showBorder
          label="Version"
          options={VERSION_OPTIONS}
          value={entry.versionPolicy}
          onValueChange={handleVersionPolicy}
          showEmptyPlaceholder={false}
        />
      </Box>
      {entry.versionPolicy === VERSION_POLICIES.tag && (
        <MonitoringTagSelect
          projectId={projectId}
          applicationId={entry.applicationId}
          value={entry.versionTag}
          onChange={handleTag}
          testId={`monitoring-picker-tag-${testIdSuffix}`}
        />
      )}
      <Box
        sx={styles.field}
        data-testid={`monitoring-picker-mode-${testIdSuffix}`}
      >
        <SingleSelect
          showBorder
          label="Mode"
          options={MODE_OPTIONS}
          value={entry.mode}
          onValueChange={handleMode}
          showOptionDescription
          showEmptyPlaceholder={false}
        />
      </Box>
      {isHistory && (
        <>
          <Box sx={styles.number}>
            <Input.InputBase
              label="Window (days)"
              type="number"
              value={entry.historyWindowDays ?? ''}
              onChange={handleWindow}
              placeholder="Default"
              inputProps={windowInputProps}
            />
          </Box>
          <Box sx={styles.number}>
            <Input.InputBase
              label="Max turns"
              type="number"
              value={entry.historyMaxTurns ?? ''}
              onChange={handleTurns}
              placeholder="Default"
              inputProps={turnsInputProps}
            />
          </Box>
          <Typography
            variant="bodySmall"
            color="text.secondary"
            sx={styles.hint}
          >
            {`${HISTORY_WINDOW_DAYS.min}–${HISTORY_WINDOW_DAYS.max} days, ${HISTORY_MAX_TURNS.min}–${HISTORY_MAX_TURNS.max} turns; empty uses the environment's value.`}
          </Typography>
        </>
      )}
    </Box>
  );
});

MonitoringAgentSettings.displayName = 'MonitoringAgentSettings';

/** @type {MuiSx} */
const monitoringAgentSettingsStyles = () => ({
  root: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: '0.75rem',
  },
  field: { width: '11rem' },
  number: { width: '7rem' },
  hint: { flexBasis: '100%' },
});

export default MonitoringAgentSettings;
