// Project Quality: one Settings page in place of Complexity, Monitoring and Discoverability. The header carries the
// page's title, the tab's own controls (Monitoring: Manage agents, Run all, Analyze all; Complexity: period, refresh),
// one Export to Excel for the whole page (a sheet per tab) and ⓘ. The tab is in the address (?tab=), and so is each
// tab's list state, as on dev.
import { memo, useCallback, useState } from 'react';

import { useStore } from 'react-redux';
import { useSearchParams } from 'react-router-dom';

import { Alert, Box, CircularProgress, Snackbar, Tooltip, Typography } from '@mui/material';

import { agentMonitoringApi } from '@/[fsd]/features/agent-monitoring/api';
import { analyticsApi } from '@/[fsd]/features/settings/api/analyticsApi';
import { ComplexityConstants } from '@/[fsd]/features/settings/lib/constants';
import { ComplexityHelpers } from '@/[fsd]/features/settings/lib/helpers';
import { useCanManageProjectSettings } from '@/[fsd]/features/settings/lib/hooks';
import ComplexityInfo from '@/[fsd]/features/settings/ui/complexity/components/ComplexityInfo';
import { DrawerPage } from '@/[fsd]/features/settings/ui/drawer-page';
import { useSelectedProjectId, useSelectedProjectName } from '@/[fsd]/shared/lib/hooks';
import { exportToExcel } from '@/[fsd]/shared/lib/utils';
import { BUTTON_VARIANTS, BaseBtn } from '@/[fsd]/shared/ui/button';
import { InfoPopover, infoPopoverTextSx } from '@/[fsd]/shared/ui/info-popover';
import { BaseTab, BaseTabs } from '@/[fsd]/shared/ui/tabs';
import { eliteaApi } from '@/api';
import DownloadIcon from '@/assets/download.svg?react';
import { PERMISSIONS } from '@/common/constants';
import useCheckPermission from '@/hooks/useCheckPermission';

import QualityComplexity from './QualityComplexity';
import QualityDiscoverability from './QualityDiscoverability';
import QualityMonitoring from './QualityMonitoring';
import QualityOverview from './QualityOverview';
import { ABOUT, DEFAULT_TAB, MONITORING_NEEDS, PAGE_PARAMS, TABS } from './projectQuality.constants';
import { buildWorkbook } from './projectQualityExport.helpers';
import { fetchAllRows } from './useAllRows.hooks';

const QualityPage = memo(() => {
  const projectId = useSelectedProjectId();
  const projectName = useSelectedProjectName();
  const store = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const { checkPermission } = useCheckPermission();
  const { canManageSettings } = useCanManageProjectSettings();
  const [actionsSlot, setActionsSlot] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const styles = qualityPageStyles();

  // A tab shows only when its Settings item would: the same permissions as dev's three items
  const tabs = TABS.filter(
    tab =>
      (tab.id !== 'monitoring' || checkPermission(PERMISSIONS.monitoring.read)) &&
      (tab.id !== 'complexity' || checkPermission(PERMISSIONS.complexity.view)) &&
      (tab.id !== 'discoverability' || checkPermission(PERMISSIONS.discoverability.view)),
  );
  const asked = searchParams.get(PAGE_PARAMS.tab);
  const tab = tabs.some(item => item.id === asked) ? asked : DEFAULT_TAB;

  // A tab starts from its own address: the other tabs' list state is dropped; `open` carries a filter to set
  const openTab = useCallback(
    ({ tab: next, need, check }) => {
      const params = new URLSearchParams();
      if (next !== DEFAULT_TAB) params.set(PAGE_PARAMS.tab, next);
      if (check) params.set('check', check);
      if (need) params.set(PAGE_PARAMS.need, need);
      setSearchParams(params);
    },
    [setSearchParams],
  );

  const handleExport = useCallback(async () => {
    setExporting(true);
    setExportError(false);
    try {
      const { dispatch } = store;
      const range = ComplexityHelpers.periodRange(
        searchParams.get('period') ?? ComplexityConstants.DEFAULT_PERIOD_DAYS,
      );
      const [monitoring, complexity, discovery] = await Promise.all([
        tabs.some(item => item.id === 'monitoring')
          ? dispatch(
              agentMonitoringApi.endpoints.agentMonitoringView.initiate({
                projectId,
                search: '',
                status: '',
                reason: '',
                mode: '',
                limit: 500,
              }),
            ).unwrap()
          : null,
        tabs.some(item => item.id === 'complexity')
          ? fetchAllRows(dispatch, analyticsApi.endpoints.analyticsComplexity, {
              projectId,
              ...range,
              sortBy: 'cu_median',
              sortOrder: 'desc',
              search: '',
            })
          : null,
        tabs.some(item => item.id === 'discoverability')
          ? // discoveryCheckApi injects into eliteaApi and is not exported: its endpoint is read there
            fetchAllRows(dispatch, eliteaApi.endpoints.discoveryChecks, {
              projectId,
              sortBy: 'check',
              sortOrder: 'asc',
            })
          : null,
      ]);
      const { fileName, sheets } = buildWorkbook({ projectName, monitoring, complexity, range, discovery });
      await exportToExcel(fileName, sheets);
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  }, [projectId, projectName, searchParams, store, tabs]);

  const about = ABOUT[tab];

  return (
    <DrawerPage data-testid="quality-page">
      <Box sx={styles.header}>
        <Typography
          variant="headingSmall"
          color="text.secondary"
        >
          Project Quality
        </Typography>
        <Box
          ref={setActionsSlot}
          sx={styles.slot}
        />
        <Tooltip
          title={exporting ? 'Preparing export…' : 'Export to Excel'}
          placement="top"
        >
          <Box component="span">
            <BaseBtn
              variant={BUTTON_VARIANTS.secondary}
              color="secondary"
              onClick={handleExport}
              disabled={exporting || !projectId}
              aria-label="Export to Excel"
              data-testid="quality-export"
              startIcon={
                exporting ? (
                  <CircularProgress size="1rem" />
                ) : (
                  <Box
                    component={DownloadIcon}
                    sx={styles.icon}
                  />
                )
              }
            />
          </Box>
        </Tooltip>
        <InfoPopover
          label={tab === 'complexity' ? 'About Complexity' : about.title}
          title={tab === 'complexity' ? 'How complexity is counted' : about.title}
          testIdPrefix="quality-about"
          autoOpen={false}
        >
          {tab === 'complexity' ? (
            <ComplexityInfo />
          ) : (
            about.lines.map(([term, text]) => (
              <Typography
                key={term ?? text}
                variant="bodySmall"
                sx={infoPopoverTextSx}
              >
                {term && <strong>{term}: </strong>}
                {text}
              </Typography>
            ))
          )}
        </InfoPopover>
      </Box>
      <Box sx={styles.tabsContainer}>
        <BaseTabs
          value={tab}
          onChange={(_, next) => openTab({ tab: next })}
          variant="scrollable"
          scrollButtons="auto"
        >
          {tabs.map(item => (
            <BaseTab
              key={item.id}
              value={item.id}
              label={item.label}
              // no ripple: its focus circle stayed on the picked tab; keyboard focus shows as a ground
              disableRipple
              sx={styles.tab}
              data-testid={`quality-tab-${item.id}`}
            />
          ))}
        </BaseTabs>
      </Box>
      <Box sx={styles.contentArea}>
        {tab === 'overview' && (
          <QualityOverview
            onOpenTab={openTab}
            canManage={canManageSettings}
          />
        )}
        {tab === 'monitoring' && (
          <QualityMonitoring
            key={searchParams.get(PAGE_PARAMS.need) ?? 'all'}
            actionsSlot={actionsSlot}
            need={MONITORING_NEEDS.find(item => item.id === searchParams.get(PAGE_PARAMS.need))}
          />
        )}
        {tab === 'complexity' && <QualityComplexity controlsSlot={actionsSlot} />}
        {tab === 'discoverability' && (
          <QualityDiscoverability
            key={searchParams.get(PAGE_PARAMS.need) ?? 'all'}
            need={searchParams.get(PAGE_PARAMS.need)}
          />
        )}
      </Box>
      <Snackbar
        open={exportError}
        autoHideDuration={8000}
        onClose={() => setExportError(false)}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setExportError(false)}
          severity="error"
          variant="filled"
        >
          Unable to export project quality data. Please try again.
        </Alert>
      </Snackbar>
    </DrawerPage>
  );
});

QualityPage.displayName = 'QualityPage';

// The frame of the Analytics page (conceptAnalyticsStyles): header bar, tabs bar, the content scrolls
/** @type {MuiSx} */
const qualityPageStyles = () => ({
  header: ({ palette }) => ({
    height: '3.8rem',
    minHeight: '3.8rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0 1.5rem',
    boxSizing: 'border-box',
    backgroundColor: palette.background.default.tertiary,
  }),
  slot: { marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.75rem' },
  icon: { fontSize: '1rem' },
  tabsContainer: ({ palette }) => ({
    padding: '0 1.5rem',
    borderBottom: `0.0625rem solid ${palette.border.default}`,
    backgroundColor: palette.background.default.tertiary,
  }),
  contentArea: { flex: 1, overflow: 'auto', padding: '1.5rem' },
  tab: ({ palette }) => ({
    '&.Mui-focusVisible': {
      backgroundColor: palette.background.interactiveItem.hover,
      borderRadius: '0.5rem 0.5rem 0 0',
    },
  }),
});

export default QualityPage;
