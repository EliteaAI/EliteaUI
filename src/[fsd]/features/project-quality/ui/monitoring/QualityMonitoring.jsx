import { memo, useCallback, useMemo, useState } from 'react';

import { createPortal } from 'react-dom';

import { Alert, Box, Link, TablePagination } from '@mui/material';
import { alpha } from '@mui/material/styles';

import {
  MONITORING_DISABLED_MESSAGE,
  runAllDisabledReason,
  useAgentMonitoring,
} from '@/[fsd]/features/agent-monitoring/lib';
import {
  AnalyzeAllDialog,
  AnalyzeWithAiDialog,
  MonitoringPickerDialog,
} from '@/[fsd]/features/agent-monitoring/ui';
import AnalyticsBreakdownTable from '@/[fsd]/features/settings/ui/analytics/components/AnalyticsBreakdownTable';
import { Banner } from '@/[fsd]/shared/ui';

import {
  LIST_ROWS_PER_PAGE_OPTIONS,
  MONITORING_LOAD_ERROR,
} from '../../lib/constants/projectQuality.constants';
import { averages, filtersForNeed, findActiveNeed } from '../../lib/helpers/monitoring.helpers';
import { useMonitoringListState } from '../../lib/hooks/useMonitoringListState.hooks';
import { useMonitoringNeeds } from '../../lib/hooks/useMonitoringNeeds.hooks';
import { useMonitoringOpenedActions } from '../../lib/hooks/useMonitoringOpenedActions.hooks';
import QualityNeedsChips from '../QualityNeedsChips';
import { qualityPaginationSx, qualityTabRootSx } from '../qualityTable.styles';
import MonitoringFilterBar from './MonitoringFilterBar';
import MonitoringHeaderActions from './MonitoringHeaderActions';
import MonitoringOpenedRow from './MonitoringOpenedRow';
import MonitoringSummaryCard from './MonitoringSummaryCard';
import { buildMonitoringColumns } from './monitoringColumns';

const canOpenRow = row => row.status !== 'passed';

// The Monitoring tab: the statistics card, the «What needs you» chips and the table of monitored agents in pages. The
// data, the polling, Run now and Remove are the agent-monitoring hook's; filters, page and rows per page live in the
// address. A row that is not Passed opens below into what happened and the next step.
const QualityMonitoring = memo(props => {
  // slot: the page header's place for this tab's buttons (Manage agents, Run all, Analyze all)
  const { slot } = props;
  const { filterState, page, rowsPerPage, setPage, setRowsPerPage } = useMonitoringListState();
  const {
    projectId,
    canManage,
    view,
    rows,
    isLoading,
    isError,
    selection,
    selectionLoaded,
    limit,
    historyConsent,
    monitoringEnabled,
    pollExpired,
    handleReload,
    filters,
    hasFilters,
    setFilters,
    handleClearFilters,
    handleSelectStatus,
    isRunning,
    handleRunOne,
    handleRunAll,
    handleRemove,
  } = useAgentMonitoring({ filterState });
  const [picker, setPicker] = useState(null);
  const [analyzed, setAnalyzed] = useState(null);
  const [isAnalyzingAll, setIsAnalyzingAll] = useState(false);
  const [opened, setOpened] = useState({});
  const styles = qualityMonitoringStyles();

  const tiles = view?.tiles;
  const monitored = tiles?.monitored ?? 0;
  const rowAverages = useMemo(() => averages(rows), [rows]);
  const need = findActiveNeed(filters);
  const needs = useMonitoringNeeds({ tiles, activeId: need });
  const lastResult = useMemo(
    () => rows.reduce((last, row) => (row.finished_at > last ? row.finished_at : last), ''),
    [rows],
  );

  const handleNeed = useCallback(id => setFilters(current => filtersForNeed(id, current)), [setFilters]);
  const handleStatus = useCallback(status => handleSelectStatus(status ?? ''), [handleSelectStatus]);
  const handleToggleRow = useCallback(
    id => setOpened(previous => ({ ...previous, [id]: !previous[id] })),
    [],
  );
  const handleRowClick = useCallback(row => handleToggleRow(row.application_id), [handleToggleRow]);
  const isRowOpen = useCallback(row => Boolean(opened[row.application_id]), [opened]);
  const handleEdit = useCallback(applicationId => setPicker(applicationId), []);

  const getOpenedActions = useMonitoringOpenedActions({
    canManage,
    isRunning,
    monitoringEnabled,
    onAnalyze: setAnalyzed,
    onEdit: handleEdit,
    onRunOne: handleRunOne,
  });

  const columns = useMemo(
    () =>
      buildMonitoringColumns({
        canOpenRow,
        isRowOpen,
        onToggleRow: handleToggleRow,
        menu: {
          canManage,
          isRunning,
          monitoringEnabled,
          onRunNow: handleRunOne,
          onEdit: handleEdit,
          onRemove: handleRemove,
          onAnalyze: setAnalyzed,
        },
      }),
    [
      canManage,
      handleEdit,
      handleRemove,
      handleRunOne,
      handleToggleRow,
      isRowOpen,
      isRunning,
      monitoringEnabled,
    ],
  );

  const lastPage = rows.length ? Math.ceil(rows.length / rowsPerPage) - 1 : 0;
  const safePage = Math.min(page, lastPage);
  const tableRows = useMemo(
    () =>
      rows
        .slice(safePage * rowsPerPage, safePage * rowsPerPage + rowsPerPage)
        .map(row => ({ ...row, key: row.application_id })),
    [rows, safePage, rowsPerPage],
  );

  const renderExpanded = useCallback(
    row =>
      isRowOpen(row) &&
      canOpenRow(row) && (
        <MonitoringOpenedRow
          key={`${row.application_id}:open`}
          row={row}
          actions={getOpenedActions(row)}
        />
      ),
    [getOpenedActions, isRowOpen],
  );

  let emptyText = 'No agents are monitored in this project.';
  if (hasFilters) emptyText = 'No monitored agents match the filters.';
  else if (canManage) emptyText = 'Add agents to start monitoring.';

  const analysable = rows.filter(row => row.item_id).length;
  const runAllReason = runAllDisabledReason({ monitored, isRunning, monitoringEnabled });
  let analyzeReason = '';
  if (!monitoringEnabled) analyzeReason = MONITORING_DISABLED_MESSAGE;
  else if (!analysable) analyzeReason = 'Available once a listed agent has a monitoring result.';

  const title = `${hasFilters ? `${view?.total ?? 0} of ${monitored}` : monitored} monitored agents`;

  return (
    <Box sx={styles.root}>
      {!monitoringEnabled && (
        <Banner.BannerMessage
          variant="info"
          message="Agent monitoring is turned off by the platform administrator. Picks are kept; nothing is evaluated or analysed."
        />
      )}
      {pollExpired && (
        <Banner.BannerMessage
          variant="info"
          message={
            <>
              Agents are still being evaluated, and this page stopped refreshing.{' '}
              <Link
                component="button"
                onClick={handleReload}
              >
                Reload
              </Link>
            </>
          }
        />
      )}
      {isError && <Alert severity="error">{MONITORING_LOAD_ERROR}</Alert>}
      <MonitoringSummaryCard
        tiles={tiles}
        hasView={Boolean(view)}
        averages={rowAverages}
        lastResult={lastResult}
        selectedStatus={filters.status}
        onSelectStatus={handleStatus}
      />
      <QualityNeedsChips
        items={needs}
        selected={need}
        onToggle={handleNeed}
        testId="quality-monitoring-needs"
      />
      <AnalyticsBreakdownTable
        title={title}
        titleAction={
          <MonitoringFilterBar
            filters={filters}
            hasFilters={hasFilters}
            onChange={setFilters}
            onClear={handleClearFilters}
          />
        }
        columns={columns}
        rows={tableRows}
        renderExpanded={renderExpanded}
        onRowClick={handleRowClick}
        canOpenRow={canOpenRow}
        isRowOpen={isRowOpen}
        loading={isLoading}
        emptyText={emptyText}
        testId="quality-monitoring-table"
        fullHeight
        dense
        footer={
          <TablePagination
            component="div"
            count={rows.length}
            page={safePage}
            rowsPerPage={rowsPerPage}
            rowsPerPageOptions={LIST_ROWS_PER_PAGE_OPTIONS}
            onPageChange={(_, next) => setPage(next)}
            onRowsPerPageChange={event => setRowsPerPage(parseInt(event.target.value, 10))}
            sx={qualityPaginationSx}
            data-testid="quality-monitoring-pagination"
          />
        }
      />
      {canManage && isAnalyzingAll && (
        <AnalyzeAllDialog
          open
          onClose={() => setIsAnalyzingAll(false)}
          rows={rows}
          onReview={row => {
            setIsAnalyzingAll(false);
            setAnalyzed(row);
          }}
        />
      )}
      {canManage && analyzed && (
        <AnalyzeWithAiDialog
          open
          onClose={() => setAnalyzed(null)}
          applicationId={analyzed.application_id}
          agentName={analyzed.agent_name}
        />
      )}
      {canManage && picker !== null && (
        <MonitoringPickerDialog
          open
          onClose={() => setPicker(null)}
          projectId={projectId}
          selection={selection}
          selectionLoaded={selectionLoaded}
          limit={limit}
          historyConsent={historyConsent}
          editApplicationId={picker}
        />
      )}
      {/* a portal inside a fragment: MUI's Box checks its children with prop-types, which does not know a portal */}
      {slot && canManage && (
        <>
          {createPortal(
            <MonitoringHeaderActions
              monitoringEnabled={monitoringEnabled}
              runAllReason={runAllReason}
              analyzeReason={analyzeReason}
              analyzeLabel={hasFilters ? `Analyze ${analysable}` : 'Analyze all'}
              onManage={() => setPicker(undefined)}
              onRunAll={handleRunAll}
              onAnalyzeAll={() => setIsAnalyzingAll(true)}
            />,
            slot,
          )}
        </>
      )}
    </Box>
  );
});

QualityMonitoring.displayName = 'QualityMonitoring';

/** @type {MuiSx} */
const qualityMonitoringStyles = () => ({
  root: ({ palette }) => ({
    ...qualityTabRootSx,
    // the opened row lit as MUI lights a selected table row, as Analytics' opened run
    '& [data-testid="quality-monitoring-table-row"]:has(+ [data-testid="quality-monitoring-opened"])': {
      backgroundColor: alpha(palette.primary.main, palette.action.selectedOpacity),
    },
  }),
});

export default QualityMonitoring;
