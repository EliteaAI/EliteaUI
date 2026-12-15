// Settings › Analytics, the eight-tab page: the number with its change, one chart, the top five and «Show all».
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useSelector, useStore } from 'react-redux';

import { Alert, Box, CircularProgress, FormControlLabel, Snackbar, Tooltip, Typography } from '@mui/material';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';

import { ANALYTICS_TOUR_TARGET_IDS } from '@/[fsd]/features/interactive-tours';
import { TAG_TYPE_ANALYTICS, analyticsApi } from '@/[fsd]/features/settings/api/analyticsApi';
import { AnalyticsConstants } from '@/[fsd]/features/settings/lib/constants';
import {
  AnalyticCommonHelpers,
  AnalyticsExportHelpers,
  AnalyticsPeriodHelpers,
  AnalyticsTablesHelpers,
  AnalyticsUrlStateHelpers,
} from '@/[fsd]/features/settings/lib/helpers';
import { useAnalyticsAddressState, useAnalyticsPeriods } from '@/[fsd]/features/settings/lib/hooks';
import { DrawerPage } from '@/[fsd]/features/settings/ui/drawer-page';
import { AnalyticsTabConstants } from '@/[fsd]/shared/lib/constants';
import { useSelectedProjectId, useSelectedProjectName } from '@/[fsd]/shared/lib/hooks';
import { exportToExcel } from '@/[fsd]/shared/lib/utils';
import { Checkbox } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS, BaseBtn } from '@/[fsd]/shared/ui/button';
import {
  datePickerCommonProps,
  datePickerStyles,
  getDateFieldSlotProps,
} from '@/[fsd]/shared/ui/date-picker';
import { InfoPopover, infoPopoverTextSx } from '@/[fsd]/shared/ui/info-popover';
import TabGroupButton from '@/[fsd]/shared/ui/tab-group-button/TabGroupButton';
import { BaseTab, BaseTabs } from '@/[fsd]/shared/ui/tabs';
import DownloadIcon from '@/assets/download.svg?react';
import RefreshIcon from '@/assets/refresh-icon.svg?react';
import { PERMISSIONS } from '@/common/constants';
import useCheckPermission from '@/hooks/useCheckPermission';

import AnalyticsChatCard from './card/AnalyticsChatCard';
import AnalyticsEntityCard from './card/AnalyticsEntityCard';
import AnalyticsTableModal from './components/AnalyticsTableModal';
import AnalyticsCosts from './costs/AnalyticsCosts';
import AnalyticsAgents from './lists/AnalyticsAgents';
import AnalyticsChats from './lists/AnalyticsChats';
import AnalyticsHealth from './lists/AnalyticsHealth';
import AnalyticsSkills from './lists/AnalyticsSkills';
import AnalyticsTools from './lists/AnalyticsTools';
import AnalyticsUsers from './lists/AnalyticsUsers';
import AnalyticsOverview from './overview/AnalyticsOverview';

const { ANALYTICS_TAB_IDS: TAB } = AnalyticsTabConstants;
const { ABOUT, CUSTOM_PRESET, PRESETS_WITH_CUSTOM, PRESET_VALUES, TABS, UNITS } = AnalyticsConstants;
const { daysLabel, rangeDays, rangeLabel } = AnalyticsPeriodHelpers;

// The six tabs that list rows; each reads its own endpoints
const LIST_TABS = [
  { id: TAB.agents, Component: AnalyticsAgents },
  { id: TAB.skills, Component: AnalyticsSkills },
  { id: TAB.tools, Component: AnalyticsTools },
  { id: TAB.chats, Component: AnalyticsChats },
  { id: TAB.users, Component: AnalyticsUsers },
  { id: TAB.health, Component: AnalyticsHealth },
];

// The tabs whose rows open a card of their own
const CARD_TABS = [TAB.agents, TAB.skills, TAB.tools, TAB.users];

const AnalyticsPage = memo(() => {
  const projectId = useSelectedProjectId();
  const projectName = useSelectedProjectName();
  const store = useStore();
  const personalProjectId = useSelector(state => state.user?.personal_project_id);
  const { checkPermission } = useCheckPermission();
  const canViewSkills = checkPermission(PERMISSIONS.skills.list);
  const isPersonalProject = Boolean(projectId && personalProjectId && projectId === personalProjectId);

  const styles = analyticsPageStyles();

  const visibleTabs = useMemo(
    () => TABS.filter(({ id }) => id !== TAB.skills || canViewSkills),
    [canViewSkills],
  );
  const visibleTabIds = useMemo(() => visibleTabs.map(({ id }) => id), [visibleTabs]);

  const {
    searchParams,
    setSearchParams,
    activeTab,
    selectedTab,
    unit,
    entityId,
    openTab,
    openEntity,
    entityHref,
    closeHref,
    setUnit,
  } = useAnalyticsAddressState({ visibleTabIds });

  const [initialView] = useState(() =>
    AnalyticsUrlStateHelpers.readAnalyticsView(searchParams, {
      presetValues: PRESET_VALUES,
      customPreset: CUSTOM_PRESET,
      defaultTab: TAB.overview,
    }),
  );

  const [selectedPreset, setSelectedPreset] = useState(initialView.preset);
  const [dateFrom, setDateFrom] = useState(initialView.from);
  const [dateTo, setDateTo] = useState(initialView.to);
  const [fromOpen, setFromOpen] = useState(false);
  const [toOpen, setToOpen] = useState(false);
  const [committedRange, setCommittedRange] = useState(() => ({ from: dateFrom, to: dateTo }));
  const [compare, setCompare] = useState(true);
  const [tableId, setTableId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // A cleared field sets its date to null, which is a valid «no bound» state, not an invalid range
  const isDateRangeValid = useMemo(() => {
    const fromValid = dateFrom == null || AnalyticCommonHelpers.isValidDate(dateFrom);
    const toValid = dateTo == null || AnalyticCommonHelpers.isValidDate(dateTo);
    if (!fromValid || !toValid) return false;
    if (dateFrom == null || dateTo == null) return true;
    return dateFrom.getTime() <= dateTo.getTime();
  }, [dateFrom, dateTo]);

  // Commit only a complete range: a missing bound would reach the request and the backend would widen the window
  useEffect(() => {
    if (AnalyticCommonHelpers.isCompleteDateRange(dateFrom, dateTo))
      setCommittedRange({ from: dateFrom, to: dateTo });
  }, [dateFrom, dateTo]);

  useEffect(() => {
    const next = AnalyticsUrlStateHelpers.writeAnalyticsView(searchParams, {
      tab: selectedTab,
      preset: selectedPreset,
      from: committedRange.from,
      to: committedRange.to,
      customPreset: CUSTOM_PRESET,
    });
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, selectedTab, selectedPreset, committedRange]);

  // The period pair feeds the tiles of Overview and Costs, the daily charts and the team numbers of the list tabs,
  // and says whether there is a period before to compare with, which the page's Compare checkbox needs on every tab.
  // The answers are cached by their arguments: coming back to a tab costs nothing.
  const { pair, isFetching, isError } = useAnalyticsPeriods({
    projectId,
    range: committedRange,
  });

  const hasBefore = Boolean(pair?.before?.hasData);
  const days = rangeDays(committedRange);
  const shown = useMemo(
    () => pair && { current: pair.current, previous: compare && hasBefore ? pair.before : null },
    [pair, compare, hasBefore],
  );

  const dateFromISO = useMemo(
    () => AnalyticCommonHelpers.toValidISOString(committedRange.from),
    [committedRange.from],
  );
  const dateToISO = useMemo(
    () => AnalyticCommonHelpers.toValidISOString(committedRange.to),
    [committedRange.to],
  );

  const isCustomRange = selectedPreset === CUSTOM_PRESET;

  const handlePresetChange = useCallback((_, value) => {
    if (value === null) return;
    setSelectedPreset(value);
    if (value === CUSTOM_PRESET) return;
    const { from, to } = AnalyticCommonHelpers.getPresetRange(value);
    setDateFrom(from);
    setDateTo(to);
  }, []);

  const handleDateFromChange = useCallback(value => {
    setDateFrom(value);
    setSelectedPreset(CUSTOM_PRESET);
  }, []);

  const handleDateToChange = useCallback(value => {
    setDateTo(value);
    setSelectedPreset(CUSTOM_PRESET);
  }, []);

  const handleTab = useCallback((_, tab) => openTab(tab), [openTab]);
  const handleCompare = useCallback((_, checked) => setCompare(checked), []);
  const handleCloseTable = useCallback(() => setTableId(null), []);
  const handleCloseExportError = useCallback(() => setExportError(false), []);

  // A row of «Who drives the work» opens that user's card
  const handleOpenUser = useCallback(row => openEntity(TAB.users, row.userId), [openEntity]);

  // A row of a list opens its card; a row of «What fails most» says its own tab
  const rowHandlers = useMemo(
    () =>
      Object.fromEntries(
        LIST_TABS.map(({ id }) => [
          id,
          {
            onOpen: row => openEntity(row.tab ?? id, row.id),
            getHref: row => entityHref(row.tab ?? id, row.id),
          },
        ]),
      ),
    [openEntity, entityHref],
  );
  // A name in a card's table opens that row's own card
  const handleCardHref = useCallback(target => entityHref(target.tab, target.id), [entityHref]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    // A preset's boundaries are relative to «now»: a page left open past midnight recomputes its range (#6791)
    if (selectedPreset !== CUSTOM_PRESET) {
      const { from, to } = AnalyticCommonHelpers.getPresetRange(selectedPreset);
      setDateFrom(from);
      setDateTo(to);
    }
    store.dispatch(analyticsApi.util.invalidateTags([TAG_TYPE_ANALYTICS]));
  }, [store, selectedPreset]);

  useEffect(() => {
    if (refreshing && !isFetching) setRefreshing(false);
  }, [isFetching, refreshing]);

  const handleExport = useCallback(async () => {
    setExporting(true);
    setExportError(false);
    try {
      const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
      const meta = { projectName, dateFrom: dateFromISO, dateTo: dateToISO, timeZone };
      const data = await AnalyticsExportHelpers.fetchAllAnalyticsData(
        store.dispatch,
        analyticsApi.endpoints,
        {
          projectId,
          dateFrom: dateFromISO,
          dateTo: dateToISO,
          includeSkills: canViewSkills,
        },
      );
      const sheets = AnalyticsExportHelpers.buildAnalyticsSheets({
        ...data,
        meta,
        isPersonalProject,
        includeSkills: canViewSkills,
      });
      await exportToExcel(
        AnalyticsExportHelpers.analyticsExportFileName({
          projectName,
          dateFrom: dateFromISO,
          dateTo: dateToISO,
        }),
        sheets,
      );
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  }, [store, projectId, projectName, dateFromISO, dateToISO, isPersonalProject, canViewSkills]);

  const table = useMemo(
    () =>
      shown && tableId
        ? AnalyticsTablesHelpers.buildTable(tableId, {
            ...shown,
            isTokens: unit === UNITS.tokens,
            isPersonalProject,
          })
        : null,
    [shown, tableId, unit, isPersonalProject],
  );

  // A card or another tab opens at its top: the address changes in place, so the scrolled area kept its position
  const contentRef = useRef(null);
  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
  }, [activeTab, entityId]);

  return (
    <DrawerPage data-tour={ANALYTICS_TOUR_TARGET_IDS.page}>
      <Box sx={styles.header}>
        <Typography
          variant="headingSmall"
          color="text.secondary"
          data-testid="analytics-page-title"
        >
          Analytics
        </Typography>
        <Tooltip
          title="Refresh data"
          placement="top"
        >
          <Box
            component="span"
            sx={styles.refresh}
          >
            <BaseBtn
              variant={BUTTON_VARIANTS.secondary}
              color="secondary"
              onClick={handleRefresh}
              disabled={refreshing}
              aria-label="Refresh data"
              data-testid="analytics-refresh-button"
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
              disabled={exporting}
              aria-label="Export to Excel"
              data-testid="analytics-export-button"
              startIcon={exporting ? <CircularProgress size="1rem" /> : <DownloadIcon sx={styles.icon} />}
            />
          </Box>
        </Tooltip>
        <InfoPopover
          label="How these numbers are counted"
          title="How these numbers are counted"
          testIdPrefix="analytics-about"
          autoOpen={false}
        >
          {ABOUT.map(([term, text]) => (
            <Typography
              key={term}
              variant="bodySmall"
              sx={infoPopoverTextSx}
            >
              <strong>{term}.</strong> {text}
            </Typography>
          ))}
        </InfoPopover>
      </Box>
      <Box
        sx={styles.filterBar}
        data-tour={ANALYTICS_TOUR_TARGET_IDS.dateFilter}
      >
        <TabGroupButton
          exclusive
          disableTooltip
          arrayBtn={PRESETS_WITH_CUSTOM}
          value={selectedPreset}
          onChange={handlePresetChange}
          aria-label="Period"
        />
        {isCustomRange && (
          <Box sx={styles.datePickers}>
            <Box sx={[datePickerStyles.datePickerField, fromOpen && datePickerStyles.datePickerFieldActive]}>
              <Typography sx={datePickerStyles.datePickerLabel}>From:</Typography>
              <DateTimePicker
                value={dateFrom}
                onChange={handleDateFromChange}
                maxDateTime={dateTo}
                open={fromOpen}
                onOpen={() => setFromOpen(true)}
                onClose={() => setFromOpen(false)}
                ampm={false}
                format="dd/MM/yyyy HH:mm"
                {...datePickerCommonProps}
                slotProps={getDateFieldSlotProps('analytics-date-from-input')}
              />
            </Box>
            <Box sx={[datePickerStyles.datePickerField, toOpen && datePickerStyles.datePickerFieldActive]}>
              <Typography sx={datePickerStyles.datePickerLabel}>To:</Typography>
              <DateTimePicker
                value={dateTo}
                onChange={handleDateToChange}
                minDateTime={dateFrom}
                open={toOpen}
                onOpen={() => setToOpen(true)}
                onClose={() => setToOpen(false)}
                ampm={false}
                format="dd/MM/yyyy HH:mm"
                {...datePickerCommonProps}
                slotProps={getDateFieldSlotProps('analytics-date-to-input')}
              />
            </Box>
          </Box>
        )}
        {/* One word on the bar, the whole phrase on hover */}
        <FormControlLabel
          label={
            <Tooltip
              title={`Compare to previous ${daysLabel(days)}`}
              placement="top"
            >
              <Box component="span">Compare</Box>
            </Tooltip>
          }
          aria-label={`Compare to previous ${daysLabel(days)}`}
          disabled={!hasBefore}
          sx={styles.compare}
          control={
            <Checkbox.BaseCheckbox
              checked={compare && hasBefore}
              onChange={handleCompare}
              size="small"
              disabled={!hasBefore}
            />
          }
        />
        {!isDateRangeValid && (
          <Typography
            variant="bodySmall"
            sx={styles.rangeError}
            data-testid="analytics-date-range-error"
          >
            &quot;From&quot; date cannot be later than &quot;To&quot; date.
          </Typography>
        )}
      </Box>
      <Box
        sx={styles.tabSection}
        data-tour={ANALYTICS_TOUR_TARGET_IDS.tabSection}
      >
        <Box
          sx={styles.tabsContainer}
          data-tour={ANALYTICS_TOUR_TARGET_IDS.tabs}
        >
          <BaseTabs
            value={activeTab}
            onChange={handleTab}
            variant="scrollable"
            scrollButtons="auto"
          >
            {visibleTabs.map(({ id, label, testid }) => (
              <BaseTab
                key={id}
                value={id}
                label={label}
                data-testid={testid}
              />
            ))}
          </BaseTabs>
        </Box>
        <Box
          ref={contentRef}
          sx={styles.contentArea}
        >
          {/* The tab lays itself out by its own width: the menus beside it take 288 and 220 px, or less when folded */}
          <Box sx={styles.content}>
            {!shown && !isError && (
              <Box
                sx={styles.state}
                data-testid="analytics-loading-indicator"
              >
                <CircularProgress size={32} />
              </Box>
            )}
            {isError && !isFetching && (
              <Typography
                variant="bodyMedium"
                sx={[styles.state, styles.emptyText]}
              >
                Failed to load analytics data.
              </Typography>
            )}
            {shown && !isError && !hasBefore && (
              <Typography
                variant="bodySmall"
                sx={styles.noBefore}
              >
                {`No data for the previous ${daysLabel(rangeDays(shown.current.range))}: nothing to compare with.`}
              </Typography>
            )}
            {activeTab === TAB.overview && shown && !isError && (
              <AnalyticsOverview
                {...shown}
                onOpenTab={openTab}
                onOpenUser={handleOpenUser}
                onOpenTable={setTableId}
                canViewSkills={canViewSkills}
                isPersonalProject={isPersonalProject}
              />
            )}
            {activeTab === TAB.costs && shown && !isError && (
              <AnalyticsCosts
                {...shown}
                unit={unit}
                onUnitChange={setUnit}
                onOpenTable={setTableId}
                canViewSkills={canViewSkills}
              />
            )}
            {shown && !isError && activeTab === TAB.chats && entityId && (
              <AnalyticsChatCard
                key={entityId}
                projectId={projectId}
                range={committedRange}
                compare={compare && hasBefore}
                days={days}
                conversationUuid={entityId}
                backHref={closeHref}
                getHref={handleCardHref}
                isPersonalProject={isPersonalProject}
              />
            )}
            {shown && !isError && CARD_TABS.includes(activeTab) && entityId && (
              <AnalyticsEntityCard
                key={`${activeTab}:${entityId}`}
                tab={activeTab}
                id={entityId}
                projectId={projectId}
                range={committedRange}
                compare={compare && hasBefore}
                days={days}
                backHref={closeHref}
                getHref={handleCardHref}
              />
            )}
            {shown &&
              !isError &&
              LIST_TABS.filter(
                ({ id }) => id === activeTab && !(entityId && CARD_TABS.concat(TAB.chats).includes(id)),
              ).map(({ id, Component }) => (
                <Component
                  key={id}
                  projectId={projectId}
                  range={committedRange}
                  period={shown}
                  compare={compare && hasBefore}
                  days={days}
                  isPersonalProject={isPersonalProject}
                  getHref={rowHandlers[id].getHref}
                  onOpen={rowHandlers[id].onOpen}
                />
              ))}
          </Box>
        </Box>
      </Box>
      {table && (
        <AnalyticsTableModal
          key={tableId}
          table={table}
          rangeText={rangeLabel(shown.current.range)}
          onClose={handleCloseTable}
        />
      )}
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

AnalyticsPage.displayName = 'AnalyticsPage';

/** @type {MuiSx} */
const analyticsPageStyles = () => ({
  header: ({ palette }) => ({
    height: '3.8rem',
    minHeight: '3.8rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0 1.5rem',
    boxSizing: 'border-box',
    background: palette.background.default.tertiary,
  }),
  icon: { fontSize: '1rem' },
  refresh: { marginLeft: 'auto' },
  filterBar: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.75rem 1rem',
    padding: '1rem 1.5rem',
    borderTop: `0.0625rem solid ${palette.border.default}`,
    background: palette.background.default.tertiary,
  }),
  datePickers: { display: 'flex', gap: '0.5rem', alignItems: 'center' },
  compare: ({ palette }) => ({
    margin: '0 0 0 auto',
    gap: '0.25rem',
    '& .MuiFormControlLabel-label': {
      fontSize: '0.8125rem',
      color: palette.text.hint || palette.text.disabled,
    },
  }),
  rangeError: ({ palette }) => ({ color: palette.text.error, width: '100%' }),
  tabSection: { display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' },
  tabsContainer: ({ palette }) => ({
    padding: '0 1.5rem',
    borderBottom: `0.0625rem solid ${palette.border.default}`,
    background: palette.background.default.tertiary,
  }),
  contentArea: { flex: 1, overflow: 'auto', padding: '1.5rem', position: 'relative' },
  content: { containerType: 'inline-size', containerName: 'analytics' },
  state: { display: 'flex', justifyContent: 'center', padding: '4rem' },
  emptyText: ({ palette }) => ({ color: palette.text.metrics || palette.text.disabled }),
  noBefore: ({ palette }) => ({
    display: 'block',
    marginBottom: '1rem',
    color: palette.text.metrics || palette.text.disabled,
  }),
});

export default AnalyticsPage;
