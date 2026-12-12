// Settings › Analytics: eight concept tabs, period comparison, and sample-backed lists.
// Overview and Costs use the team queries; the six lists use the matching prototype snapshot.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useSelector, useStore } from 'react-redux';
import { useSearchParams } from 'react-router-dom';

import { Alert, Box, CircularProgress, FormControlLabel, Snackbar, Tooltip, Typography } from '@mui/material';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';

import { ANALYTICS_TOUR_TARGET_IDS } from '@/[fsd]/features/interactive-tours';
import {
  TAG_TYPE_ANALYTICS,
  analyticsApi,
  useAnalyticsCostsQuery,
  useProjectAnalyticsQuery,
  useProjectAnalyticsUsageQuery,
} from '@/[fsd]/features/settings/api/analyticsApi';
import {
  AnalyticCommonHelpers,
  AnalyticsExportHelpers,
  AnalyticsUrlStateHelpers,
} from '@/[fsd]/features/settings/lib/helpers';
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

import ConceptAgents from './ConceptAgents';
import ConceptCard from './ConceptCard';
import ConceptChats from './ConceptChats';
import ConceptCosts from './ConceptCosts';
import ConceptEntityCard from './ConceptEntityCard';
import ConceptHealth from './ConceptHealth';
import ConceptOverview from './ConceptOverview';
import ConceptPeople from './ConceptPeople';
import ConceptRunAnalytics from './ConceptRunAnalytics';
import ConceptSkills from './ConceptSkills';
import ConceptTableModal from './ConceptTableModal';
import ConceptTools from './ConceptTools';
import { ABOUT, CUSTOM, PRESETS } from './analytics.constants';
import { daysLabel, presetRange, previousRange, rangeDays, rangeLabel, toPeriod } from './analytics.helpers';
import { emptyPeriod, listPeriod } from './analyticsLists.helpers';
import { ListStateContext } from './analyticsLists.state';
import { buildTable } from './analyticsTables.helpers';

const { ANALYTICS_TAB_IDS: TAB } = AnalyticsTabConstants;

// Tabs whose rows open a card (level 2)
const CARD_TABS = [TAB.agents, TAB.skills, TAB.tools, TAB.chats, 'people'];
const PRESET_VALUES = PRESETS.map(({ value }) => value).filter(value => value !== CUSTOM);

const TABS = [
  { id: TAB.overview, label: 'Overview' },
  { id: TAB.costs, label: 'Costs' },
  { id: TAB.agents, label: 'Agents & Pipelines' },
  { id: TAB.skills, label: 'Skills' },
  { id: TAB.tools, label: 'Tools' },
  { id: TAB.chats, label: 'Chats' },
  { id: 'people', label: 'Users' },
  { id: TAB.health, label: 'Health' },
];

// The three answers of one period, as one object; the last one stays on screen while the next loads
const usePeriod = (projectId, range, skip) => {
  const params = useMemo(
    () => ({
      projectId,
      dateFrom: AnalyticCommonHelpers.toValidISOString(range.from),
      dateTo: AnalyticCommonHelpers.toValidISOString(range.to),
    }),
    [projectId, range],
  );
  const options = { skip: skip || !projectId };
  const core = useProjectAnalyticsQuery(params, options);
  const usage = useProjectAnalyticsUsageQuery(params, options);
  const costs = useAnalyticsCostsQuery(params, options);
  const answers = [core, usage, costs];
  const isFetching = answers.some(answer => answer.isFetching);

  const [period, setPeriod] = useState(null);
  useEffect(() => {
    if (isFetching) return;
    setPeriod(
      toPeriod({ core: core.currentData, usage: usage.currentData, costs: costs.currentData, range }),
    );
  }, [isFetching, core.currentData, usage.currentData, costs.currentData, range]);

  return { period, core: core.data, isFetching, isError: answers.some(answer => answer.isError) };
};

const ConceptAnalytics = memo(props => {
  // The story's: today of the sample data and the unit Costs opens with
  const { now, initialUnit = 'cost' } = props;

  const styles = conceptAnalyticsStyles();

  const projectId = useSelectedProjectId();
  const projectName = useSelectedProjectName();
  const store = useStore();
  const personalProjectId = useSelector(state => state.user?.personal_project_id);
  const isPersonalProject = Boolean(projectId && projectId === personalProjectId);
  const { checkPermission } = useCheckPermission();
  const canViewSkills = checkPermission(PERMISSIONS.skills.list);
  const tabs = useMemo(() => TABS.filter(({ id }) => id !== TAB.skills || canViewSkills), [canViewSkills]);

  const [searchParams, setSearchParams] = useSearchParams();
  const [initialView] = useState(() => {
    const view = AnalyticsUrlStateHelpers.readAnalyticsView(searchParams, {
      presetValues: PRESET_VALUES,
      customPreset: CUSTOM,
      defaultTab: TAB.overview,
    });
    return view.preset === CUSTOM ? view : { ...view, ...presetRange(view.preset, now) };
  });

  const [preset, setPreset] = useState(initialView.preset);
  // Custom keeps the last preset snapshot, exactly as the prototype's pKey().
  const [lastPreset, setLastPreset] = useState(initialView.preset === CUSTOM ? 30 : initialView.preset || 1);
  const [dateFrom, setDateFrom] = useState(initialView.from);
  const [dateTo, setDateTo] = useState(initialView.to);
  const [fromOpen, setFromOpen] = useState(false);
  const [toOpen, setToOpen] = useState(false);
  const [range, setRange] = useState({ from: initialView.from, to: initialView.to });
  const [compare, setCompare] = useState(true);
  const [unit, setUnit] = useState(initialUnit);
  const [tableId, setTableId] = useState(null);
  const [listState, setListState] = useState({});
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);

  const selectedTab = AnalyticsUrlStateHelpers.readAnalyticsTab(searchParams, TAB.overview);
  const activeTab = tabs.some(({ id }) => id === (selectedTab === TAB.users ? 'people' : selectedTab))
    ? selectedTab === TAB.users
      ? 'people'
      : selectedTab
    : TAB.overview;

  const listContext = useMemo(
    () => ({ tab: activeTab, values: listState, setValues: setListState }),
    [activeTab, listState],
  );

  const isRangeValid = !dateFrom || !dateTo || AnalyticCommonHelpers.isCompleteDateRange(dateFrom, dateTo);

  useEffect(() => {
    if (AnalyticCommonHelpers.isCompleteDateRange(dateFrom, dateTo)) setRange({ from: dateFrom, to: dateTo });
  }, [dateFrom, dateTo]);

  useEffect(() => {
    const next = AnalyticsUrlStateHelpers.writeAnalyticsView(searchParams, {
      tab: selectedTab,
      preset,
      from: range.from,
      to: range.to,
      customPreset: CUSTOM,
    });
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, selectedTab, preset, range]);

  const rangeBefore = useMemo(() => previousRange(range), [range]);
  const isConceptTab = activeTab === TAB.overview || activeTab === TAB.costs;

  const current = usePeriod(projectId, range, !isConceptTab);
  const before = usePeriod(projectId, rangeBefore, !isConceptTab);

  // The two periods of one range change on screen together: while a new range loads, the last pair stays
  const [pair, setPair] = useState(null);
  useEffect(() => {
    if (current.period?.range === range && before.period?.range === rangeBefore)
      setPair({ current: current.period, before: before.period });
  }, [current.period, before.period, range, rangeBefore]);

  const lists = useMemo(() => listPeriod(lastPreset), [lastPreset]);
  const hasBefore = isConceptTab ? Boolean(pair?.before.hasData) : lists.hasBefore;
  const days = isConceptTab ? rangeDays(range) : lastPreset;
  const isFetching = current.isFetching || before.isFetching;
  const isError = current.isError || before.isError;
  const shown = useMemo(
    () => pair && { current: pair.current, previous: compare && hasBefore ? pair.before : null },
    [pair, compare, hasBefore],
  );

  const dates = {
    dateFrom: AnalyticCommonHelpers.toValidISOString(range.from),
    dateTo: AnalyticCommonHelpers.toValidISOString(range.to),
  };

  const handlePreset = useCallback(
    (_, value) => {
      setPreset(value);
      setListState(previous =>
        Object.fromEntries(
          Object.entries(previous).map(([key, state]) => [key, key.endsWith(':page') ? 0 : state]),
        ),
      );
      if (value === CUSTOM) return;
      setLastPreset(value || 1);
      const { from, to } = presetRange(value, now);
      setDateFrom(from);
      setDateTo(to);
    },
    [now],
  );

  const openTab = useCallback(
    tab => {
      setSearchParams(previous => {
        const next = AnalyticsUrlStateHelpers.switchAnalyticsTab(
          previous,
          tab === TAB.users ? 'people' : tab,
        );
        next.delete('id');
        return next;
      });
    },
    [setSearchParams],
  );
  // a row of «Who drives the work» opens that user's card; the Users list when the user has no card in the period
  const openUser = useCallback(
    row => {
      const user = lists.current.people.find(person => person.n === row.name);
      setSearchParams(previous => {
        const next = AnalyticsUrlStateHelpers.switchAnalyticsTab(previous, 'people');
        if (user) next.set('id', String(user.id));
        else next.delete('id');
        return next;
      });
    },
    [setSearchParams, lists],
  );
  const handleTab = useCallback((_, tab) => openTab(tab), [openTab]);
  const handleCompare = useCallback((_, checked) => setCompare(checked), []);
  const closeTable = useCallback(() => setTableId(null), []);

  const handleRefresh = useCallback(
    () => store.dispatch(analyticsApi.util.invalidateTags([TAG_TYPE_ANALYTICS])),
    [store],
  );

  const handleExport = async () => {
    setExporting(true);
    try {
      const data = await AnalyticsExportHelpers.fetchAllAnalyticsData(
        store.dispatch,
        analyticsApi.endpoints,
        {
          projectId,
          ...dates,
          includeSkills: canViewSkills,
        },
      );
      const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
      const sheets = AnalyticsExportHelpers.buildAnalyticsSheets({
        ...data,
        meta: { projectName, ...dates, timeZone },
        isPersonalProject,
        includeSkills: canViewSkills,
      });
      await exportToExcel(AnalyticsExportHelpers.analyticsExportFileName({ projectName, ...dates }), sheets);
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  };

  const table =
    shown && tableId && buildTable(tableId, { ...shown, isTokens: unit === 'tokens', isPersonalProject });
  const listProps = {
    ...lists,
    compare: compare && lists.hasBefore,
    days: lastPreset,
    range: presetRange(lastPreset, now),
  };
  const selectedEntity = searchParams.get('id');
  // A card or another tab opens at its top: the address changes in place, so the scrolled area kept the list's position
  const contentRef = useRef(null);
  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
  }, [activeTab, selectedEntity]);
  const emptyList = Array.isArray(lists.current[activeTab]) && !lists.current[activeTab].length;

  // «Open run» in a card's run box: the run's own page in place of the Analytics page (dev: /usage/analytics_run_detail)
  if (selectedEntity && searchParams.get('page') === 'run' && searchParams.get('run'))
    return (
      <ListStateContext.Provider value={listContext}>
        <ConceptRunAnalytics
          tab={activeTab}
          id={selectedEntity}
          uuid={searchParams.get('run')}
          days={lastPreset}
        />
      </ListStateContext.Provider>
    );

  return (
    <DrawerPage data-tour={ANALYTICS_TOUR_TARGET_IDS.page}>
      <Box sx={styles.header}>
        <Typography
          variant="headingSmall"
          color="text.secondary"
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
              disabled={isFetching}
              aria-label="Refresh data"
              startIcon={
                isFetching ? (
                  <CircularProgress size="1rem" />
                ) : (
                  <Box
                    component={RefreshIcon}
                    sx={styles.icon}
                  />
                )
              }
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
          label="How these numbers are counted"
          title="How these numbers are counted"
          testIdPrefix="concept-analytics-about"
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
          arrayBtn={PRESETS}
          value={preset}
          onChange={handlePreset}
          disableTooltip
          aria-label="Period"
        />
        {preset === CUSTOM && (
          <Box sx={styles.datePickers}>
            <Box sx={[datePickerStyles.datePickerField, fromOpen && datePickerStyles.datePickerFieldActive]}>
              <Typography sx={datePickerStyles.datePickerLabel}>From:</Typography>
              <DateTimePicker
                value={dateFrom}
                onChange={setDateFrom}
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
                onChange={setDateTo}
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
              <span>Compare</span>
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
        {!isRangeValid && (
          <Typography
            variant="bodySmall"
            sx={styles.rangeError}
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
            {tabs.map(({ id, label }) => (
              <BaseTab
                key={id}
                value={id}
                label={label}
                data-testid={`concept-analytics-tab-${id}`}
                onClick={activeTab === id && selectedEntity ? () => openTab(id) : undefined}
              />
            ))}
          </BaseTabs>
        </Box>
        <Box
          ref={contentRef}
          sx={styles.contentArea}
        >
          <Box sx={styles.content}>
            {isConceptTab && isFetching && !shown && (
              <Box sx={styles.state}>
                <CircularProgress size={32} />
              </Box>
            )}
            {isConceptTab && isError && !isFetching && (
              <Typography
                variant="bodyMedium"
                sx={[styles.state, styles.emptyText]}
              >
                Failed to load analytics data.
              </Typography>
            )}
            {isConceptTab && shown && !isError && !hasBefore && (
              <Typography
                variant="bodySmall"
                sx={styles.noBefore}
              >
                {`No data for the previous ${daysLabel(rangeDays(shown.current.range))}: nothing to compare with.`}
              </Typography>
            )}
            {activeTab === TAB.overview && shown && !isError && (
              <ConceptOverview
                {...shown}
                onOpenTab={openTab}
                onOpenUser={openUser}
                onOpenTable={setTableId}
                canViewSkills={canViewSkills}
                isPersonalProject={isPersonalProject}
              />
            )}
            {activeTab === TAB.costs && shown && !isError && (
              <ConceptCosts
                {...shown}
                unit={unit}
                onUnitChange={setUnit}
                onOpenTable={setTableId}
                canViewSkills={canViewSkills}
              />
            )}
            {!isConceptTab && compare && !lists.hasBefore && (
              <Typography
                variant="bodySmall"
                sx={styles.noBefore}
              >
                {`No data for the previous ${daysLabel(lastPreset)}: nothing to compare with.`}
              </Typography>
            )}
            {emptyList && !selectedEntity && (
              <ConceptCard>
                <Typography variant="bodySmall">{`No ${tabs
                  .find(tab => tab.id === activeTab)
                  ?.label.replaceAll('& Pipelines', 'or pipelines')
                  .toLowerCase()} activity ${emptyPeriod(lastPreset, listProps.range)}.`}</Typography>
              </ConceptCard>
            )}
            <ListStateContext.Provider value={listContext}>
              {activeTab === TAB.agents && !selectedEntity && !emptyList && <ConceptAgents {...listProps} />}
              {activeTab === TAB.skills && !selectedEntity && !emptyList && <ConceptSkills {...listProps} />}
              {activeTab === TAB.tools && !selectedEntity && !emptyList && <ConceptTools {...listProps} />}
              {activeTab === TAB.chats && !selectedEntity && !emptyList && <ConceptChats {...listProps} />}
              {activeTab === 'people' && !selectedEntity && !emptyList && <ConceptPeople {...listProps} />}
              {activeTab === TAB.health && !selectedEntity && !emptyList && <ConceptHealth {...listProps} />}
              {selectedEntity && CARD_TABS.includes(activeTab) && (
                <ConceptEntityCard
                  key={`${activeTab}:${selectedEntity}`}
                  {...listProps}
                  tab={activeTab}
                  id={selectedEntity}
                />
              )}
            </ListStateContext.Provider>
          </Box>
        </Box>
      </Box>
      {table && (
        <ConceptTableModal
          key={tableId}
          table={table}
          rangeText={rangeLabel(shown.current.range)}
          onClose={closeTable}
        />
      )}
      <Snackbar
        open={exportError}
        autoHideDuration={8000}
        onClose={() => setExportError(false)}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert
          severity="error"
          variant="filled"
        >
          Unable to export Analytics data. Please try again.
        </Alert>
      </Snackbar>
    </DrawerPage>
  );
});

ConceptAnalytics.displayName = 'ConceptAnalytics';

// The frame is the team's (analyticsContainerStyles)
/** @type {MuiSx} */
const conceptAnalyticsStyles = () => ({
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
  refresh: { marginLeft: 'auto' },
  icon: { fontSize: '1rem' },
  filterBar: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '0.75rem 1rem',
    padding: '1rem 1.5rem',
    borderTop: `0.0625rem solid ${palette.border.default}`,
    backgroundColor: palette.background.default.tertiary,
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
    backgroundColor: palette.background.default.tertiary,
  }),
  contentArea: { flex: 1, overflow: 'auto', padding: '1.5rem', position: 'relative' },
  // The tab lays itself out by its own width: the menus beside it take 288 and 220 px, or less when folded
  content: { containerType: 'inline-size', containerName: 'analytics' },
  state: { display: 'flex', justifyContent: 'center', padding: '4rem' },
  emptyText: ({ palette }) => ({ color: palette.text.metrics || palette.text.disabled }),
  noBefore: ({ palette }) => ({
    display: 'block',
    marginBottom: '1rem',
    color: palette.text.metrics || palette.text.disabled,
  }),
});

export default ConceptAnalytics;
