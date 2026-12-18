import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { Alert, Box, TablePagination, Typography } from '@mui/material';

import { useDiscoveryChecksQuery } from '@/[fsd]/features/settings/api/discoveryCheckApi';
import { DiscoverabilityConstants } from '@/[fsd]/features/settings/lib/constants';
import { DiscoverabilityHelpers } from '@/[fsd]/features/settings/lib/helpers';
import { AnalyticsBreakdownTable } from '@/[fsd]/features/settings/ui/analytics';
import { DrawerPage } from '@/[fsd]/features/settings/ui/drawer-page';
import { useDebounceValue, useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { AppLink } from '@/[fsd]/shared/ui';
import { SingleSelect } from '@/[fsd]/shared/ui/select';
import StyledSearchInput from '@/components/SearchInput';
import useCheckPermission from '@/hooks/useCheckPermission';

import DiscoveryCheckChip from './components/DiscoveryCheckChip';
import DiscoverySwitch from './components/DiscoverySwitch';
import { useDiscoverabilityListState } from './hooks/useDiscoverabilityListState.hooks';

const {
  ALL_FILTER_VALUE,
  CHECK_LABELS,
  CHECK_OPTIONS,
  CHECK_STATES,
  DISCOVERY_OFF_NOTE,
  DISCOVERY_SWITCH_LABEL,
  INTRO,
  KIND_LABELS,
  KIND_OPTIONS,
  LIST_SEARCH_PARAMS,
  NOT_FILLED_NOTE,
  ROWS_PER_PAGE_OPTIONS,
  RULES_ONLY_NOTE,
  STALLED_NOTE,
  SUMMARY_CHECKS,
} = DiscoverabilityConstants;

const SEARCH_DEBOUNCE_MS = 300;

const filterParam = filterValue => (filterValue === ALL_FILTER_VALUE ? undefined : filterValue);

const DiscoverabilityContainer = memo(() => {
  const projectId = useSelectedProjectId();
  const { checkPermission } = useCheckPermission();

  const { kind, check, search, sortBy, sortOrder, page, rowsPerPage, update } = useDiscoverabilityListState();
  const [searchText, setSearchText] = useState(search);
  const debouncedSearch = useDebounceValue(searchText.trim(), SEARCH_DEBOUNCE_MS);

  // Back/forward changes the URL search; re-sync the box instead of letting the old text overwrite it.
  // Skipped when only trimming differs, so a trailing space survives while typing
  useEffect(() => {
    setSearchText(previous => (previous.trim() === search ? previous : search));
  }, [search]);

  useEffect(() => {
    if (debouncedSearch !== search && debouncedSearch === searchText.trim())
      update({ [LIST_SEARCH_PARAMS.search]: debouncedSearch });
  }, [debouncedSearch, search, searchText, update]);

  const { data, isFetching, isError } = useDiscoveryChecksQuery(
    {
      projectId,
      kind: filterParam(kind),
      check: filterParam(check),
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
  const isDiscoveryOff = meta?.discovery_enabled === false;

  // A bookmarked page past the end returns nothing; go back to page one
  useEffect(() => {
    if (!isFetching && !isError && data && page > 0 && !data.rows?.length)
      update({ [LIST_SEARCH_PARAMS.page]: 0 }, { resetPage: false });
  }, [data, isFetching, isError, page, update]);

  const handleSort = useCallback(
    key =>
      update({
        [LIST_SEARCH_PARAMS.sortBy]: key,
        [LIST_SEARCH_PARAMS.sortOrder]: sortBy === key && sortOrder === 'asc' ? 'desc' : 'asc',
      }),
    [sortBy, sortOrder, update],
  );

  const handleKind = useCallback(value => update({ [LIST_SEARCH_PARAMS.kind]: value }), [update]);

  const handleCheck = useCallback(value => update({ [LIST_SEARCH_PARAMS.check]: value }), [update]);

  const handleSearchChange = useCallback(event => setSearchText(event.target.value), []);

  const handlePageChange = useCallback(
    (_, nextPage) => update({ [LIST_SEARCH_PARAMS.page]: nextPage }, { resetPage: false }),
    [update],
  );

  const handleRowsPerPageChange = useCallback(
    event => update({ [LIST_SEARCH_PARAMS.rowsPerPage]: parseInt(event.target.value, 10) }),
    [update],
  );

  const styles = discoverabilityContainerStyles();

  const columns = useMemo(
    () => [
      {
        key: 'name',
        label: 'Name',
        flex: 2.5,
        render: row => (
          <AppLink
            to={DiscoverabilityHelpers.buildEntityEditorPath(row.kind, row.entity_id, row.name)}
            sx={styles.nameLink}
            data-testid="discoverability-entity-link"
          >
            {row.name}
          </AppLink>
        ),
      },
      { key: 'kind', label: 'Kind', flex: 1, render: row => KIND_LABELS[row.kind] ?? row.kind },
      {
        key: 'check',
        label: 'Check',
        flex: 1.2,
        render: row => <DiscoveryCheckChip check={row.check} />,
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
            <DiscoverySwitch
              projectId={projectId}
              toolkitId={row.entity_type === 'toolkit' ? row.entity_id : undefined}
              applicationId={row.entity_id}
              versionId={row.version_id}
              listedState={{ discovery_off: row.discovery_off, frozen: row.frozen }}
              disabled={!checkPermission(DiscoverabilityHelpers.getDiscoverySwitchPermission(row))}
            />
          ),
      },
    ],
    [styles.nameLink, projectId, checkPermission],
  );

  const rows = useMemo(
    () => (data?.rows ?? []).map(row => ({ ...row, key: `${row.entity_type}:${row.entity_id}` })),
    [data?.rows],
  );

  const summaryChecks = useMemo(
    () => (counts?.not_checked > 0 ? [...SUMMARY_CHECKS, CHECK_STATES.notChecked] : SUMMARY_CHECKS),
    [counts?.not_checked],
  );

  return (
    <DrawerPage data-testid="discoverability-page">
      <Box sx={styles.header}>
        <Typography
          variant="headingSmall"
          color="text.secondary"
        >
          Discoverability
        </Typography>
      </Box>

      <Box sx={styles.contentArea}>
        <Typography
          variant="bodySmall"
          sx={styles.intro}
          data-testid="discoverability-intro"
        >
          {INTRO}
        </Typography>
        {isError && <Alert severity="error">Failed to load discoverability checks.</Alert>}
        {isDiscoveryOff && (
          <Alert
            severity="info"
            data-testid="discoverability-discovery-off"
          >
            {DISCOVERY_OFF_NOTE}
          </Alert>
        )}
        {meta && !isDiscoveryOff && !meta.filled && (
          <Alert
            severity="info"
            data-testid="discoverability-not-filled"
          >
            {NOT_FILLED_NOTE}
          </Alert>
        )}
        {meta && !isDiscoveryOff && !meta.model_stage && (
          <Alert
            severity="info"
            data-testid="discoverability-rules-only"
          >
            {RULES_ONLY_NOTE}
          </Alert>
        )}
        {meta && !isDiscoveryOff && meta.stalled && (
          <Alert
            severity="warning"
            data-testid="discoverability-stalled"
          >
            {STALLED_NOTE}
          </Alert>
        )}

        {!isDiscoveryOff && (
          <>
            <AnalyticsBreakdownTable
              title="Entities"
              subtitle={
                <Box
                  component="span"
                  data-testid="discoverability-total"
                >
                  {total} {total === 1 ? 'entity' : 'entities'}
                  {counts &&
                    summaryChecks.map(summaryCheck => (
                      <Box
                        key={summaryCheck}
                        component="span"
                        data-testid={`discoverability-summary-${summaryCheck}`}
                      >
                        {` · ${CHECK_LABELS[summaryCheck]} ${counts[summaryCheck] ?? 0}`}
                      </Box>
                    ))}
                </Box>
              }
              titleAction={
                <Box sx={styles.filters}>
                  <Box sx={styles.filterSelect}>
                    <SingleSelect
                      separateLabel
                      label=""
                      value={kind}
                      options={KIND_OPTIONS}
                      onValueChange={handleKind}
                      showEmptyPlaceholder={false}
                      data-testid="discoverability-kind-select"
                    />
                  </Box>
                  <Box sx={styles.filterSelect}>
                    <SingleSelect
                      separateLabel
                      label=""
                      value={check}
                      options={CHECK_OPTIONS}
                      onValueChange={handleCheck}
                      showEmptyPlaceholder={false}
                      data-testid="discoverability-check-select"
                    />
                  </Box>
                  <StyledSearchInput
                    search={searchText}
                    onChangeSearch={handleSearchChange}
                    placeholder="Search by name"
                    sx={styles.search}
                    testId="discoverability-search-input"
                  />
                </Box>
              }
              columns={columns}
              rows={rows}
              loading={isFetching && !data}
              emptyText="No entities match the filters."
              testId="discoverability-table"
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSort={handleSort}
              fullHeight
              footer={
                <Box sx={styles.footer}>
                  <TablePagination
                    component="div"
                    count={total}
                    page={total ? page : 0}
                    rowsPerPage={rowsPerPage}
                    rowsPerPageOptions={ROWS_PER_PAGE_OPTIONS}
                    onPageChange={handlePageChange}
                    onRowsPerPageChange={handleRowsPerPageChange}
                    sx={styles.pagination}
                    slotProps={{
                      select: { 'data-testid': 'discoverability-pagination-rows-select' },
                      displayedRows: { 'data-testid': 'discoverability-pagination-range' },
                    }}
                  />
                </Box>
              }
            />
          </>
        )}
      </Box>
    </DrawerPage>
  );
});

DiscoverabilityContainer.displayName = 'DiscoverabilityContainer';

/** @type {MuiSx} */
const discoverabilityContainerStyles = () => ({
  header: ({ palette }) => ({
    height: '3.8rem',
    minHeight: '3.8rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0 1.5rem',
    boxSizing: 'border-box',
    borderBottom: `0.0625rem solid ${palette.border.default}`,
    background: palette.background.default.tertiary,
  }),
  contentArea: {
    flex: 1,
    overflow: 'auto',
    padding: '1.5rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  intro: ({ palette }) => ({ color: palette.text.metrics || palette.text.secondary }),
  filters: { display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' },
  filterSelect: { minWidth: '10rem' },
  search: {
    width: '15rem',
    height: '2.25rem',
    backgroundColor: ({ palette }) => palette.background.surface.interactive.default,
    borderRadius: '1.6875rem',
    gap: '.5rem',
    borderBottom: '0rem',
    padding: '0.375rem 0.75rem',
  },
  footer: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap' },
  pagination: ({ palette }) => ({
    color: palette.text.secondary,
    '& .MuiTablePagination-selectIcon': { color: palette.text.secondary },
  }),
  nameLink: ({ palette }) => ({
    color: palette.primary.main,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }),
});

export default DiscoverabilityContainer;
