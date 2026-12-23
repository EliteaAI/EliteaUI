import { memo, useCallback, useEffect, useMemo } from 'react';

import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';

import { Alert, Box, TablePagination, Typography } from '@mui/material';

import { useAnalyticsComplexityQuery } from '@/[fsd]/features/settings/api/analyticsApi';
import { ComplexityConstants } from '@/[fsd]/features/settings/lib/constants';
import { ComplexityHelpers } from '@/[fsd]/features/settings/lib/helpers';
import AnalyticsBreakdownTable from '@/[fsd]/features/settings/ui/analytics/components/AnalyticsBreakdownTable';
import { useComplexityListState } from '@/[fsd]/features/settings/ui/complexity/hooks/useComplexityListState.hooks';
import { NavigationHelpers } from '@/[fsd]/shared/lib/helpers';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import RouteDefinitions from '@/routes';

import QualitySearch from '../QualitySearch';
import { TABLE_BAR_SPACE, qualityPaginationSx, qualityTabRootSx } from '../qualityTable.styles';
import ComplexityControls from './ComplexityControls';
import ComplexityLegend from './ComplexityLegend';
import { buildComplexityColumns } from './complexityColumns';

const {
  DEFAULT_THRESHOLDS_NOTE,
  DETAIL_SEARCH_PARAMS,
  LIST_SEARCH_PARAMS,
  ROWS_PER_PAGE_OPTIONS,
  SEARCH_TRUNCATED_NOTE,
  STALE_NOTE,
} = ComplexityConstants;

// The Complexity tab: the team's Complexity list (period, refresh, search, server sort and pages, the detail behind a
// name) in the page's frame. While another period loads the old rows are not shown.
const QualityComplexity = memo(props => {
  // slot: the page header's place for this tab's period and refresh
  const { slot } = props;
  const projectId = useSelectedProjectId();
  const navigate = useNavigate();
  const { periodDays, search, sortBy, sortOrder, page, rowsPerPage, searchParams, update } =
    useComplexityListState();
  const styles = qualityComplexityStyles();

  const range = useMemo(() => ComplexityHelpers.periodRange(periodDays), [periodDays]);
  // currentData: empty while another period, sort or page loads, so the old rows never show under the new period
  const {
    currentData: data,
    isFetching,
    isError,
    refetch,
  } = useAnalyticsComplexityQuery(
    { projectId, ...range, sortBy, sortOrder, search, limit: rowsPerPage, offset: page * rowsPerPage },
    { skip: !projectId },
  );
  const meta = data?.meta;
  const total = data?.total ?? 0;

  // A bookmarked page past the end returns nothing; go back to page one
  useEffect(() => {
    if (!isFetching && !isError && data && page > 0 && !data.rows?.length)
      update({ [LIST_SEARCH_PARAMS.page]: 0 }, { resetPage: false });
  }, [data, isFetching, isError, page, update]);

  const handleSearch = useCallback(text => update({ [LIST_SEARCH_PARAMS.search]: text }), [update]);
  const handlePeriod = useCallback(value => update({ [LIST_SEARCH_PARAMS.period]: value }), [update]);
  const handleSort = useCallback(
    key =>
      update({
        [LIST_SEARCH_PARAMS.sortBy]: key,
        [LIST_SEARCH_PARAMS.sortOrder]: sortBy === key && sortOrder === 'desc' ? 'asc' : 'desc',
      }),
    [sortBy, sortOrder, update],
  );
  // The list's own query string rides along so Back restores search, sort and page; the tab is put back by Back
  const openEntity = useCallback(
    row => {
      const path = NavigationHelpers.buildRoute(RouteDefinitions.SettingsComplexityDetail, {
        entityProjectId: row.entity_project_id,
        entityId: row.entity_id,
      });
      const params = new URLSearchParams(searchParams);
      params.delete('tab');
      params.set(DETAIL_SEARCH_PARAMS.entityType, row.entity_type);
      params.set(DETAIL_SEARCH_PARAMS.kind, row.entity_kind);
      navigate(`${path}?${params.toString()}`);
    },
    [navigate, searchParams],
  );

  const columns = useMemo(() => buildComplexityColumns({ onOpen: openEntity }), [openEntity]);
  const rows = useMemo(
    () =>
      (data?.rows ?? []).map(row => ({
        ...row,
        key: `${row.entity_project_id}:${row.entity_type}:${row.entity_id}`,
      })),
    [data?.rows],
  );

  return (
    <Box sx={styles.root}>
      {/* a portal inside a fragment: MUI's Box checks its children with prop-types, which does not know a portal */}
      {slot && (
        <>
          {createPortal(
            <ComplexityControls
              periodDays={periodDays}
              onPeriodChange={handlePeriod}
              refetch={refetch}
              disabled={!projectId}
            />,
            slot,
          )}
        </>
      )}
      {meta?.thresholds_source === 'default' && (
        <Typography
          variant="bodySmall"
          sx={styles.note}
          data-testid="quality-complexity-default-thresholds"
        >
          {DEFAULT_THRESHOLDS_NOTE}
        </Typography>
      )}
      {meta?.stale && <Alert severity="warning">{STALE_NOTE}</Alert>}
      {isError && <Alert severity="error">Failed to load complexity scores.</Alert>}
      {data?.search_truncated && <Alert severity="warning">{SEARCH_TRUNCATED_NOTE}</Alert>}
      <AnalyticsBreakdownTable
        title={
          <Box
            component="span"
            sx={styles.title}
          >
            {data ? `${total} agents & pipelines` : 'Agents & pipelines'}
          </Box>
        }
        tooltip={`${ComplexityConstants.TABLE_MEDIAN_INFO} ${ComplexityHelpers.dataFreshnessNote(meta)}`}
        titleAction={
          <Box sx={styles.titleAction}>
            <QualitySearch
              value={search}
              onCommit={handleSearch}
              placeholder="Search by agent or pipeline"
              testId="quality-complexity-search"
              width="15rem"
            />
            <ComplexityLegend />
          </Box>
        }
        columns={columns}
        rows={rows}
        loading={isFetching && !data}
        emptyText={search ? 'No agents or pipelines match the search.' : 'No scored runs in this period.'}
        testId="quality-complexity-table"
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
            data-testid="quality-complexity-pagination"
          />
        }
      />
    </Box>
  );
});

QualityComplexity.displayName = 'QualityComplexity';

/** @type {MuiSx} */
const qualityComplexityStyles = () => ({
  root: qualityTabRootSx,
  note: ({ palette }) => ({ color: palette.text.metrics || palette.text.secondary }),
  // one line: the search, then the legend of the Breakdown bars at the right end; on a narrow screen the legend
  // goes under the search and the title keeps its line
  titleAction: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: '0.5rem 1.5rem',
    marginBottom: TABLE_BAR_SPACE,
  },
  title: { whiteSpace: 'nowrap' },
});

export default QualityComplexity;
