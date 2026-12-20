// The Discoverability tab: the statistics card (passed of all, the checks as a bar that filters), the «What needs you»
// chips (descriptions to rework, by kind) and the team's list of every entity in pages — kind and check filters,
// search, sort, the check chip and the Auto-discovery switch as dev. No Kind column: the kind is the type icon.
import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { Alert, Box, TablePagination, Typography } from '@mui/material';

import { useDiscoveryChecksQuery } from '@/[fsd]/features/settings/api/discoveryCheckApi';
import { DiscoverabilityConstants } from '@/[fsd]/features/settings/lib/constants';
import { DiscoverabilityHelpers } from '@/[fsd]/features/settings/lib/helpers';
import AnalyticsBreakdownTable from '@/[fsd]/features/settings/ui/analytics/components/AnalyticsBreakdownTable';
import AnalyticsKindIcon from '@/[fsd]/features/settings/ui/analytics/components/AnalyticsKindIcon';
import { DiscoveryCheckChip, DiscoverySwitch } from '@/[fsd]/features/settings/ui/discoverability';
import { useDiscoverabilityListState } from '@/[fsd]/features/settings/ui/discoverability/hooks/useDiscoverabilityListState.hooks';
import { useDebounceValue, useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { AppLink } from '@/[fsd]/shared/ui';
import StyledSearchInput from '@/components/SearchInput';
import useCheckPermission from '@/hooks/useCheckPermission';

import { tileLabelSx } from '../analytics/ConceptTile';
import QualityFilterSelect from './QualityFilterSelect';
import QualityNeedsChips from './QualityNeedsChips';
import QualityPartsBar from './QualityPartsBar';
import {
  DISCOVERY_NEEDS,
  DISCOVERY_PARTS,
  PAGE_PARAMS,
  SEARCH_SX,
  TABLE_BAR_SPACE,
} from './projectQuality.constants';

const {
  ALL_FILTER_VALUE,
  CHECK_OPTIONS,
  CHECK_STATES,
  DISCOVERY_OFF_NOTE,
  DISCOVERY_SWITCH_LABEL,
  KIND_LABELS,
  KIND_OPTIONS,
  LIST_SEARCH_PARAMS,
  NOT_FILLED_NOTE,
  ROWS_PER_PAGE_OPTIONS,
  RULES_ONLY_NOTE,
  STALLED_NOTE,
} = DiscoverabilityConstants;

const SEARCH_DEBOUNCE_MS = 300;
const filterParam = value => (value === ALL_FILTER_VALUE ? undefined : value);
// The API's own kind word for a toolkit row is «toolkit»; the Analytics icon set calls it «tool»
const ICON_KIND = { toolkit: 'tool' };

const QualityDiscoverability = memo(props => {
  // need: a «What needs you» chip to start with (?need= in the address)
  const { need: startNeed } = props;
  const projectId = useSelectedProjectId();
  const { checkPermission } = useCheckPermission();
  const { kind, check, search, sortBy, sortOrder, page, rowsPerPage, update } = useDiscoverabilityListState();
  const [searchText, setSearchText] = useState(search);
  const debouncedSearch = useDebounceValue(searchText.trim(), SEARCH_DEBOUNCE_MS);
  const styles = qualityDiscoverabilityStyles();

  useEffect(() => {
    setSearchText(previous => (previous.trim() === search ? previous : search));
  }, [search]);
  useEffect(() => {
    if (debouncedSearch !== search && debouncedSearch === searchText.trim())
      update({ [LIST_SEARCH_PARAMS.search]: debouncedSearch });
  }, [debouncedSearch, search, searchText, update]);

  // A chip of «What needs you» is a kind list with Needs rework; the list's own kind filter takes one kind
  const [need, setNeed] = useState(DISCOVERY_NEEDS.some(item => item.id === startNeed) ? startNeed : null);
  const picked = DISCOVERY_NEEDS.find(item => item.id === need);
  const kindArg = picked ? picked.kinds.join(',') : filterParam(kind);
  const checkArg = picked ? CHECK_STATES.needsRework : filterParam(check);

  const {
    currentData: data,
    isFetching,
    isError,
  } = useDiscoveryChecksQuery(
    {
      projectId,
      kind: kindArg,
      check: checkArg,
      search,
      sortBy,
      sortOrder,
      limit: rowsPerPage,
      offset: page * rowsPerPage,
    },
    { skip: !projectId, refetchOnMountOrArgChange: true },
  );
  const meta = data?.meta;
  const counts = data?.counts;
  const total = data?.total ?? 0;
  const all = counts ? Object.values(counts).reduce((sum, value) => sum + value, 0) : 0;
  const isDiscoveryOff = meta?.discovery_enabled === false;

  useEffect(() => {
    if (!isFetching && !isError && data && page > 0 && !data.rows?.length)
      update({ [LIST_SEARCH_PARAMS.page]: 0 }, { resetPage: false });
  }, [data, isFetching, isError, page, update]);

  const handleNeed = useCallback(
    id => {
      setNeed(id);
      update({ [LIST_SEARCH_PARAMS.kind]: null, [LIST_SEARCH_PARAMS.check]: null, [PAGE_PARAMS.need]: id });
    },
    [update],
  );
  const handlePart = useCallback(
    value => {
      setNeed(null);
      update({
        [LIST_SEARCH_PARAMS.check]: value,
        [LIST_SEARCH_PARAMS.kind]: null,
        [PAGE_PARAMS.need]: null,
      });
    },
    [update],
  );
  const handleSort = useCallback(
    key =>
      update({
        [LIST_SEARCH_PARAMS.sortBy]: key,
        [LIST_SEARCH_PARAMS.sortOrder]: sortBy === key && sortOrder === 'asc' ? 'desc' : 'asc',
      }),
    [sortBy, sortOrder, update],
  );

  const columns = useMemo(
    () => [
      {
        key: 'name',
        label: 'Name',
        flex: 2.6,
        render: row => (
          <Box sx={styles.nameCell}>
            <AnalyticsKindIcon
              kind={ICON_KIND[row.kind] ?? row.kind}
              label={KIND_LABELS[row.kind] ?? row.kind}
            />
            <AppLink
              to={DiscoverabilityHelpers.buildEntityEditorPath(row.kind, row.entity_id, row.name)}
              sx={styles.nameLink}
              data-testid="quality-discoverability-entity-link"
            >
              {row.name}
            </AppLink>
          </Box>
        ),
      },
      {
        key: 'check',
        label: 'Check',
        flex: 1.2,
        render: row => (
          <Box sx={styles.lineCell}>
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
            <Box sx={styles.lineCell}>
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
    ],
    [checkPermission, projectId, styles],
  );
  const rows = useMemo(
    () => (data?.rows ?? []).map(row => ({ ...row, key: `${row.entity_type}:${row.entity_id}` })),
    [data?.rows],
  );
  const parts = DISCOVERY_PARTS.map(part => ({ ...part, value: counts?.[part.id] ?? 0 }));
  const filtered = Boolean(picked || filterParam(kind) || filterParam(check) || search);
  const lastCheck = meta?.last_checked
    ? DiscoverabilityHelpers.formatCheckedAt(meta.last_checked).replace(/, \d{4}.*/, '')
    : '';

  if (isDiscoveryOff)
    return (
      <Alert
        severity="info"
        data-testid="quality-discoverability-off"
      >
        {DISCOVERY_OFF_NOTE}
      </Alert>
    );

  return (
    <Box sx={styles.root}>
      {isError && <Alert severity="error">Failed to load discoverability checks.</Alert>}
      {meta && !meta.filled && <Alert severity="info">{NOT_FILLED_NOTE}</Alert>}
      {meta && !meta.model_stage && <Alert severity="info">{RULES_ONLY_NOTE}</Alert>}
      {meta?.stalled && <Alert severity="warning">{STALLED_NOTE}</Alert>}
      <Box
        sx={styles.card}
        data-testid="quality-discoverability-summary"
      >
        <Box sx={styles.summary}>
          <Box>
            <Typography
              variant="labelSmall"
              sx={tileLabelSx}
              data-role="tile-label"
            >
              Passed
            </Typography>
            <Typography sx={styles.value}>
              {counts ? (counts.ok ?? 0).toLocaleString('en-US') : '—'}
              <Box
                component="span"
                sx={styles.suffix}
              >
                {counts
                  ? `of ${all.toLocaleString('en-US')} · ${all ? Math.round((100 * (counts.ok ?? 0)) / all) : 0}%`
                  : ''}
              </Box>
            </Typography>
          </Box>
          <Box sx={styles.barColumn}>
            <Typography
              variant="bodySmall"
              sx={styles.asOf}
            >
              {lastCheck ? `Last check ${lastCheck}` : ''}
            </Typography>
            <QualityPartsBar
              parts={parts}
              selected={!picked && filterParam(check) ? check : null}
              onSelect={handlePart}
              testId="quality-discoverability-parts"
            />
          </Box>
        </Box>
      </Box>
      <QualityNeedsChips
        items={DISCOVERY_NEEDS}
        selected={need}
        onToggle={handleNeed}
        testId="quality-discoverability-needs"
      />
      <AnalyticsBreakdownTable
        title={`${filtered ? `${total.toLocaleString('en-US')} of ${all.toLocaleString('en-US')}` : all.toLocaleString('en-US')} entities`}
        titleAction={
          <Box sx={styles.filters}>
            <QualityFilterSelect
              value={picked ? ALL_FILTER_VALUE : kind}
              options={KIND_OPTIONS}
              onChange={value => {
                setNeed(null);
                update({ [LIST_SEARCH_PARAMS.kind]: value, [PAGE_PARAMS.need]: null });
              }}
              testId="quality-discoverability-kind"
            />
            <QualityFilterSelect
              value={picked ? CHECK_STATES.needsRework : check}
              options={CHECK_OPTIONS}
              onChange={value => {
                setNeed(null);
                update({ [LIST_SEARCH_PARAMS.check]: value, [PAGE_PARAMS.need]: null });
              }}
              testId="quality-discoverability-check"
            />
            <StyledSearchInput
              search={searchText}
              onChangeSearch={event => setSearchText(event.target.value)}
              placeholder="Search by name"
              sx={SEARCH_SX}
              testId="quality-discoverability-search"
            />
          </Box>
        }
        columns={columns}
        rows={rows}
        loading={isFetching && !data}
        emptyText="No entities match the filters."
        testId="quality-discoverability-table"
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSort={handleSort}
        fullHeight
        footer={
          <TablePagination
            component="div"
            count={total}
            page={total ? page : 0}
            rowsPerPage={rowsPerPage}
            rowsPerPageOptions={ROWS_PER_PAGE_OPTIONS}
            onPageChange={(_, next) => update({ [LIST_SEARCH_PARAMS.page]: next }, { resetPage: false })}
            onRowsPerPageChange={event =>
              update({ [LIST_SEARCH_PARAMS.rowsPerPage]: parseInt(event.target.value, 10) })
            }
            sx={styles.pagination}
          />
        }
      />
    </Box>
  );
});

QualityDiscoverability.displayName = 'QualityDiscoverability';

// The team's Discoverability styles (discoverabilityContainerStyles) and the statistics card of the Monitoring tab
/** @type {MuiSx} */
const qualityDiscoverabilityStyles = () => ({
  root: { display: 'flex', flexDirection: 'column', gap: '1rem' },
  // ConceptCard's ground, without its title row
  card: ({ palette }) => ({
    padding: '1rem',
    borderRadius: '0.5rem',
    backgroundColor: palette.background.surface.interactive.default,
  }),
  summary: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    alignItems: 'end',
    // 16 px between the parts, as prototype A's kpis and Analytics' tiles
    gap: '0.5rem 1rem',
  },
  value: ({ palette }) => ({
    marginTop: '0.375rem',
    fontSize: '1.5rem',
    fontWeight: 600,
    lineHeight: 1.2,
    color: palette.text.secondary,
    fontVariantNumeric: 'tabular-nums',
  }),
  suffix: ({ palette }) => ({
    marginLeft: '0.375rem',
    fontSize: '0.875rem',
    fontWeight: 500,
    color: palette.text.metrics || palette.text.disabled,
  }),
  barColumn: { display: 'flex', flexDirection: 'column', gap: '0.5rem', minWidth: 0 },
  asOf: ({ palette }) => ({
    alignSelf: 'flex-end',
    minHeight: '1rem',
    color: palette.text.metrics || palette.text.disabled,
    visibility: 'hidden',
    '[data-testid="quality-discoverability-summary"]:hover &, [data-testid="quality-discoverability-summary"]:focus-within &':
      { visibility: 'visible' },
  }),
  filters: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    flexWrap: 'wrap',
    marginBottom: TABLE_BAR_SPACE,
  },
  pagination: ({ palette }) => ({
    color: palette.text.secondary,
    '& .MuiTablePagination-selectIcon': { color: palette.text.secondary },
  }),
  nameCell: { display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 },
  // the team's check mark and 24 px switch centred on the row's text line, without making the row taller
  lineCell: { display: 'flex', alignItems: 'center', height: '1.125rem' },
  nameLink: ({ palette }) => ({
    color: palette.text.secondary,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }),
});

export default QualityDiscoverability;
