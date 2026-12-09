import { memo, useCallback, useState } from 'react';

import { Box, Tooltip, Typography } from '@mui/material';

import { DrawerPage, DrawerPageBody, DrawerPageHeader } from '@/[fsd]/features/settings';
import { Banner } from '@/[fsd]/shared/ui';
import BaseBtn, { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';

import { MONITORING_DISABLED_MESSAGE, runAllDisabledReason } from '../lib/helpers/agentMonitoring.helpers';
import { useAgentMonitoring } from '../lib/hooks/useAgentMonitoring.hooks';
import MonitoringFilters from './MonitoringFilters';
import MonitoringPickerDialog from './MonitoringPickerDialog';
import MonitoringTable from './MonitoringTable';
import MonitoringTiles from './MonitoringTiles';
import { AnalyzeAllDialog, AnalyzeWithAiDialog } from './analyze';

// The project's monitored agents with their latest evaluation: who passes, who regressed, and why
const AgentMonitoringContainer = memo(() => {
  const {
    projectId,
    canManage,
    view,
    rows,
    total,
    selectionLoaded,
    pollExpired,
    handleReload,
    isLoading,
    selection,
    limit,
    historyConsent,
    monitoringEnabled,
    filters,
    hasFilters,
    setFilters,
    handleClearFilters,
    handleSelectStatus,
    isRunning,
    handleRunOne,
    handleRunAll,
    handleRemove,
  } = useAgentMonitoring();
  // null: closed; undefined: picking agents; an id: editing that agent's settings
  const [picker, setPicker] = useState(null);
  const openPicker = useCallback(() => setPicker(undefined), []);
  const openEdit = useCallback(applicationId => setPicker(applicationId), []);
  const closePicker = useCallback(() => setPicker(null), []);
  // The row being analysed, or null
  const [analyzed, setAnalyzed] = useState(null);
  const openAnalyze = useCallback(row => setAnalyzed(row), []);
  const closeAnalyze = useCallback(() => setAnalyzed(null), []);
  const [isAnalyzingAll, setIsAnalyzingAll] = useState(false);
  const openAnalyzeAll = useCallback(() => setIsAnalyzingAll(true), []);
  const closeAnalyzeAll = useCallback(() => setIsAnalyzingAll(false), []);
  // Review from the overview opens that agent's full analysis (a fresh call, with the apply steps)
  const reviewFromAll = useCallback(row => {
    setIsAnalyzingAll(false);
    setAnalyzed(row);
  }, []);
  const analysableCount = rows.filter(row => row.item_id).length;

  const styles = agentMonitoringContainerStyles();
  const monitored = view?.tiles?.monitored ?? 0;
  const runAllReason = runAllDisabledReason({ monitored, isRunning, monitoringEnabled });
  let analyzeAllReason = '';
  if (!monitoringEnabled) analyzeAllReason = MONITORING_DISABLED_MESSAGE;
  else if (!analysableCount) analyzeAllReason = 'Available once a listed agent has a monitoring result.';
  const manageReason = monitoringEnabled ? '' : MONITORING_DISABLED_MESSAGE;

  let emptyMessage = 'No agents are monitored in this project.';
  if (hasFilters) emptyMessage = 'No monitored agents match the filters.';
  else if (canManage) emptyMessage = 'Add agents to start monitoring.';

  const headerActions = canManage && (
    <Box sx={styles.actions}>
      <Tooltip
        title={runAllReason}
        placement="bottom"
      >
        {/* A disabled button gets no pointer events; the span carries the tooltip */}
        <Box component="span">
          <BaseBtn
            variant={BUTTON_VARIANTS.elitea}
            color={BUTTON_COLORS.secondary}
            onClick={handleRunAll}
            disabled={Boolean(runAllReason)}
            data-testid="monitoring-run-all"
          >
            Run all now
          </BaseBtn>
        </Box>
      </Tooltip>
      <Tooltip
        title={analyzeAllReason}
        placement="bottom"
      >
        <Box component="span">
          <BaseBtn
            variant={BUTTON_VARIANTS.elitea}
            color={BUTTON_COLORS.secondary}
            onClick={openAnalyzeAll}
            disabled={Boolean(analyzeAllReason)}
            data-testid="monitoring-analyze"
          >
            {hasFilters ? `Analyze ${analysableCount} with AI` : 'Analyze all with AI'}
          </BaseBtn>
        </Box>
      </Tooltip>
      <Tooltip
        title={manageReason}
        placement="bottom"
      >
        <Box component="span">
          <BaseBtn
            variant={BUTTON_VARIANTS.elitea}
            color={BUTTON_COLORS.primary}
            onClick={openPicker}
            disabled={Boolean(manageReason)}
            data-testid="monitoring-manage-agents"
          >
            Manage agents
          </BaseBtn>
        </Box>
      </Tooltip>
    </Box>
  );

  return (
    <DrawerPage data-testid="monitoring-page">
      <DrawerPageHeader
        title="Monitoring"
        titleTestId="monitoring-page-header"
        extraContent={headerActions || undefined}
      />
      <DrawerPageBody>
        <Box sx={styles.body}>
          {!monitoringEnabled && (
            <Box
              sx={styles.banner}
              data-testid="monitoring-disabled-banner"
            >
              <Banner.BannerMessage
                variant="info"
                message={MONITORING_DISABLED_MESSAGE}
              />
            </Box>
          )}
          {pollExpired && (
            <Box
              sx={styles.banner}
              data-testid="monitoring-refresh-stopped"
            >
              <Banner.BannerMessage
                variant="info"
                message={
                  <>
                    Agents are still being evaluated, and this page stopped refreshing.{' '}
                    <BaseBtn
                      variant={BUTTON_VARIANTS.tertiary}
                      onClick={handleReload}
                      data-testid="monitoring-reload"
                    >
                      Reload
                    </BaseBtn>
                  </>
                }
              />
            </Box>
          )}
          <MonitoringTiles
            tiles={view?.tiles}
            activeStatus={filters.status}
            onSelectStatus={handleSelectStatus}
          />
          <MonitoringTable
            rows={rows}
            isLoading={isLoading}
            emptyMessage={emptyMessage}
            canManage={canManage}
            isRunning={isRunning}
            monitoringEnabled={monitoringEnabled}
            onRunNow={handleRunOne}
            onEdit={openEdit}
            onRemove={handleRemove}
            onAnalyze={openAnalyze}
            toolbar={
              <MonitoringFilters
                value={filters}
                onChange={setFilters}
                onClear={handleClearFilters}
                hasFilters={hasFilters}
              />
            }
          />
          {rows.length > 0 && rows.length < total && (
            <Typography
              variant="bodySmall"
              color="text.secondary"
              data-testid="monitoring-truncated"
            >
              {`Showing ${rows.length} of ${total} monitored agents; filter to find the others.`}
            </Typography>
          )}
        </Box>
      </DrawerPageBody>
      {canManage && isAnalyzingAll && (
        <AnalyzeAllDialog
          open
          onClose={closeAnalyzeAll}
          rows={rows}
          onReview={reviewFromAll}
        />
      )}
      {canManage && analyzed && (
        <AnalyzeWithAiDialog
          open
          onClose={closeAnalyze}
          applicationId={analyzed.application_id}
          agentName={analyzed.agent_name}
        />
      )}
      {canManage && picker !== null && (
        <MonitoringPickerDialog
          open
          onClose={closePicker}
          projectId={projectId}
          selection={selection}
          selectionLoaded={selectionLoaded}
          limit={limit}
          historyConsent={historyConsent}
          editApplicationId={picker}
        />
      )}
    </DrawerPage>
  );
});

AgentMonitoringContainer.displayName = 'AgentMonitoringContainer';

/** @type {MuiSx} */
const agentMonitoringContainerStyles = () => ({
  actions: { display: 'flex', gap: '0.75rem' },
  body: { display: 'flex', flexDirection: 'column', gap: '1rem', flex: 1, minHeight: 0 },
  banner: { padding: '0 1.5rem' },
});

export default AgentMonitoringContainer;
