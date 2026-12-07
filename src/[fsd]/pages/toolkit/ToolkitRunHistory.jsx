import { memo, useCallback, useEffect, useMemo } from 'react';

import { Navigate, Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { Link } from '@mui/material';

import {
  NO_VALUE,
  RUN_HISTORY_LAYOUTS,
} from '@/[fsd]/entities/run-history/lib/constants/runHistory.constants';
import { RunHistoryContainer, RunStatusCell } from '@/[fsd]/entities/run-history/ui';
import { useToolkitIndexRuns, useToolkitRunDecorator } from '@/[fsd]/features/toolkits/indexes/lib/hooks';
import { useToolkitRunFilters } from '@/[fsd]/features/toolkits/indexes/lib/hooks/useToolkitRunFilters.hooks';
import { ParticipantEntityConstants } from '@/[fsd]/shared/lib/constants';
import { NavigationHelpers } from '@/[fsd]/shared/lib/helpers';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { UntrustedMarkdownBoundary } from '@/[fsd]/shared/ui/markdown';
import { RunHistoryFilters, RunHistoryPageLayout, useMcpRunFilters } from '@/[fsd]/widgets/run-history-page';
import { useToolkitsDetailsQuery } from '@/api/toolkits.js';
import { buildErrorMessage, isNotFoundError } from '@/common/utils.jsx';
import RouteDefinitions from '@/routes';

const { ParticipantEntityTypes } = ParticipantEntityConstants;
const NO_INDEX_NAMES = [];
const NO_KEEP_KEYS = [];
const MCP_ALWAYS_SHOWN_FILTERS = ['event'];
const NO_ADDITIONAL_ROWS = [];

const renderIndexCell = (row, { tab, toolkitId }) => {
  if (!row.index_name) return NO_VALUE;
  return (
    <Link
      component={RouterLink}
      to={NavigationHelpers.buildRoute(RouteDefinitions.ToolkitIndex, {
        tab: tab ?? 'all',
        toolkitId,
        indexName: row.index_name,
      })}
      onClick={event => event.stopPropagation()}
      variant="bodyMedium"
      underline="always"
    >
      {row.index_name}
    </Link>
  );
};

const renderStatusCell = row => <RunStatusCell status={row.run_status} />;

const ToolkitRunHistory = memo(() => {
  const { tab, toolkitId, mcpId } = useParams();
  const [searchParams] = useSearchParams();
  const entityId = mcpId ?? toolkitId;
  const isMCP = !!mcpId;
  const isLegacyMcpLink = !mcpId && searchParams.get('isMCP') === 'true';
  const navigate = useNavigate();
  const projectId = useSelectedProjectId();
  const { toastError } = useToast();

  const goToList = useCallback(() => {
    const listRoute = isMCP ? RouteDefinitions.MCPsWithTab : RouteDefinitions.ToolkitsWithTab;
    navigate(NavigationHelpers.buildRoute(listRoute, { tab: tab ?? 'all' }));
  }, [isMCP, navigate, tab]);

  const { isError, error } = useToolkitsDetailsQuery(
    { projectId, toolkitId: entityId },
    { skip: !projectId || !entityId },
  );

  // Scheduler-started runs create no conversation, so nothing else surfaces them.
  const { indexRunRows, indexRunLookup, indexNames, isIndexRunsLoading } = useToolkitIndexRuns({
    projectId,
    toolkitId: entityId,
    skip: isMCP || isLegacyMcpLink,
  });

  const filters = useToolkitRunFilters({
    indexNames: isMCP ? NO_INDEX_NAMES : indexNames,
    indexRunLookup,
    enabled: !isMCP,
  });
  const mcpFilters = useMcpRunFilters();
  const activeFilters = isMCP ? mcpFilters : filters;

  const extraColumns = useMemo(
    () =>
      isMCP
        ? [{ id: 'status', label: 'Status', width: '9.5rem', render: renderStatusCell }]
        : [
            {
              id: 'index',
              label: 'Index',
              width: '10rem',
              render: row => renderIndexCell(row, { tab, toolkitId }),
              tooltip: row => row.index_name ?? '',
            },
            {
              id: 'status',
              label: 'Status',
              width: '9.5rem',
              render: renderStatusCell,
            },
          ],
    [isMCP, tab, toolkitId],
  );

  const decorateRow = useToolkitRunDecorator({ isMCP, indexRunLookup, isIndexRunsLoading });

  const shouldShowNotFoundPage = isError && isNotFoundError(error);

  useEffect(() => {
    if (isError && !shouldShowNotFoundPage) toastError(buildErrorMessage(error));
  }, [error, isError, shouldShowNotFoundPage, toastError]);

  useEffect(() => {
    if (shouldShowNotFoundPage) goToList();
  }, [shouldShowNotFoundPage, goToList]);

  if (isLegacyMcpLink) {
    const target = NavigationHelpers.buildRoute(RouteDefinitions.MCPRunHistory, {
      tab: tab ?? 'all',
      mcpId: toolkitId,
    });
    const preserved = new URLSearchParams(searchParams);
    preserved.delete('isMCP');
    const search = preserved.toString();
    return (
      <Navigate
        replace
        to={{ pathname: target, search: search ? `?${search}` : '' }}
      />
    );
  }

  if (shouldShowNotFoundPage) return null;

  return (
    <RunHistoryPageLayout>
      <RunHistoryFilters
        filterKeys={isMCP ? RUN_HISTORY_LAYOUTS.mcp.filters : RUN_HISTORY_LAYOUTS.toolkit.filters}
        values={activeFilters.values}
        options={activeFilters.options}
        handlers={activeFilters.handlers}
        hasFilters={activeFilters.hasFilters}
        onClear={activeFilters.onClear}
        // MCP tools come from loaded runs, so Event stays drawn while empty
        keepEmptyKeys={isMCP ? MCP_ALWAYS_SHOWN_FILTERS : NO_KEEP_KEYS}
      />
      <UntrustedMarkdownBoundary>
        <RunHistoryContainer
          // A new filter restarts paging at page 1
          key={JSON.stringify(activeFilters.queryParams)}
          entityId={entityId}
          source={isMCP ? ParticipantEntityTypes.MCP : ParticipantEntityTypes.Toolkit}
          versions={null}
          additionalRows={isMCP ? NO_ADDITIONAL_ROWS : indexRunRows}
          additionalRowsLoading={isIndexRunsLoading}
          decorateRow={decorateRow}
          filterRow={isMCP ? undefined : filters.filterRow}
          manualLoadMore={!isMCP && filters.hasFilters}
          extraColumns={extraColumns}
          queryParams={activeFilters.queryParams}
          skipConversations={!isMCP && filters.skipConversations}
          onRowsChange={isMCP ? mcpFilters.handleRowsChange : undefined}
        />
      </UntrustedMarkdownBoundary>
    </RunHistoryPageLayout>
  );
});

ToolkitRunHistory.displayName = 'ToolkitRunHistory';

export default ToolkitRunHistory;
