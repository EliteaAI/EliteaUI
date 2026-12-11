import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Box, debounce } from '@mui/material';

import { BUTTON_VARIANTS, BaseBtn } from '@/[fsd]/shared/ui/button';
import { SimpleSearchBar } from '@/[fsd]/shared/ui/input';
import { SingleSelect } from '@/[fsd]/shared/ui/select';

import {
  MONITORING_MODE_LABELS,
  MONITORING_REASON_LABELS,
  MONITORING_STATUS_LABELS,
} from '../lib/constants/agentMonitoring.constants';

const SEARCH_DELAY_MS = 300;
const ALL = { label: 'All', value: '' };
const toOptions = labels => [ALL, ...Object.entries(labels).map(([value, label]) => ({ value, label }))];
const STATUS_OPTIONS = toOptions(MONITORING_STATUS_LABELS);
const REASON_OPTIONS = toOptions(MONITORING_REASON_LABELS);
const MODE_OPTIONS = toOptions(MONITORING_MODE_LABELS);
const SELECTS = [
  { key: 'status', label: 'Status', options: STATUS_OPTIONS, testId: 'monitoring-status-filter' },
  { key: 'reason', label: 'Reason', options: REASON_OPTIONS, testId: 'monitoring-reason-filter' },
  { key: 'mode', label: 'Mode', options: MODE_OPTIONS, testId: 'monitoring-mode-filter' },
];

// Search, status, reason and mode; the project is the page's own, so there is no project filter
const MonitoringFilters = memo(props => {
  const { value, onChange, onClear, hasFilters } = props;
  const styles = monitoringFiltersStyles();
  const [searchText, setSearchText] = useState(value.search);

  // The debounced call reads the latest props, so a filter picked while typing is not lost
  const latest = useRef({ value, onChange });
  useEffect(() => {
    latest.current = { value, onChange };
  });
  const emitSearch = useMemo(
    () => debounce(search => latest.current.onChange({ ...latest.current.value, search }), SEARCH_DELAY_MS),
    [],
  );
  useEffect(() => () => emitSearch.clear(), [emitSearch]);
  // Clear (and a project switch) empty the search from outside
  useEffect(() => {
    if (!value.search) setSearchText('');
  }, [value.search]);

  const handleSearchChange = useCallback(
    text => {
      setSearchText(text);
      emitSearch(text);
    },
    [emitSearch],
  );
  const handleSearchClear = useCallback(() => handleSearchChange(''), [handleSearchChange]);
  const handlers = useMemo(
    () =>
      Object.fromEntries(SELECTS.map(({ key }) => [key, picked => onChange({ ...value, [key]: picked })])),
    [onChange, value],
  );
  const handleClear = useCallback(() => {
    emitSearch.clear();
    setSearchText('');
    onClear();
  }, [emitSearch, onClear]);

  return (
    <Box
      sx={styles.bar}
      role="group"
      aria-label="Monitoring filters"
    >
      <Box
        sx={styles.search}
        data-testid="monitoring-search"
      >
        <SimpleSearchBar
          searchQuery={searchText}
          onSearchChange={handleSearchChange}
          onSearchClear={handleSearchClear}
          placeholder="Search agents"
          autoFocus={false}
          inputProps={{ 'aria-label': 'Search monitored agents' }}
        />
      </Box>
      {SELECTS.map(select => (
        <Box
          key={select.key}
          sx={styles.select}
          data-testid={select.testId}
        >
          <SingleSelect
            showBorder
            label={select.label}
            options={select.options}
            value={value[select.key]}
            onValueChange={handlers[select.key]}
            showEmptyPlaceholder={false}
            inputProps={{ 'aria-label': select.label }}
          />
        </Box>
      ))}
      {hasFilters && (
        <BaseBtn
          variant={BUTTON_VARIANTS.tertiary}
          onClick={handleClear}
          data-testid="monitoring-clear-filters"
        >
          Clear
        </BaseBtn>
      )}
    </Box>
  );
});

MonitoringFilters.displayName = 'MonitoringFilters';

/** @type {MuiSx} */
const monitoringFiltersStyles = () => ({
  bar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: '1rem',
    width: '100%',
  },
  search: { flex: '1 1 14rem', maxWidth: '20rem' },
  select: ({ breakpoints }) => ({
    width: '10rem',
    [breakpoints.down('sm')]: { flexBasis: '100%' },
  }),
});

export default MonitoringFilters;
