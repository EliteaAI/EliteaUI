import { memo, useCallback, useEffect, useMemo } from 'react';

import { useSearchParams } from 'react-router-dom';

import { Alert, Box, TablePagination } from '@mui/material';

import { useDiscoveryChecksQuery } from '@/[fsd]/features/settings/api/discoveryCheckApi';
import { DiscoverabilityConstants } from '@/[fsd]/features/settings/lib/constants';
import { DiscoverabilityHelpers } from '@/[fsd]/features/settings/lib/helpers';
import AnalyticsBreakdownTable from '@/[fsd]/features/settings/ui/analytics/components/AnalyticsBreakdownTable';
import { useDiscoverabilityListState } from '@/[fsd]/features/settings/ui/discoverability/hooks/useDiscoverabilityListState.hooks';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import useCheckPermission from '@/hooks/useCheckPermission';

import { DISCOVERY_NEEDS, DISCOVERY_NEED_PARAM } from '../../lib/constants/projectQuality.constants';
import { useDiscoveryNeeds } from '../../lib/hooks/useDiscoveryNeeds.hooks';
import QualityNeedsChips from '../QualityNeedsChips';
import { qualityPaginationSx, qualityTabRootSx } from '../qualityTable.styles';
import DiscoveryFilterBar from './DiscoveryFilterBar';
import DiscoverySummaryCard from './DiscoverySummaryCard';
import { buildDiscoveryColumns } from './discoveryColumns';

const {
  ALL_FILTER_VALUE,
  CHECK_STATES,
  DISCOVERY_OFF_NOTE,
  LIST_SEARCH_PARAMS,
  NOT_FILLED_NOTE,
  ROWS_PER_PAGE_OPTIONS,
  RULES_ONLY_NOTE,
  STALLED_NOTE,
} = DiscoverabilityConstants;

const filterParam = value => (value === ALL_FILTER_VALUE ? undefined : value);
const format = value => value.toLocaleString('en-US');

// The Discoverability tab: the statistics card (passed of all, the checks as a bar that filters), the «What needs you»
// chips (descriptions to rework, by kind) and the team's list of every entity in pages. Kind and check filters,
// search, sort, page and the chip live in the address.
const QualityDiscoverability = memo(() => {
  const projectId = useSelectedProjectId();
  const { checkPermission } = useCheckPermission();
  const [searchParams] = useSearchParams();
  const { kind, check, search, sortBy, sortOrder, page, rowsPerPage, update } = useDiscoverabilityListState();

  // A chip of «What needs you» is a list of kinds with Needs rework; the list's own kind filter takes one kind
  const asked = searchParams.get(DISCOVERY_NEED_PARAM);
  const picked = DISCOVERY_NEEDS.find(item => item.id === asked);
  const kindArg = picked ? picked.kinds.join(',') : filterParam(kind);
  const checkArg = picked ? CHECK_STATES.needsRework : filterParam(check);

  const needs = useDiscoveryNeeds({ activeId: picked?.id });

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

  // A bookmarked page past the end returns nothing; go back to page one
  useEffect(() => {
    if (!isFetching && !isError && data && page > 0 && !data.rows?.length)
      update({ [LIST_SEARCH_PARAMS.page]: 0 }, { resetPage: false });
  }, [data, isFetching, isError, page, update]);

  const handleNeed = useCallback(id => update({ [DISCOVERY_NEED_PARAM]: id }), [update]);
  const handleCheckPart = useCallback(
    value => update({ [LIST_SEARCH_PARAMS.check]: value, [DISCOVERY_NEED_PARAM]: null }),
    [update],
  );
  const handleKind = useCallback(
    value => update({ [LIST_SEARCH_PARAMS.kind]: value, [DISCOVERY_NEED_PARAM]: null }),
    [update],
  );
  const handleCheck = useCallback(
    value => update({ [LIST_SEARCH_PARAMS.check]: value, [DISCOVERY_NEED_PARAM]: null }),
    [update],
  );
  const handleSearch = useCallback(text => update({ [LIST_SEARCH_PARAMS.search]: text }), [update]);
  const handleSort = useCallback(
    key =>
      update({
        [LIST_SEARCH_PARAMS.sortBy]: key,
        [LIST_SEARCH_PARAMS.sortOrder]: sortBy === key && sortOrder === 'asc' ? 'desc' : 'asc',
      }),
    [sortBy, sortOrder, update],
  );

  const columns = useMemo(
    () => buildDiscoveryColumns({ projectId, checkPermission }),
    [checkPermission, projectId],
  );
  const rows = useMemo(
    () => (data?.rows ?? []).map(row => ({ ...row, key: `${row.entity_type}:${row.entity_id}` })),
    [data?.rows],
  );

  if (meta?.discovery_enabled === false)
    return (
      <Alert
        severity="info"
        data-testid="quality-discoverability-off"
      >
        {DISCOVERY_OFF_NOTE}
      </Alert>
    );

  const filtered = Boolean(picked || filterParam(kind) || filterParam(check) || search);
  const lastCheck = meta?.last_checked
    ? DiscoverabilityHelpers.formatCheckedAt(meta.last_checked).replace(/, \d{4}.*/, '')
    : '';

  return (
    <Box sx={qualityTabRootSx}>
      {isError && <Alert severity="error">Failed to load discoverability checks.</Alert>}
      {meta && !meta.filled && <Alert severity="info">{NOT_FILLED_NOTE}</Alert>}
      {meta && !meta.model_stage && <Alert severity="info">{RULES_ONLY_NOTE}</Alert>}
      {meta?.stalled && <Alert severity="warning">{STALLED_NOTE}</Alert>}
      <DiscoverySummaryCard
        counts={counts}
        lastCheck={lastCheck}
        selectedCheck={!picked && filterParam(check) ? check : null}
        onSelectCheck={handleCheckPart}
      />
      <QualityNeedsChips
        items={needs}
        selected={picked?.id}
        onToggle={handleNeed}
        testId="quality-discoverability-needs"
      />
      <AnalyticsBreakdownTable
        title={`${filtered ? `${format(total)} of ${format(all)}` : format(all)} entities`}
        titleAction={
          <DiscoveryFilterBar
            kind={picked ? ALL_FILTER_VALUE : kind}
            check={picked ? CHECK_STATES.needsRework : check}
            search={search}
            onKindChange={handleKind}
            onCheckChange={handleCheck}
            onSearchCommit={handleSearch}
          />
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
            sx={qualityPaginationSx}
            data-testid="quality-discoverability-pagination"
          />
        }
      />
    </Box>
  );
});

QualityDiscoverability.displayName = 'QualityDiscoverability';

export default QualityDiscoverability;
