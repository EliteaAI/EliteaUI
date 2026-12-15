import { memo, useMemo } from 'react';

import { useParams, useSearchParams } from 'react-router-dom';

import { RunHistoryApi } from '@/[fsd]/entities/run-history/api';
import {
  firstRootEntityReplyAt,
  formatRunTimestamp,
  isSkillChatRun,
  toRunISOString,
} from '@/[fsd]/entities/run-history/lib/helpers';
import {
  useAnalyticsComplexityDetailQuery,
  useAnalyticsRunDetailQuery,
  useAnalyticsUserDetailQuery,
} from '@/[fsd]/features/settings/api/analyticsApi';
import { AnalyticsCommonConstants, ComplexityConstants } from '@/[fsd]/features/settings/lib/constants';
import {
  AnalyticCommonHelpers,
  AnalyticsExportHelpers,
  AnalyticsRunHelpers,
} from '@/[fsd]/features/settings/lib/helpers';
import { ParticipantEntityConstants } from '@/[fsd]/shared/lib/constants';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import Breadcrumbs from '@/[fsd]/shared/ui/breadcrumbs';
import { useApplicationDetailsQuery } from '@/api/applications';
import { useGetPlatformSettingsQuery } from '@/api/platformSettings';
import { PERMISSIONS, SearchParams } from '@/common/constants';
import useCheckPermission from '@/hooks/useCheckPermission';

import RunAnalyticsView from './RunAnalyticsView';

const { ParticipantEntityTypes } = ParticipantEntityConstants;
const { RUN_SCOPE_TYPE, RUN_NO_DATA_MESSAGE } = AnalyticsCommonConstants;
const { RUN_ANALYTICS_SEARCH_PARAMS } = ComplexityConstants;

const NO_VERSION = '—';
// «Nov 18, 23:01», as the design's header line
const RUN_INFO_DATE_FORMAT = 'MMM d, HH:mm';

const readSingleParticipantVersionId = runDetails =>
  runDetails?.meta?.single_participant?.entity_settings?.version_id;

/**
 * Agent/Pipeline Run History → Analytics (#6816): one run, identified by `history_run_id`, or by `usage_run_id`
 * when opened from Analytics Recent Runs.
 */
const RunAnalyticsContainer = memo(props => {
  const {
    source,
    entityDetails: providedEntityDetails,
    entityLabel,
    breadcrumbs = <Breadcrumbs />,
    readRunVersionId = readSingleParticipantVersionId,
    rootEntity,
  } = props;
  const isEntityScoped = Boolean(rootEntity);

  const { agentId } = useParams();
  const [searchParams] = useSearchParams();
  const runId = searchParams.get(SearchParams.HistoryRunId);
  const usageRunId = searchParams.get(SearchParams.UsageRunId);
  const isUsageRunScoped = Boolean(usageRunId);
  const readsUsageTrace = isEntityScoped || isUsageRunScoped;
  const projectId = useSelectedProjectId();

  const { data: applicationDetails } = useApplicationDetailsQuery(
    { projectId, applicationId: agentId },
    { skip: Boolean(providedEntityDetails) || !projectId || !agentId },
  );
  const entityDetails = providedEntityDetails ?? applicationDetails;
  const { data: runDetails, isLoading: isRunLoading } = RunHistoryApi.useGetRunHistoryDetailsQuery(
    { projectId, conversationId: runId },
    { skip: !projectId || !runId },
  );

  // `history_run_id` is the numeric conversation id Run History selects by; analytics is keyed by its UUID
  const runScope = useMemo(
    () => AnalyticCommonHelpers.buildRunScope(RUN_SCOPE_TYPE.run, usageRunId || runDetails?.uuid, rootEntity),
    [usageRunId, runDetails?.uuid, rootEntity],
  );

  const usageQueryArgs = useMemo(() => ({ projectId, ...runScope?.queryArgs }), [projectId, runScope]);
  // The run's own trace gives the duration and the user of every run; the version and the date of a run opened from
  // its conversation still come from the conversation
  const skipUsageQueries = !projectId || !runScope;
  const {
    data: runDetail,
    isFetching: isRunDetailFetching,
    error: runDetailError,
  } = useAnalyticsRunDetailQuery(usageQueryArgs, { skip: skipUsageQueries });

  const isEntityChatRun = isSkillChatRun(runDetails, rootEntity);
  const isRunWithoutUsage = runDetailError?.status === 404;
  const isRunDetailUnavailable = readsUsageTrace && Boolean(runDetailError) && !isRunWithoutUsage;

  const isUsagePending = readsUsageTrace && isRunDetailFetching && !runDetail;

  // The version the run executed with, not the one currently open in the editor
  const { date, version, createdAt } = useMemo(() => {
    const usageVersionIds = readsUsageTrace ? runDetail?.root_entity_version_ids : undefined;
    const versionIds = usageVersionIds?.length ? usageVersionIds : [readRunVersionId(runDetails, rootEntity)];
    const runVersion = isRunDetailUnavailable
      ? 'unavailable'
      : AnalyticCommonHelpers.describeRunVersions(
          versionIds,
          entityDetails?.versions,
          readsUsageTrace ? runDetail?.root_entity_versions : undefined,
        );

    const chatRunStartedAt = runDetail?.started_at ?? firstRootEntityReplyAt(runDetails, rootEntity);
    const startedAt = isUsageRunScoped
      ? runDetail?.started_at
      : isEntityChatRun
        ? chatRunStartedAt
        : runDetails?.created_at;

    return {
      createdAt: startedAt,
      date:
        (isUsageRunScoped || isEntityChatRun) && isUsagePending
          ? '…'
          : formatRunTimestamp(startedAt, RUN_INFO_DATE_FORMAT),
      version: isUsagePending ? '…' : runVersion,
    };
  }, [
    readsUsageTrace,
    isUsageRunScoped,
    isEntityChatRun,
    isUsagePending,
    isRunDetailUnavailable,
    runDetail,
    runDetails,
    entityDetails?.versions,
    readRunVersionId,
    rootEntity,
  ]);

  // The run's user: the trace names only an id, the user's detail in the run's scope gives the name
  const runUserId = runDetail?.user_id;
  const userQueryArgs = useMemo(
    () => ({ ...usageQueryArgs, userId: runUserId }),
    [usageQueryArgs, runUserId],
  );
  const { data: runUser } = useAnalyticsUserDetailQuery(userQueryArgs, {
    skip: skipUsageQueries || runUserId == null,
  });
  const userName = runUser ? AnalyticCommonHelpers.formatUserName(runUser) : '';

  const infoLines = useMemo(
    () => [
      AnalyticsRunHelpers.runInfoLine({
        started: date,
        durationMs: runDetail?.duration_ms,
        version: version === NO_VERSION ? '' : version,
        user: userName,
      }),
    ],
    [date, runDetail?.duration_ms, version, userName],
  );

  const exportRunId = usageRunId || runId;

  // Complexity is scored per root agent run; skills and evaluation runs have no score
  const { data: platformSettings } = useGetPlatformSettingsQuery();
  const complexityRunId = usageRunId || runDetails?.uuid;
  const { checkPermission } = useCheckPermission();
  // Viewers hold no complexity permission, so the Complexity tab is not offered to them (#7784)
  const showsComplexity =
    Boolean(platformSettings?.complexity_enabled) &&
    checkPermission(PERMISSIONS.complexity.view) &&
    !isEntityScoped &&
    Boolean(agentId);
  // A public agent's runs are stored under its owning project, not the one viewing them
  const entityProjectId = searchParams.get(RUN_ANALYTICS_SEARCH_PARAMS.entityProjectId) || undefined;
  const complexityArgs = useMemo(
    () => ({ projectId, entityId: agentId, entityProjectId, runId: complexityRunId, limit: 1 }),
    [projectId, agentId, entityProjectId, complexityRunId],
  );
  const {
    data: complexityData,
    isFetching: isComplexityFetching,
    isError: isComplexityError,
    refetch: refetchComplexity,
  } = useAnalyticsComplexityDetailQuery(complexityArgs, {
    skip: !showsComplexity || !projectId || !complexityRunId,
  });
  const complexity = useMemo(() => {
    if (!showsComplexity) return undefined;
    return {
      run: complexityData?.runs?.[0],
      meta: complexityData?.meta,
      loading: isComplexityFetching,
      error: isComplexityError,
      // refetch throws on a query that never started (skipped), so only the live one is re-read
      fetchLatest:
        complexityRunId && projectId
          ? async () => {
              // unwrap throws on a failed refresh, so the export reports it rather than writing stale scores
              const data = await refetchComplexity().unwrap();
              return { run: data?.runs?.[0], meta: data?.meta };
            }
          : undefined,
    };
  }, [
    showsComplexity,
    complexityRunId,
    projectId,
    complexityData,
    isComplexityFetching,
    isComplexityError,
    refetchComplexity,
  ]);

  const exportMeta = useMemo(
    () => ({
      entityName: entityDetails?.name ?? '',
      fileSuffix: `run-${exportRunId}`,
      scopeRows: [
        [
          entityLabel ?? (source === ParticipantEntityTypes.Pipeline ? 'Pipeline' : 'Agent'),
          entityDetails?.name ?? '',
        ],
        ['Run ID', exportRunId],
        ['Run Date/Time', AnalyticsExportHelpers.fmtRunDateTime(toRunISOString(createdAt))],
        ['Version', version],
      ],
    }),
    [entityDetails?.name, entityLabel, exportRunId, source, createdAt, version],
  );

  return (
    <RunAnalyticsView
      runScope={runScope}
      breadcrumbs={breadcrumbs}
      infoLines={infoLines}
      exportMeta={exportMeta}
      missingRunMessage={RUN_NO_DATA_MESSAGE}
      isRunLoading={isRunLoading}
      complexity={complexity}
    />
  );
});

RunAnalyticsContainer.displayName = 'RunAnalyticsContainer';

export default RunAnalyticsContainer;
