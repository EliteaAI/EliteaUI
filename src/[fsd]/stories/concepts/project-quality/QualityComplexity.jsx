// The Complexity tab: the team's Complexity list (period, refresh, search, server sort and pages, the label and
// breakdown cells, the detail behind a name) in the page's frame. Two differences from dev: the type icon is the one of
// the Analytics tables, not the AG / PL letters, and while another period loads the old rows are not shown.
import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';

import { Alert, Box, Link, TablePagination, Typography } from '@mui/material';

import { useAnalyticsComplexityQuery } from '@/[fsd]/features/settings/api/analyticsApi';
import { ComplexityConstants } from '@/[fsd]/features/settings/lib/constants';
import { ComplexityHelpers } from '@/[fsd]/features/settings/lib/helpers';
import AnalyticsBreakdownTable from '@/[fsd]/features/settings/ui/analytics/components/AnalyticsBreakdownTable';
import AnalyticsKindIcon from '@/[fsd]/features/settings/ui/analytics/components/AnalyticsKindIcon';
import { ComplexityBreakdownBar, ComplexityLabelChip } from '@/[fsd]/features/settings/ui/complexity';
import ComplexityRefreshButton from '@/[fsd]/features/settings/ui/complexity/components/ComplexityRefreshButton';
import { useComplexityListState } from '@/[fsd]/features/settings/ui/complexity/hooks/useComplexityListState.hooks';
import { NavigationHelpers } from '@/[fsd]/shared/lib/helpers';
import { useDebounceValue, useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import StyledSearchInput from '@/components/SearchInput';
import RouteDefinitions from '@/routes';

import QualityFilterSelect from './QualityFilterSelect';
import { SEARCH_SX, TABLE_BAR_SPACE } from './projectQuality.constants';

const {
  DEFAULT_THRESHOLDS_NOTE,
  DETAIL_SEARCH_PARAMS,
  LIST_SEARCH_PARAMS,
  PERIOD_OPTIONS,
  ROWS_PER_PAGE_OPTIONS,
  SEARCH_TRUNCATED_NOTE,
  STALE_NOTE,
} = ComplexityConstants;

const SEARCH_DEBOUNCE_MS = 300;
const KIND_WORDS = { agent: 'Agent', pipeline: 'Pipeline' };

const QualityComplexity = memo(props => {
  // controlsSlot: the page header's place for this tab's period and refresh
  const { controlsSlot } = props;
  const projectId = useSelectedProjectId();
  const navigate = useNavigate();
  const { periodDays, search, sortBy, sortOrder, page, rowsPerPage, searchParams, update } =
    useComplexityListState();
  const [searchText, setSearchText] = useState(search);
  const debouncedSearch = useDebounceValue(searchText.trim(), SEARCH_DEBOUNCE_MS);
  const styles = qualityComplexityStyles();

  useEffect(() => {
    setSearchText(previous => (previous.trim() === search ? previous : search));
  }, [search]);
  useEffect(() => {
    if (debouncedSearch !== search && debouncedSearch === searchText.trim())
      update({ [LIST_SEARCH_PARAMS.search]: debouncedSearch });
  }, [debouncedSearch, search, searchText, update]);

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

  useEffect(() => {
    if (!isFetching && !isError && data && page > 0 && !data.rows?.length)
      update({ [LIST_SEARCH_PARAMS.page]: 0 }, { resetPage: false });
  }, [data, isFetching, isError, page, update]);

  const handleSort = useCallback(
    key =>
      update({
        [LIST_SEARCH_PARAMS.sortBy]: key,
        [LIST_SEARCH_PARAMS.sortOrder]: sortBy === key && sortOrder === 'desc' ? 'asc' : 'desc',
      }),
    [sortBy, sortOrder, update],
  );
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

  const columns = useMemo(
    () => [
      {
        key: 'entity_name',
        label: 'Name',
        sortable: false,
        flex: 2.3,
        render: row => (
          <Box sx={styles.nameCell}>
            <AnalyticsKindIcon
              kind={row.entity_kind}
              label={KIND_WORDS[row.entity_kind] ?? row.entity_kind}
            />
            <Link
              component="button"
              variant="bodyMedium"
              underline="hover"
              onClick={() => openEntity(row)}
              sx={styles.nameLink}
              data-testid="quality-complexity-entity-link"
            >
              {row.entity_name}
            </Link>
          </Box>
        ),
      },
      { key: 'runs', label: 'Runs', flex: 0.75 },
      {
        key: 'cu_median',
        label: 'Median CU',
        flex: 1.1,
        render: row => ComplexityHelpers.formatCu(row.cu_median),
      },
      { key: 'cu_max', label: 'Max CU', flex: 0.8, render: row => ComplexityHelpers.formatCu(row.cu_max) },
      {
        key: 'label',
        label: 'Complexity',
        sortable: false,
        flex: 1.5,
        render: row => (
          <ComplexityLabelChip
            label={row.label}
            pending={row.label_pending}
          />
        ),
      },
      {
        key: 'percentile',
        label: 'Percentile',
        flex: 1.15,
        render: row => ComplexityHelpers.formatPercentile(row.percentile),
      },
      {
        key: 'breakdown',
        label: 'Breakdown',
        sortable: false,
        flex: 1.4,
        render: row => (
          <Box sx={styles.lineCell}>
            <ComplexityBreakdownBar breakdown={row.breakdown} />
          </Box>
        ),
      },
    ],
    [openEntity, styles],
  );
  const rows = useMemo(
    () =>
      (data?.rows ?? []).map(row => ({
        ...row,
        key: `${row.entity_project_id}:${row.entity_type}:${row.entity_id}`,
      })),
    [data?.rows],
  );

  const title = (
    <Box
      component="span"
      sx={styles.title}
    >
      {data ? `${total} agents & pipelines` : 'Agents & pipelines'}
    </Box>
  );

  const controls = (
    <Box sx={styles.controls}>
      {/* the page's 12 px filter look: the team's select drew 14 px, as big as the page title */}
      <QualityFilterSelect
        value={periodDays}
        options={PERIOD_OPTIONS}
        onChange={value => update({ [LIST_SEARCH_PARAMS.period]: value })}
        testId="quality-complexity-period"
      />
      <ComplexityRefreshButton
        refetch={refetch}
        disabled={!projectId}
      />
    </Box>
  );

  return (
    <Box sx={styles.root}>
      {/* a portal inside a fragment: MUI's Box checks its children with prop-types, which does not know a portal */}
      {controlsSlot && <>{createPortal(controls, controlsSlot)}</>}
      {meta?.thresholds_source === 'default' && (
        <Typography
          variant="bodySmall"
          sx={styles.note}
        >
          {DEFAULT_THRESHOLDS_NOTE}
        </Typography>
      )}
      {meta?.stale && <Alert severity="warning">{STALE_NOTE}</Alert>}
      {isError && <Alert severity="error">Failed to load complexity scores.</Alert>}
      {data?.search_truncated && <Alert severity="warning">{SEARCH_TRUNCATED_NOTE}</Alert>}
      <AnalyticsBreakdownTable
        title={title}
        tooltip={`${ComplexityConstants.TABLE_MEDIAN_INFO} ${ComplexityHelpers.dataFreshnessNote(meta)}`}
        titleAction={
          <Box sx={styles.titleAction}>
            <StyledSearchInput
              search={searchText}
              onChangeSearch={event => setSearchText(event.target.value)}
              placeholder="Search by agent or pipeline"
              sx={styles.search}
              testId="quality-complexity-search"
            />
            {/* the prototype's legend: a round dot and the word, no «Breakdown:» before it (the column says it) */}
            <Box
              sx={styles.legend}
              data-testid="quality-complexity-legend"
            >
              {ComplexityConstants.DIMENSIONS.map(({ key, label }, index) => (
                <Typography
                  key={key}
                  variant="bodySmall"
                  component="span"
                  sx={styles.legendItem}
                >
                  <Box
                    component="span"
                    sx={styles.legendDot(index)}
                  />
                  {label}
                </Typography>
              ))}
            </Box>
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
            sx={styles.pagination}
          />
        }
      />
    </Box>
  );
});

QualityComplexity.displayName = 'QualityComplexity';

// The team's Complexity styles (complexityContainerStyles), the search and legend in the title row
/** @type {MuiSx} */
const qualityComplexityStyles = () => ({
  root: { display: 'flex', flexDirection: 'column', gap: '1rem' },
  controls: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  note: ({ palette }) => ({ color: palette.text.metrics || palette.text.secondary }),
  // one line: the search, then the legend of the Breakdown bars at the right end; on a narrow screen the legend
  // goes under the search, as in the prototype, and the title keeps its line
  titleAction: {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: '0.5rem 1.5rem',
    marginBottom: TABLE_BAR_SPACE,
  },
  legend: { display: 'flex', alignItems: 'center', gap: '0.75rem' },
  // the title keeps one line; the search and legend give way first
  title: { whiteSpace: 'nowrap' },
  // the longest placeholder of the three tabs is shown whole
  search: theme => ({ ...SEARCH_SX(theme), width: '15rem' }),
  // the team's breakdown bar centred on the row's text line, as the other cells
  lineCell: { display: 'flex', alignItems: 'center', height: '1.125rem' },
  legendItem: ({ palette }) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    color: palette.text.metrics || palette.text.secondary,
  }),
  legendDot:
    index =>
    ({ palette }) => ({
      width: '0.5rem',
      height: '0.5rem',
      borderRadius: '50%',
      backgroundColor: ComplexityHelpers.dimensionColor(palette, index),
    }),
  pagination: ({ palette }) => ({
    color: palette.text.secondary,
    '& .MuiTablePagination-selectIcon': { color: palette.text.secondary },
  }),
  nameCell: { display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 },
  // a button does not take the page's font by itself (the names came out in Arial)
  // the cell's own size and line: the link drew 14 px on a 24 px line next to the 13 px numbers
  nameLink: {
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    textAlign: 'left',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
});

export default QualityComplexity;
