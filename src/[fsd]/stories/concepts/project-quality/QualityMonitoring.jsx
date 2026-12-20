// The Monitoring tab: the statistics card (passed of all, the average score, the statuses as a bar that filters), the
// «What needs you» chips, and the table of monitored agents in pages, drawn as the Analytics tables. The data, the
// polling, Run now and Remove are the team's hook (useAgentMonitoring); the cells, the row menu and the dialogs are
// the team's. A row that is not Passed opens below into what happened and the next step.
import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';

import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight';
import { Alert, Box, Link, TablePagination, Tooltip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';

import { formatRunTimestamp } from '@/[fsd]/entities/run-history';
import {
  MONITORING_DISABLED_MESSAGE,
  agentUrl,
  formatDelta,
  formatPercent,
  formatScore,
  runAllDisabledReason,
  runOneDisabledReason,
  runUrl,
  toModeLabel,
  toReasonLabel,
  toSampleLabel,
  toTriggerLabel,
  toVersionLabel,
  useAgentMonitoring,
} from '@/[fsd]/features/agent-monitoring/lib';
import {
  MONITORING_MODE_LABELS,
  MONITORING_REASON_LABELS,
  MONITORING_STATUS_LABELS,
} from '@/[fsd]/features/agent-monitoring/lib/constants/agentMonitoring.constants';
import MonitoringPickerDialog from '@/[fsd]/features/agent-monitoring/ui/MonitoringPickerDialog';
import MonitoringRowActions from '@/[fsd]/features/agent-monitoring/ui/MonitoringRowActions';
import MonitoringScoreCell from '@/[fsd]/features/agent-monitoring/ui/MonitoringScoreCell';
import MonitoringStatusCell from '@/[fsd]/features/agent-monitoring/ui/MonitoringStatusCell';
import { AnalyzeAllDialog, AnalyzeWithAiDialog } from '@/[fsd]/features/agent-monitoring/ui/analyze';
// Imported by its file: the stories give this table one more prop, renderExpanded (CONCEPT_PATCHES, .storybook/main.js)
import AnalyticsBreakdownTable from '@/[fsd]/features/settings/ui/analytics/components/AnalyticsBreakdownTable';
import { NavigationHelpers } from '@/[fsd]/shared/lib/helpers';
import { AppLink, Banner } from '@/[fsd]/shared/ui';
import BaseBtn, { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import SparkleIcon from '@/assets/ai-sparkle-icon.svg?react';
import OpenInNewIcon from '@/assets/open-new-icon.svg?react';
import GearIcon from '@/components/Icons/GearIcon';
import LockSimple from '@/components/Icons/LockSimple';
import PlayIcon from '@/components/Icons/PlayIcon';
import StyledSearchInput from '@/components/SearchInput';
import RouteDefinitions from '@/routes';

import { tileLabelSx } from '../analytics/ConceptTile';
import QualityFilterSelect from './QualityFilterSelect';
import QualityNeedsChips from './QualityNeedsChips';
import QualityPartsBar from './QualityPartsBar';
import {
  SEARCH_SX as FILTER_SEARCH_SX,
  MONITORING_LOAD_ERROR,
  MONITORING_NEEDS,
  MONITORING_PARTS,
  TABLE_BAR_SPACE,
} from './projectQuality.constants';

const ROWS_PER_PAGE_OPTIONS = [10, 20, 50, 100];
// The table bar's filters in the prototype's look, the same on the three tabs (QualityFilterSelect): the team's
// MonitoringFilters drew framed selects and a 36 px search beside Analytics' 24 px one
const toOptions = labels => [
  { value: '', label: 'All' },
  ...Object.entries(labels).map(([value, label]) => ({ value, label })),
];
const FILTER_SELECTS = [
  { key: 'status', name: 'Status', options: toOptions(MONITORING_STATUS_LABELS) },
  { key: 'reason', name: 'Reason', options: toOptions(MONITORING_REASON_LABELS) },
  { key: 'mode', name: 'Mode', options: toOptions(MONITORING_MODE_LABELS) },
];
const FINISHED_FORMAT = 'MMM d, HH:mm';

const evaluateUrl = applicationId =>
  NavigationHelpers.buildRoute(RouteDefinitions.ApplicationsEvaluate, { tab: 'all', agentId: applicationId });

// The mean of the latest scores and of each agent's change since its previous run of the same mode; «—» with none
const averages = rows => {
  const scored = rows.filter(row => Number.isFinite(row.headline_score));
  const changed = scored.filter(row => Number.isFinite(row.trend?.delta));
  const mean = list => list.reduce((sum, value) => sum + value, 0) / list.length;
  return {
    score: scored.length ? mean(scored.map(row => row.headline_score)) : null,
    delta: changed.length ? mean(changed.map(row => row.trend.delta)) : null,
    scored: scored.length,
    lower: changed.filter(row => row.trend.delta < 0).length,
    changed: changed.length,
  };
};

// What the opened row says: the cause in one sentence, and what to do
const nextStep = row => {
  if (row.status === 'not_evaluated') {
    if (row.reason_code === 'OAUTH_REQUIRED') return 'Sign in to the toolkit, then run the agent again.';
    if (row.reason_code === 'NO_TRAFFIC')
      return 'Widen the window in its monitoring settings, or switch to live mode.';
    return 'Open the agent and fix what stops the run, then run it again.';
  }
  if (row.status === 'warning') return 'Part of the agent suite gave no score; the run shows which cases.';
  return 'The analysis finds the turns that pull the score down; nothing changes without your review.';
};

const QualityMonitoring = memo(props => {
  // actionsSlot: the page header's place for this tab's buttons (Manage agents, Run all, Analyze all)
  // need: a «What needs you» chip to start with (from an Overview row)
  const { actionsSlot, need: startNeed } = props;
  const {
    projectId,
    canManage,
    view,
    rows,
    isLoading,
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
    isError,
  } = useAgentMonitoring();
  const [picker, setPicker] = useState(null);
  const [analyzed, setAnalyzed] = useState(null);
  const [isAnalyzingAll, setIsAnalyzingAll] = useState(false);
  const [opened, setOpened] = useState({});
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(ROWS_PER_PAGE_OPTIONS[1]);
  const styles = qualityMonitoringStyles();

  const tiles = view?.tiles;
  const allAverages = useMemo(() => averages(rows), [rows]);
  const need = MONITORING_NEEDS.find(
    item =>
      Object.entries(item.filters).every(([key, value]) => filters[key] === value) &&
      Object.keys(filters).every(key => !filters[key] || key in item.filters || key === 'search'),
  )?.id;
  const handleNeed = useCallback(
    id => {
      const picked = MONITORING_NEEDS.find(item => item.id === id);
      setPage(0);
      setFilters(prev => ({ ...prev, status: '', reason: '', mode: '', ...(picked?.filters ?? {}) }));
    },
    [setFilters],
  );
  const handlePart = useCallback(
    status => {
      setPage(0);
      handleSelectStatus(status ?? '');
    },
    [handleSelectStatus],
  );
  const handleFilters = useCallback(
    next => {
      setPage(0);
      setFilters(next);
    },
    [setFilters],
  );
  // The chip an Overview row opens the tab with, once on mount
  useEffect(() => {
    if (startNeed) setFilters(prev => ({ ...prev, ...startNeed.filters }));
  }, [startNeed, setFilters]);
  const toggleRow = useCallback(id => setOpened(prev => ({ ...prev, [id]: !prev[id] })), []);
  // a row that has «What happened» opens by a click anywhere on it, not only on the chevron; a click
  // on a link, a button or the row menu does its own thing
  const canOpenRow = useCallback(row => row.status !== 'passed', []);
  const handleRowClick = useCallback(
    (row, event) => {
      if (!canOpenRow(row) || event.target.closest('a, button, input, [role="menu"], [role="menuitem"]'))
        return;
      toggleRow(row.application_id);
    },
    [canOpenRow, toggleRow],
  );
  const onEdit = useCallback(applicationId => setPicker(applicationId), []);

  // A status chip shows only when some agent has that status; the reasons are not counted by the view (tiles only)
  const needs = useMemo(
    () => MONITORING_NEEDS.filter(item => !item.filters.status || tiles?.[item.filters.status] > 0),
    [tiles],
  );

  const parts = MONITORING_PARTS.map(part => ({ ...part, value: tiles?.[part.id] ?? 0 }));
  const shown = rows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);
  const monitored = tiles?.monitored ?? 0;

  const columns = useMemo(
    () => [
      {
        key: 'agent',
        label: 'Agent',
        flex: 2.4,
        render: row => {
          const canOpen = canOpenRow(row);
          return (
            <Box sx={styles.nameCell}>
              {canOpen ? (
                <BaseBtn
                  variant={BUTTON_VARIANTS.tertiary}
                  onClick={() => toggleRow(row.application_id)}
                  aria-label={opened[row.application_id] ? 'Close what happened' : 'Open what happened'}
                  aria-expanded={Boolean(opened[row.application_id])}
                  sx={styles.toggle}
                  data-testid="quality-monitoring-row-toggle"
                  startIcon={
                    opened[row.application_id] ? <KeyboardArrowDownIcon /> : <KeyboardArrowRightIcon />
                  }
                />
              ) : (
                <Box sx={styles.togglePlace} />
              )}
              <Box sx={styles.twoLines}>
                <Typography
                  variant="inherit"
                  component="span"
                  sx={styles.name}
                >
                  {row.agent_name}
                </Typography>
                <Typography
                  variant="bodySmall"
                  sx={styles.onHover}
                >
                  {[row.owner_name ?? `User ${row.owner_id}`, `version ${toVersionLabel(row)}`].join(' · ')}
                </Typography>
              </Box>
            </Box>
          );
        },
      },
      {
        key: 'status',
        label: 'Status',
        flex: 1.6,
        render: row => (
          <Box sx={styles.twoLines}>
            <MonitoringStatusCell
              status={row.status}
              state={row.state}
            />
            {row.status !== 'passed' && (
              <Typography
                variant="bodySmall"
                sx={styles.second}
              >
                {row.status === 'warning'
                  ? `Coverage ${formatPercent(row.coverage)}`
                  : toReasonLabel(row.reason_code ?? '')}
              </Typography>
            )}
          </Box>
        ),
      },
      {
        key: 'score',
        label: 'Score',
        flex: 1.6,
        render: row => (
          <Box sx={[styles.twoLines, styles.scoreCell]}>
            <MonitoringScoreCell
              score={row.headline_score}
              trend={row.trend}
            />
            {row.status !== 'warning' && Number.isFinite(row.coverage) && (
              <Typography
                variant="bodySmall"
                sx={styles.onHover}
              >
                Coverage {formatPercent(row.coverage)}
              </Typography>
            )}
          </Box>
        ),
      },
      {
        key: 'mode',
        label: 'Mode',
        flex: 1.1,
        render: row => (
          <Box sx={styles.twoLines}>
            <Typography
              variant="bodySmall"
              sx={styles.cellText}
            >
              {toModeLabel(row).split(' · ')[0]}
            </Typography>
            <Typography
              variant="bodySmall"
              sx={styles.onHover}
            >
              {toSampleLabel(row)}
            </Typography>
          </Box>
        ),
      },
      {
        key: 'finished',
        label: 'Finished',
        flex: 1.2,
        render: row => (
          <Box sx={styles.twoLines}>
            {row.eval_run_id ? (
              <Link
                component={AppLink}
                to={runUrl(row.application_id, row.eval_run_id)}
                underline="hover"
                sx={styles.cellLink}
              >
                {formatRunTimestamp(row.finished_at, FINISHED_FORMAT)}
              </Link>
            ) : (
              <Typography
                variant="bodySmall"
                sx={styles.cellText}
              >
                {row.finished_at ? formatRunTimestamp(row.finished_at, FINISHED_FORMAT) : '—'}
              </Typography>
            )}
            <Typography
              variant="bodySmall"
              sx={styles.onHover}
            >
              {[toTriggerLabel(row.trigger), row.eval_run_id ? `run #${row.eval_run_id}` : '']
                .filter(Boolean)
                .join(' · ')}
            </Typography>
          </Box>
        ),
      },
      {
        key: 'actions',
        label: '',
        flex: 0.4,
        render: row => (
          <Box sx={styles.rowMenu}>
            <MonitoringRowActions
              row={row}
              canManage={canManage}
              isRunning={isRunning}
              monitoringEnabled={monitoringEnabled}
              onRunNow={handleRunOne}
              onEdit={onEdit}
              onRemove={handleRemove}
              onAnalyze={setAnalyzed}
            />
          </Box>
        ),
      },
    ],
    [
      canManage,
      canOpenRow,
      handleRemove,
      handleRunOne,
      isRunning,
      monitoringEnabled,
      onEdit,
      opened,
      styles,
      toggleRow,
    ],
  );

  const tableRows = useMemo(() => shown.map(row => ({ ...row, key: row.application_id })), [shown]);
  // The opened row's steps: the step for its status and Run now as buttons (project admins only, as the row
  // menu), Open run and Open agent as links on the right, as «Open run» of Analytics' opened run
  const navigate = useNavigate();
  const openRowActions = useCallback(
    row => {
      const runReason = runOneDisabledReason({ state: row.state, isRunning, monitoringEnabled });
      let main = null;
      if (row.status === 'failed' && canManage) {
        let reason = '';
        if (!monitoringEnabled) reason = MONITORING_DISABLED_MESSAGE;
        else if (!row.item_id) reason = 'Available once the agent has a monitoring result.';
        main = { label: 'Analyze', icon: <SparkleIcon />, onClick: () => setAnalyzed(row), reason };
      } else if (row.reason_code === 'OAUTH_REQUIRED') {
        main = {
          label: 'Sign in',
          icon: (
            <LockSimple
              fill="currentColor"
              sx={{ fontSize: '1rem' }}
            />
          ),
          onClick: () => navigate(agentUrl(row.application_id)),
        };
      } else if (row.reason_code === 'NO_TRAFFIC' && canManage) {
        main = {
          label: 'Settings',
          icon: <GearIcon sx={{ fontSize: '1rem' }} />,
          onClick: () => onEdit(row.application_id),
        };
      }
      return [
        main && { ...main, main: true },
        canManage && {
          label: 'Run now',
          icon: (
            <PlayIcon
              fill="currentColor"
              sx={{ fontSize: '1rem' }}
            />
          ),
          onClick: () => handleRunOne(row.application_id),
          reason: runReason,
        },
      ].filter(Boolean);
    },
    [canManage, handleRunOne, isRunning, monitoringEnabled, navigate, onEdit],
  );
  // The opened row unfolds as Analytics' opened run (AnalyticsCardTable, AnalyticsRunBox): the row lit as selected, a
  // band across the table on the darker ground, facts in a line with the links on the right: one look with the
  // rest of the app
  const renderExpanded = useCallback(
    row =>
      opened[row.application_id] &&
      row.status !== 'passed' && (
        <Box
          key={`${row.application_id}:open`}
          sx={styles.openBox}
          data-testid="quality-monitoring-opened"
        >
          <Box sx={styles.openLine}>
            <Box sx={styles.openFact}>
              <Box
                component="span"
                sx={styles.factName}
              >
                What happened
              </Box>
              <Box
                component="span"
                sx={styles.factValue}
              >
                {row.status === 'not_evaluated'
                  ? row.reason_detail
                  : `${formatScore(row.headline_score)} in the last run, ${formatDelta(row.trend?.delta)} since the previous ${toModeLabel(row).split(' · ')[0].toLowerCase()} run · coverage ${formatPercent(row.coverage)}.`}
              </Box>
            </Box>
            <Box sx={styles.openLinks}>
              {row.status === 'warning' && row.eval_run_id && (
                <Link
                  component={AppLink}
                  to={runUrl(row.application_id, row.eval_run_id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={styles.openLink}
                >
                  Open run
                  <OpenInNewIcon />
                </Link>
              )}
              <Link
                component={AppLink}
                to={evaluateUrl(row.application_id)}
                target="_blank"
                rel="noopener noreferrer"
                sx={styles.openLink}
              >
                Open agent
                <OpenInNewIcon />
              </Link>
            </Box>
          </Box>
          <Box sx={styles.openLine}>
            <Box sx={styles.openFact}>
              <Box
                component="span"
                sx={styles.factName}
              >
                Next step
              </Box>
              <Box
                component="span"
                sx={styles.factValue}
              >
                {nextStep(row)}
              </Box>
            </Box>
            <Box sx={styles.openActions}>
              {openRowActions(row).map(action => (
                <Tooltip
                  key={action.label}
                  title={action.reason || ''}
                  placement="bottom"
                >
                  <Box component="span">
                    <BaseBtn
                      variant={action.main ? BUTTON_VARIANTS.elitea : BUTTON_VARIANTS.secondary}
                      color={action.main ? BUTTON_COLORS.primary : BUTTON_COLORS.secondary}
                      onClick={action.onClick}
                      disabled={Boolean(action.reason)}
                      startIcon={action.icon}
                    >
                      {action.label}
                    </BaseBtn>
                  </Box>
                </Tooltip>
              ))}
            </Box>
          </Box>
        </Box>
      ),
    [opened, styles, openRowActions],
  );

  const average = allAverages.score == null ? '—' : allAverages.score.toFixed(1);
  const averageDelta = allAverages.delta == null ? '' : formatDelta(Number(allAverages.delta.toFixed(1)));
  const lastResult = rows.reduce((last, row) => (row.finished_at > last ? row.finished_at : last), '');

  let emptyText = 'No agents are monitored in this project.';
  if (hasFilters) emptyText = 'No monitored agents match the filters.';
  else if (canManage) emptyText = 'Add agents to start monitoring.';

  const analysable = rows.filter(row => row.item_id).length;
  const runAllReason = runAllDisabledReason({ monitored, isRunning, monitoringEnabled });
  let analyzeReason = '';
  if (!monitoringEnabled) analyzeReason = MONITORING_DISABLED_MESSAGE;
  else if (!analysable) analyzeReason = 'Available once a listed agent has a monitoring result.';
  const headerActions = (
    <Box sx={styles.actions}>
      <Tooltip
        title={monitoringEnabled ? '' : MONITORING_DISABLED_MESSAGE}
        placement="bottom"
      >
        <Box component="span">
          <BaseBtn
            variant={BUTTON_VARIANTS.elitea}
            color={BUTTON_COLORS.primary}
            onClick={() => setPicker(undefined)}
            disabled={!monitoringEnabled}
            data-testid="quality-monitoring-manage"
          >
            Manage agents
          </BaseBtn>
        </Box>
      </Tooltip>
      <Tooltip
        title={runAllReason || 'Run every monitored agent now'}
        placement="bottom"
      >
        <Box component="span">
          <BaseBtn
            variant={BUTTON_VARIANTS.elitea}
            color={BUTTON_COLORS.secondary}
            onClick={handleRunAll}
            disabled={Boolean(runAllReason)}
            data-testid="quality-monitoring-run-all"
            startIcon={
              <PlayIcon
                fill="currentColor"
                sx={{ fontSize: '1rem' }}
              />
            }
          >
            Run all
          </BaseBtn>
        </Box>
      </Tooltip>
      <Tooltip
        title={analyzeReason || 'Analyze with AI'}
        placement="bottom"
      >
        <Box component="span">
          <BaseBtn
            variant={BUTTON_VARIANTS.elitea}
            color={BUTTON_COLORS.secondary}
            onClick={() => setIsAnalyzingAll(true)}
            disabled={Boolean(analyzeReason)}
            data-testid="quality-monitoring-analyze"
            startIcon={<SparkleIcon />}
          >
            {hasFilters ? `Analyze ${analysable}` : 'Analyze all'}
          </BaseBtn>
        </Box>
      </Tooltip>
    </Box>
  );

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
      <Box
        sx={styles.card}
        data-testid="quality-monitoring-summary"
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
              {view ? (tiles?.passed ?? 0) : '—'}
              <Box
                component="span"
                sx={styles.suffix}
              >
                {view
                  ? `of ${monitored} · ${monitored ? Math.round((100 * (tiles?.passed ?? 0)) / monitored) : 0}%`
                  : ''}
              </Box>
            </Typography>
          </Box>
          <Tooltip
            title={`Mean of the latest scores of the ${allAverages.scored} scored agents, 0–100; the change is the mean of each agent's change since its previous run of the same mode. ${allAverages.lower} of ${allAverages.changed} scored lower.`}
            placement="top"
          >
            <Box tabIndex={0}>
              <Typography
                variant="labelSmall"
                sx={tileLabelSx}
                data-role="tile-label"
              >
                Average score
              </Typography>
              <Typography sx={styles.value}>
                {view ? average : '—'}
                <Box
                  component="span"
                  sx={[
                    styles.suffix,
                    allAverages.delta < 0 && styles.down,
                    allAverages.delta > 0 && styles.up,
                  ]}
                >
                  {view ? averageDelta : ''}
                </Box>
              </Typography>
            </Box>
          </Tooltip>
          <Box sx={styles.barColumn}>
            <Typography
              variant="bodySmall"
              sx={styles.asOf}
            >
              {lastResult ? `Last result ${formatRunTimestamp(lastResult, 'MMM d')}` : ''}
            </Typography>
            <QualityPartsBar
              parts={parts}
              selected={filters.status || null}
              onSelect={handlePart}
              testId="quality-monitoring-parts"
            />
          </Box>
        </Box>
      </Box>
      <QualityNeedsChips
        items={needs}
        selected={need}
        onToggle={handleNeed}
        testId="quality-monitoring-needs"
      />
      <AnalyticsBreakdownTable
        title={title}
        titleAction={
          <Box sx={styles.filters}>
            <StyledSearchInput
              search={filters.search}
              onChangeSearch={event => handleFilters({ ...filters, search: event.target.value })}
              placeholder="Search agents"
              sx={FILTER_SEARCH_SX}
              testId="quality-monitoring-search"
            />
            {FILTER_SELECTS.map(select => (
              <QualityFilterSelect
                key={select.key}
                name={select.name}
                value={filters[select.key]}
                options={select.options}
                onChange={value => handleFilters({ ...filters, [select.key]: value })}
                testId={`quality-monitoring-${select.key}-filter`}
              />
            ))}
            {hasFilters && (
              <BaseBtn
                variant={BUTTON_VARIANTS.tertiary}
                onClick={handleClearFilters}
                data-testid="quality-monitoring-clear-filters"
              >
                Clear
              </BaseBtn>
            )}
          </Box>
        }
        columns={columns}
        rows={tableRows}
        renderExpanded={renderExpanded}
        onRowClick={handleRowClick}
        canOpenRow={canOpenRow}
        loading={isLoading}
        emptyText={emptyText}
        testId="quality-monitoring-table"
        fullHeight
        footer={
          <TablePagination
            component="div"
            count={rows.length}
            page={rows.length ? Math.min(page, Math.ceil(rows.length / rowsPerPage) - 1) : 0}
            rowsPerPage={rowsPerPage}
            rowsPerPageOptions={ROWS_PER_PAGE_OPTIONS}
            onPageChange={(_, next) => setPage(next)}
            onRowsPerPageChange={event => {
              setRowsPerPage(parseInt(event.target.value, 10));
              setPage(0);
            }}
            sx={styles.pagination}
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
      {actionsSlot && canManage && <>{createPortal(headerActions, actionsSlot)}</>}
    </Box>
  );
});

QualityMonitoring.displayName = 'QualityMonitoring';

/** @type {MuiSx} */
const qualityMonitoringStyles = () => ({
  root: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    // the opened row lit as MUI lights a selected table row, as Analytics' opened run
    '& [data-testid="quality-monitoring-table-row"]:has(+ [data-testid="quality-monitoring-opened"])': {
      backgroundColor: alpha(palette.primary.main, palette.action.selectedOpacity),
    },
  }),
  // ConceptCard's ground, without its title row
  card: ({ palette }) => ({
    padding: '1rem',
    borderRadius: '0.5rem',
    backgroundColor: palette.background.surface.interactive.default,
  }),
  actions: { display: 'flex', gap: '0.75rem' },
  // the team's filters on the title's line, as the other two tables: narrower selects, the search takes the rest
  filters: {
    flex: '1 1 auto',
    display: 'flex',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: '1rem',
    // a little more than the other tabs: with the shared space this bar stood 1 px closer to the headers than Analytics'
    marginBottom: `calc(${TABLE_BAR_SPACE} + 0.0625rem)`,
  },
  summary: {
    display: 'grid',
    gridTemplateColumns: 'auto auto minmax(0, 1fr)',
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
  down: ({ palette }) => ({ color: palette.text.errorStrong }),
  up: ({ palette }) => ({ color: palette.text.success }),
  barColumn: { display: 'flex', flexDirection: 'column', gap: '0.5rem', minWidth: 0 },
  asOf: ({ palette }) => ({
    alignSelf: 'flex-end',
    minHeight: '1rem',
    color: palette.text.metrics || palette.text.disabled,
    visibility: 'hidden',
    '[data-testid="quality-monitoring-summary"]:hover &, [data-testid="quality-monitoring-summary"]:focus-within &':
      {
        visibility: 'visible',
      },
  }),
  nameCell: { display: 'flex', alignItems: 'flex-start', gap: '0.25rem', minWidth: 0 },
  // a 28 px button centred on the row's first 16 px line, without making the row taller
  toggle: { flexShrink: 0, marginBlock: '-0.375rem' },
  rowMenu: { marginBlock: '-0.375rem' },
  togglePlace: { width: '1.75rem', flexShrink: 0 },
  // the team's score cell draws its number 14 px on a 24 px line; in the table every value is 12 px on 16 px
  scoreCell: { '& .MuiTypography-root': { fontSize: '0.75rem', lineHeight: '1rem' } },
  twoLines: { display: 'flex', flexDirection: 'column', gap: '0.125rem', minWidth: 0 },
  name: ({ palette }) => ({
    color: palette.text.secondary,
    lineHeight: '1rem',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  }),
  second: ({ palette }) => ({ color: palette.text.metrics || palette.text.disabled }),
  // the row's extra words: their line is kept at rest, so the row does not grow on hover
  onHover: ({ palette }) => ({
    color: palette.text.metrics || palette.text.disabled,
    visibility: 'hidden',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    '[data-testid="quality-monitoring-table-row"]:hover &, [data-testid="quality-monitoring-table-row"]:focus-within &':
      { visibility: 'visible' },
  }),
  cellText: ({ palette }) => ({ color: palette.text.secondary }),
  cellLink: ({ palette }) => ({ color: palette.text.secondary, fontSize: '0.75rem', lineHeight: '1rem' }),
  // Analytics' opened run box (analyticsLists.styles box, AnalyticsRunBox facts and «Open run»)
  openBox: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
    padding: '0.75rem',
    backgroundColor: palette.background.surface?.secondary || 'transparent',
    borderBottom: `0.0625rem solid ${palette.border.default}`,
    whiteSpace: 'normal',
  }),
  openLine: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' },
  openFact: { fontSize: '0.75rem', lineHeight: '1rem', minWidth: 0 },
  factName: ({ palette }) => ({
    color: palette.text.metrics || palette.text.disabled,
    marginRight: '0.375rem',
  }),
  factValue: ({ palette }) => ({ color: palette.text.secondary, fontWeight: 500 }),
  openLinks: { display: 'flex', gap: '1rem', flexShrink: 0 },
  openLink: ({ palette }) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.25rem',
    fontSize: '0.75rem',
    textDecoration: 'none',
    color: palette.primary.main,
    '& svg': { width: '0.875rem', height: '0.875rem', color: palette.icon.default },
  }),
  openActions: { display: 'flex', gap: '0.5rem', flexShrink: 0 },
  pagination: ({ palette }) => ({
    color: palette.text.secondary,
    '& .MuiTablePagination-selectIcon': { color: palette.text.secondary },
  }),
});

export default QualityMonitoring;
