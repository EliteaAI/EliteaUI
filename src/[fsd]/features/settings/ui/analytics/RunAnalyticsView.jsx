import { memo, useCallback, useMemo, useState } from 'react';

import { useStore } from 'react-redux';
import { useSearchParams } from 'react-router-dom';

import { Alert, Box, CircularProgress, Snackbar, Tooltip, Typography } from '@mui/material';

import { TAG_TYPE_ANALYTICS, analyticsApi } from '@/[fsd]/features/settings/api/analyticsApi';
import { ComplexityConstants } from '@/[fsd]/features/settings/lib/constants';
import { AnalyticsExportHelpers, ComplexityHelpers } from '@/[fsd]/features/settings/lib/helpers';
import { useAnalyticsRunPage, useRunAnalyticsFetching } from '@/[fsd]/features/settings/lib/hooks';
import { DrawerPage } from '@/[fsd]/features/settings/ui/drawer-page';
import { useSelectedProjectId, useSelectedProjectName } from '@/[fsd]/shared/lib/hooks';
import { exportToExcel } from '@/[fsd]/shared/lib/utils';
import { BUTTON_VARIANTS, BaseBtn } from '@/[fsd]/shared/ui/button';
import { BaseTab, BaseTabs } from '@/[fsd]/shared/ui/tabs';
import DownloadIcon from '@/assets/download.svg?react';
import RefreshIcon from '@/assets/refresh-icon.svg?react';

import RunAnalyticsEmptyState from './components/RunAnalyticsEmptyState';
import AnalyticsRunComplexity from './run/AnalyticsRunComplexity';
import AnalyticsRunCosts from './run/AnalyticsRunCosts';
import AnalyticsRunHealth from './run/AnalyticsRunHealth';
import AnalyticsRunTools from './run/AnalyticsRunTools';

const TAB = {
  costs: 'costs',
  tools: 'tools',
  health: 'health',
  complexity: ComplexityConstants.RUN_ANALYTICS_TAB,
};

// Per-run analytics keeps only the tabs that make sense for one run (#6816, #6817), in this order; the tokens are a
// switch in the Costs tab
const RUN_ANALYTICS_TABS = [
  { value: TAB.costs, label: 'Costs', testid: 'run-analytics-tab-costs' },
  { value: TAB.tools, label: 'Tools', testid: 'run-analytics-tab-tools' },
  { value: TAB.health, label: 'Health', testid: 'run-analytics-tab-health' },
  { value: TAB.complexity, label: 'Complexity', testid: 'run-analytics-tab-complexity' },
];

// The tab lives in the URL so a link (e.g. from Complexity Recent Runs) and a reload open it
const TAB_PARAM = ComplexityConstants.RUN_ANALYTICS_SEARCH_PARAMS.tab;

const NO_QUERY_ARGS = {};
const NO_INFO_LINES = [];
const NO_EXPORT_META = {};

/**
 * Page shell for one run's Analytics, shared by Agent/Pipeline Run History and evaluation Results History.
 * Callers supply the run scope (`AnalyticCommonHelpers.buildRunScope`), their own breadcrumbs, the header
 * lines describing the run, the identity rows written into the Excel export, and the message shown when the
 * run cannot be resolved (spinner while `isRunLoading`).
 */
const RunAnalyticsView = memo(props => {
  const {
    runScope,
    breadcrumbs,
    infoLines = NO_INFO_LINES,
    exportMeta = NO_EXPORT_META,
    missingRunMessage,
    isRunLoading = false,
    complexity,
  } = props;

  const projectId = useSelectedProjectId();
  const projectName = useSelectedProjectName();
  const store = useStore();

  const styles = runAnalyticsViewStyles();

  const [searchParams, setSearchParams] = useSearchParams();
  const selectedTab = searchParams.get(TAB_PARAM) || TAB.costs;
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);

  const queryArgs = runScope?.queryArgs ?? NO_QUERY_ARGS;
  const { page, isLoading, isError, isMissing } = useAnalyticsRunPage({ projectId, queryArgs });

  // Tools only when the run called a tool, Complexity only when the caller scored it
  const tabs = useMemo(
    () =>
      RUN_ANALYTICS_TABS.filter(
        ({ value }) =>
          (value !== TAB.tools || page?.toolCalls > 0) && (value !== TAB.complexity || complexity),
      ),
    [page?.toolCalls, complexity],
  );
  const activeTab = tabs.some(({ value }) => value === selectedTab) ? selectedTab : TAB.costs;

  const isFetching = useRunAnalyticsFetching(queryArgs);

  const handleTabChange = useCallback(
    (_, newTab) =>
      setSearchParams(
        previous => {
          const next = new URLSearchParams(previous);
          if (newTab === TAB.costs) next.delete(TAB_PARAM);
          else next.set(TAB_PARAM, newTab);
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  const handleRefresh = useCallback(() => {
    if (isFetching) return;

    store.dispatch(analyticsApi.util.invalidateTags([TAG_TYPE_ANALYTICS]));
  }, [store, isFetching]);
  const refreshing = isFetching || Boolean(complexity?.loading);

  const handleExport = useCallback(async () => {
    setExporting(true);
    setExportError(false);

    try {
      const allData = await AnalyticsExportHelpers.fetchRunAnalyticsData(
        store.dispatch,
        analyticsApi.endpoints,
        { projectId, queryArgs },
      );

      const scopeRows = [['Project', projectName], ...(exportMeta.scopeRows ?? [])];
      const sheets = AnalyticsExportHelpers.buildRunAnalyticsSheets({
        ...allData,
        meta: {
          scopeRows,
          noDataMessage: runScope.noDataMessage,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      });
      if (complexity) {
        // A failed refresh throws into the export error; a successful empty one stays "unavailable"
        const latest = complexity.fetchLatest ? await complexity.fetchLatest() : complexity;
        sheets.push(ComplexityHelpers.buildRunSheet(latest.run, latest.meta, scopeRows));
      }

      await exportToExcel(
        AnalyticsExportHelpers.runAnalyticsExportFileName({
          projectName,
          entityName: exportMeta.entityName,
          suffix: exportMeta.fileSuffix,
        }),
        sheets,
      );
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  }, [store, projectId, queryArgs, projectName, exportMeta, runScope, complexity]);

  const handleCloseExportError = useCallback(() => setExportError(false), []);

  return (
    <DrawerPage data-testid="run-analytics-page">
      <Box sx={styles.header}>
        {breadcrumbs}
        <Tooltip
          title="Refresh data"
          placement="top"
        >
          <Box
            component="span"
            sx={styles.refreshButtonWrapper}
          >
            <BaseBtn
              variant={BUTTON_VARIANTS.secondary}
              color="secondary"
              onClick={handleRefresh}
              disabled={!runScope || refreshing}
              aria-label="Refresh data"
              data-testid="run-analytics-refresh-button"
              startIcon={refreshing ? <CircularProgress size="1rem" /> : <RefreshIcon sx={styles.icon} />}
            />
          </Box>
        </Tooltip>
        <Tooltip
          title={exporting ? 'Preparing export…' : 'Export to Excel'}
          placement="top"
        >
          <Box component="span">
            <BaseBtn
              variant={BUTTON_VARIANTS.secondary}
              color="secondary"
              onClick={handleExport}
              disabled={!runScope || exporting}
              aria-label="Export to Excel"
              data-testid="run-analytics-export-button"
              startIcon={exporting ? <CircularProgress size="1rem" /> : <DownloadIcon sx={styles.icon} />}
            />
          </Box>
        </Tooltip>
      </Box>
      <Box
        sx={styles.runInfoBar}
        data-testid="run-analytics-run-info"
      >
        {infoLines.map(line => (
          <Typography
            key={line}
            variant="bodySmall"
            sx={styles.runInfoText}
          >
            {line}
          </Typography>
        ))}
      </Box>
      <Box sx={styles.tabSection}>
        <Box sx={styles.tabsContainer}>
          <BaseTabs
            value={activeTab}
            onChange={handleTabChange}
          >
            {tabs.map(({ value, label, testid }) => (
              <BaseTab
                key={value}
                value={value}
                label={label}
                data-testid={testid}
              />
            ))}
          </BaseTabs>
        </Box>

        <Box sx={styles.contentArea}>
          {!runScope && isRunLoading && (
            <Box sx={styles.centeredState}>
              <CircularProgress size={32} />
            </Box>
          )}
          {!runScope && !isRunLoading && (
            <RunAnalyticsEmptyState
              message={missingRunMessage}
              testId="run-analytics-empty"
            />
          )}
          {runScope && isLoading && (
            <Box sx={styles.centeredState}>
              <CircularProgress size={32} />
            </Box>
          )}
          {runScope && isError && (
            <Box sx={styles.centeredState}>
              <Typography
                variant="bodyMedium"
                sx={styles.emptyText}
              >
                Failed to load analytics data.
              </Typography>
            </Box>
          )}
          {runScope && isMissing && (
            <RunAnalyticsEmptyState
              message={runScope.noDataMessage}
              testId="run-analytics-empty"
            />
          )}
          {runScope && page && activeTab === TAB.costs && <AnalyticsRunCosts page={page} />}
          {runScope && page && activeTab === TAB.tools && <AnalyticsRunTools page={page} />}
          {runScope && page && activeTab === TAB.health && <AnalyticsRunHealth page={page} />}
          {runScope && complexity && activeTab === TAB.complexity && (
            <AnalyticsRunComplexity
              run={complexity.run}
              meta={complexity.meta}
              loading={complexity.loading}
              error={complexity.error}
            />
          )}
        </Box>
      </Box>

      <Snackbar
        open={exportError}
        autoHideDuration={8000}
        onClose={handleCloseExportError}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert
          onClose={handleCloseExportError}
          severity="error"
          variant="filled"
        >
          Unable to export Analytics data. Please try again.
        </Alert>
      </Snackbar>
    </DrawerPage>
  );
});

RunAnalyticsView.displayName = 'RunAnalyticsView';

/** @type {MuiSx} */
const runAnalyticsViewStyles = () => ({
  header: {
    height: '3.8rem',
    minHeight: '3.8rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0 1.5rem',
    boxSizing: 'border-box',
  },
  icon: {
    fontSize: '1rem',
  },
  refreshButtonWrapper: {
    marginLeft: 'auto',
  },
  runInfoBar: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    gap: '0.25rem',
    minHeight: '3.75rem',
    padding: '1rem 1.5rem',
    boxSizing: 'border-box',
    borderTop: `0.0625rem solid ${palette.border.default}`,
    background: palette.background.default.tertiary,
  }),
  runInfoText: ({ palette }) => ({
    color: palette.text.secondary,
    fontWeight: 500,
  }),
  tabSection: { display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' },
  tabsContainer: ({ palette }) => ({
    padding: '0 1.5rem',
    borderBottom: `0.0625rem solid ${palette.border.default}`,
    background: palette.background.default.tertiary,
  }),
  contentArea: { flex: 1, overflow: 'auto', padding: '1.5rem', position: 'relative' },
  centeredState: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    padding: '4rem',
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
  },
  emptyText: ({ palette }) => ({ color: palette.text.metrics || palette.text.disabled }),
});

export default RunAnalyticsView;
