import { memo, useCallback, useMemo, useState } from 'react';

import { Link as RouterLink, useLocation, useNavigate, useParams } from 'react-router-dom';

import { Box, Link, Tooltip, Typography } from '@mui/material';

import { RunHistoryContainer, RunStatusCell, SCHEDULE_RUN_COLUMNS } from '@/[fsd]/entities/run-history';
import { useGetRunHistoryFacetsQuery } from '@/[fsd]/entities/run-history/api/runHistoryApi';
import { RUN_HISTORY_LAYOUTS } from '@/[fsd]/entities/run-history/lib/constants/runHistory.constants';
import {
  TRIGGER_KIND,
  buildOwnerViewModeParams,
  buildScheduleFormLink,
  useAllEntitySchedules,
} from '@/[fsd]/entities/schedule';
import { ChatMessageList } from '@/[fsd]/features/chat';
import { useRunHistoryDecision } from '@/[fsd]/features/schedule';
import { DrawerPageHeader } from '@/[fsd]/features/settings';
import { useComplexityAccess, useRunComplexityColumn } from '@/[fsd]/features/settings/ui/complexity';
import { ToolkitsHelpers } from '@/[fsd]/features/toolkits';
import { NavigationConstants } from '@/[fsd]/shared/lib/constants';
import { NavigationHelpers } from '@/[fsd]/shared/lib/helpers';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import Breadcrumbs from '@/[fsd]/shared/ui/breadcrumbs';
import { useApplicationDetailsQuery } from '@/api/applications';
import { SearchParams } from '@/common/constants';
import { getEnvVar } from '@/utils/env';

import {
  API_RUNS_RETENTION_KEY,
  API_RUNS_RETENTION_TITLE,
  RECORD_API_RUNS_KEY,
} from '../lib/constants/runHistoryFilters.constants';
import { apiRunsRetentionHint, showsApiRuns } from '../lib/helpers';
import { useRunHistoryFilters } from '../lib/hooks/useRunHistoryFilters.hooks';
import RunHistoryFilters from './RunHistoryFilters';

const DEFAULT_TAB = 'all';
const SCHEDULE_ALWAYS_SHOWN = ['schedule'];

// The mockup draws the schedule name in the bright text tone, underlined, not in the link blue
const scheduleLinkSx = ({ palette }) => ({
  color: palette.text.secondary,
  '&:hover': { color: palette.text.secondary },
});

const RunHistoryPage = memo(props => {
  const { source, detailRoute, analyticsRoute, eventColumnLabel, decorateRow, scheduleEntityType } = props;
  const { tab, agentId } = useParams();
  const navigate = useNavigate();
  const { search } = useLocation();
  const projectId = useSelectedProjectId();
  const styles = runHistoryPageStyles();

  const { data } = useApplicationDetailsQuery(
    { projectId, applicationId: agentId },
    { skip: !projectId || !agentId },
  );
  const { data: facets } = useGetRunHistoryFacetsQuery(
    { projectId, entityId: agentId },
    { skip: !projectId || !agentId, refetchOnMountOrArgChange: true },
  );
  // The table names a version from the live ones only: a deleted version shows "-" there
  const versions = useMemo(() => data?.versions ?? [], [data?.versions]);
  // The filter also offers the versions that have runs but are gone (AC-9). A deleted version keeps no name, so it
  // shows by its id
  const versionFilterOptions = useMemo(() => {
    const gone = (facets?.versions ?? [])
      .filter(version => version.deleted && !versions.some(item => item.id === version.id))
      .map(version => ({ id: version.id, name: `${version.name ?? `Version ${version.id}`} (deleted)` }));
    return [...versions, ...gone];
  }, [versions, facets?.versions]);

  // The caller's schedules of this agent or pipeline fill the filter and decide which names link
  const { rows: cronSchedules } = useAllEntitySchedules({
    entityType: scheduleEntityType,
    entityId: agentId,
    triggerKind: TRIGGER_KIND.cron,
    skip: !scheduleEntityType,
  });
  const { rows: webhooks } = useAllEntitySchedules({
    entityType: scheduleEntityType,
    entityId: agentId,
    triggerKind: TRIGGER_KIND.webhook,
    skip: !scheduleEntityType,
  });
  const schedules = useMemo(() => [...cronSchedules, ...webhooks], [cronSchedules, webhooks]);
  const [loadedRows, setLoadedRows] = useState([]);
  const toolNames = useMemo(
    () => [...new Set(loadedRows.flatMap(row => row.tool_names ?? []))],
    [loadedRows],
  );
  // The open row decides who may approve its waiting run: the container reports it
  const [openRow, setOpenRow] = useState(null);
  const { onHitlResume, hitlNote } = useRunHistoryDecision({ row: openRow });
  const complexityColumn = useRunComplexityColumn({ entityId: agentId, rows: loadedRows });
  const { isKnown: complexityAccessKnown, isAllowed: complexityAllowed } = useComplexityAccess();
  // Read from the page config, so a change in the admin shows after a reload
  const apiRunsRecorded = getEnvVar(RECORD_API_RUNS_KEY, false) === true;
  const retentionDays = Number(getEnvVar(API_RUNS_RETENTION_KEY, 0)) || 0;
  const filters = useRunHistoryFilters({
    schedules,
    versions: versionFilterOptions,
    toolNames,
    // A role without the complexity permission ignores a ?complexity= link filter (#7784)
    complexityEnabled: complexityAllowed,
    apiRunsRecorded,
  });
  const [runOpen, setRunOpen] = useState(false);
  const scheduleColumns = useMemo(() => {
    if (!scheduleEntityType) return [];
    const kindById = new Map(schedules.map(schedule => [schedule.id, schedule.trigger_kind]));
    const [scheduleColumn, ...rest] = SCHEDULE_RUN_COLUMNS;
    const renderSchedule = row => {
      const name = scheduleColumn.render(row);
      const scheduleId = row.schedule_run?.schedule_id;
      // A schedule the caller cannot open stays plain text, so no link leads to a dead page
      if (!kindById.has(scheduleId)) return name;
      return (
        // The theme link, so the name reads well in dark and light
        <Link
          component={RouterLink}
          to={{
            pathname: buildScheduleFormLink({
              entityType: scheduleEntityType,
              entityId: agentId,
              tab,
              scheduleId,
              kind: kindById.get(scheduleId),
            }),
            // Without the owner view mode the editor falls back to the public mode and fails to load
            search: `?${buildOwnerViewModeParams()}`,
          }}
          onClick={event => event.stopPropagation()}
          variant="bodyMedium"
          underline="always"
          sx={scheduleLinkSx}
        >
          {name}
        </Link>
      );
    };
    const renderStatus = row => <RunStatusCell status={row.schedule_run?.status ?? row.run_status} />;
    return [
      // A cut schedule name shows in full on hover
      { ...scheduleColumn, render: renderSchedule, tooltip: row => row.schedule_run?.schedule_name ?? '' },
      ...rest.map(column => (column.id === 'status' ? { ...column, render: renderStatus } : column)),
    ];
  }, [scheduleEntityType, schedules, agentId, tab]);
  const extraColumns = useMemo(() => {
    const columns = complexityColumn ? [...scheduleColumns, complexityColumn] : scheduleColumns;
    return columns.length ? columns : undefined;
  }, [scheduleColumns, complexityColumn]);

  const handleRestoreConversation = useCallback(
    id => {
      const { VERSION_SEARCH_PARAM } = NavigationConstants;
      const params = new URLSearchParams(search);
      const version = params.get(VERSION_SEARCH_PARAM);
      params.delete(VERSION_SEARCH_PARAM);

      const query = params.toString();

      navigate(
        NavigationHelpers.buildRoute(version ? `${detailRoute}/:version` : detailRoute, {
          tab: tab ?? DEFAULT_TAB,
          agentId,
          version,
        }) + (query ? `?${query}` : ''),
        { state: { restoredConversationID: id } },
      );
    },
    [navigate, tab, agentId, detailRoute, search],
  );

  // The run travels as `history_run_id`, so the Run History breadcrumb (which forwards the search)
  // brings the user back with the same record selected
  const handleOpenAnalytics = useCallback(
    id => {
      const params = new URLSearchParams(search);
      params.delete(SearchParams.UsageRunId);
      params.set(SearchParams.HistoryRunId, String(id));

      navigate(
        `${NavigationHelpers.buildRoute(analyticsRoute, { tab: tab ?? DEFAULT_TAB, agentId })}?${params.toString()}`,
      );
    },
    [navigate, tab, agentId, analyticsRoute, search],
  );

  return (
    <Box sx={styles.wrapper}>
      <DrawerPageHeader
        showBorder
        title={<Breadcrumbs />}
      />
      <Box sx={styles.content}>
        {!runOpen && (
          <RunHistoryFilters
            // Complexity filter only while its column is on
            filterKeys={(RUN_HISTORY_LAYOUTS[scheduleEntityType]?.filters ?? []).filter(
              key => key !== 'complexity' || Boolean(complexityColumn),
            )}
            values={filters.values}
            options={filters.options}
            handlers={filters.handlers}
            hasFilters={filters.hasFilters}
            onClear={filters.onClear}
            keepEmptyKeys={SCHEDULE_ALWAYS_SHOWN}
          />
        )}
        {/* Retention deletes runs recorded earlier even while recording is off, so the line doesn't depend on it;
            a filter that can't list API or MCP runs (a schedule, or Chat only) has nothing it applies to */}
        {!runOpen && retentionDays > 0 && showsApiRuns(filters.queryParams) && (
          <Tooltip
            title={API_RUNS_RETENTION_TITLE}
            placement="bottom-start"
          >
            <Typography
              variant="bodySmall"
              sx={styles.retentionHint}
              data-testid="run-history-retention-hint"
            >
              {apiRunsRetentionHint(retentionDays)}
            </Typography>
          </Tooltip>
        )}
        {/* Mounted once settings and permissions are known: a list that mounts earlier would fetch without
            the ?complexity= filter and again with it */}
        {complexityAccessKnown && (
          <RunHistoryContainer
            // A new filter restarts paging at page 1
            key={JSON.stringify(filters.queryParams)}
            entityId={agentId}
            source={source}
            versions={versions}
            handleRestoreConversation={handleRestoreConversation}
            handleOpenAnalytics={analyticsRoute ? handleOpenAnalytics : undefined}
            ChatMessageListComponent={ChatMessageList}
            prettifyConversation={ToolkitsHelpers.prettifyToolkitConversation}
            eventColumnLabel={eventColumnLabel}
            decorateRow={decorateRow}
            extraColumns={extraColumns}
            onRowsChange={setLoadedRows}
            queryParams={filters.queryParams}
            shareOpensHistoryTab
            openInPlace
            onRunOpenChange={setRunOpen}
            onSelectedRunChange={setOpenRow}
            onHitlResume={onHitlResume}
            hitlNote={hitlNote}
          />
        )}
      </Box>
    </Box>
  );
});

RunHistoryPage.displayName = 'RunHistoryPage';

/** @type {MuiSx} */
const runHistoryPageStyles = () => ({
  wrapper: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    overflow: 'hidden',
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minHeight: 0,
    padding: '1rem 1.5rem',
    gap: '1rem',
    overflow: 'hidden',
  },
  retentionHint: ({ palette }) => ({
    color: palette.text.secondary,
    padding: '0 0.5rem',
  }),
});

export default RunHistoryPage;
