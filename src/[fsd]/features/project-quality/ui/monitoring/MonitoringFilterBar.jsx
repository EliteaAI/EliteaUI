import { memo, useCallback, useState } from 'react';

import { Box } from '@mui/material';

import {
  MONITORING_MODE_LABELS,
  MONITORING_REASON_LABELS,
  MONITORING_STATUS_LABELS,
} from '@/[fsd]/features/agent-monitoring/lib';
import BaseBtn, { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';

import QualityFilterSelect from '../QualityFilterSelect';
import QualitySearch from '../QualitySearch';
import { TABLE_BAR_SPACE } from '../qualityTable.styles';

const toOptions = labels => [
  { value: '', label: 'All' },
  ...Object.entries(labels).map(([value, label]) => ({ value, label })),
];

const FILTER_SELECTS = [
  { key: 'status', name: 'Status', options: toOptions(MONITORING_STATUS_LABELS) },
  { key: 'reason', name: 'Reason', options: toOptions(MONITORING_REASON_LABELS) },
  { key: 'mode', name: 'Mode', options: toOptions(MONITORING_MODE_LABELS) },
];

// The search, the status, reason and mode filters and Clear on the table's title line
const MonitoringFilterBar = memo(props => {
  const { filters, hasFilters, onChange, onClear } = props;
  const styles = monitoringFilterBarStyles();
  // Clear also drops a search still being typed: the box is mounted again, so its pending text is forgotten
  const [clearCount, setClearCount] = useState(0);
  const handleClear = useCallback(() => {
    setClearCount(count => count + 1);
    onClear();
  }, [onClear]);

  return (
    <Box sx={styles.root}>
      <QualitySearch
        key={clearCount}
        value={filters.search}
        onCommit={search => onChange({ ...filters, search })}
        placeholder="Search agents"
        testId="quality-monitoring-search"
      />
      {FILTER_SELECTS.map(select => (
        <QualityFilterSelect
          key={select.key}
          name={select.name}
          value={filters[select.key]}
          options={select.options}
          onChange={value => onChange({ ...filters, [select.key]: value })}
          testId={`quality-monitoring-${select.key}-filter`}
        />
      ))}
      {hasFilters && (
        <BaseBtn
          variant={BUTTON_VARIANTS.tertiary}
          onClick={handleClear}
          data-testid="quality-monitoring-clear-filters"
        >
          Clear
        </BaseBtn>
      )}
    </Box>
  );
});

MonitoringFilterBar.displayName = 'MonitoringFilterBar';

/** @type {MuiSx} */
const monitoringFilterBarStyles = () => ({
  root: {
    flex: '1 1 auto',
    display: 'flex',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: '1rem',
    marginBottom: `calc(${TABLE_BAR_SPACE} + 0.0625rem)`,
  },
});

export default MonitoringFilterBar;
