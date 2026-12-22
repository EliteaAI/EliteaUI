import { AnalyticsConstants } from '@/[fsd]/features/settings/lib/constants';
import { NavigationHelpers } from '@/[fsd]/shared/lib/helpers';
import { SearchParams, ViewMode } from '@/common/constants';
import RouteDefinitions from '@/routes';

import { formatUserName, hasValue, pickEntityRoutePattern } from './analyticsCommon.helpers.js';

const NO_MODEL_VALUE = '—';

const { AGENT_MODEL_UNKNOWN_LABEL, ENTITY_DETAIL_TAB, ENTITY_KIND_LABELS } = AnalyticsConstants;

export const formatAgentEntityLabel = kind => ENTITY_KIND_LABELS[kind] ?? ENTITY_KIND_LABELS.agent;

export const formatAgentModelLabel = model =>
  model?.display_name || model?.model_name || AGENT_MODEL_UNKNOWN_LABEL;

export const formatAgentRunModels = models =>
  models?.length ? models.map(formatAgentModelLabel).join(', ') : NO_MODEL_VALUE;

// Plain-text user label for exports: a deleted account is marked, since a table cell has no chip.
export const formatAgentUserLabel = row => {
  const name = formatUserName(row);
  return row.user_deleted ? `${name} (Deleted user)` : name;
};

const isLocalRun = (run, projectId) => String(run.root_project_id) === String(projectId);

export const buildAgentRunAnalyticsPath = (entity, run) => {
  if (!hasValue(entity.kind) || !hasValue(run?.run_id) || !isLocalRun(run, entity.projectId)) return null;

  const pattern = pickEntityRoutePattern(entity.kind, {
    agentRoute: RouteDefinitions.ApplicationsRunAnalytics,
    pipelineRoute: RouteDefinitions.PipelineRunAnalytics,
  });
  const route = NavigationHelpers.buildRoute(pattern, { tab: ENTITY_DETAIL_TAB, agentId: entity.agentId });
  // Without viewMode the run page, and its breadcrumb back to the agent, fall back to the public view.
  const params = new URLSearchParams({
    [SearchParams.UsageRunId]: String(run.run_id),
    [SearchParams.ViewMode]: ViewMode.Owner,
  });
  if (hasValue(run.conversation_id)) params.set(SearchParams.HistoryRunId, String(run.conversation_id));

  return `${route}?${params.toString()}`;
};

export const buildAgentRunAnalyticsUrl = (entity, run) => {
  const path = buildAgentRunAnalyticsPath(entity, run);

  return path ? NavigationHelpers.buildAbsoluteAppUrl(entity.projectId, path) : '';
};
