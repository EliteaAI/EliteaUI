import { eliteaApi } from '@/api';

export const TAG_TYPE_ANALYTICS = 'ANALYTICS';
const CACHE_LIFETIME = 300; // 5 minutes

const setRunScopeParams = (
  params,
  { runId, evalRunId, rootEntityType, rootEntityId, rootEntityProjectId },
) => {
  if (runId) params.set('run_id', String(runId));
  if (evalRunId) params.set('eval_run_id', String(evalRunId));
  if (rootEntityType) params.set('root_entity_type', rootEntityType);
  if (rootEntityId) params.set('root_entity_id', String(rootEntityId));
  if (rootEntityProjectId) params.set('root_entity_project_id', String(rootEntityProjectId));
};

export const analyticsApi = eliteaApi
  .enhanceEndpoints({
    addTagTypes: [TAG_TYPE_ANALYTICS],
  })
  .injectEndpoints({
    endpoints: build => ({
      // Tracing half of the Overview tab: event-type breakdown, chat counts and health, which are
      // socketio-derived and have no equivalent in usage_event. Stays on elitea_core.
      projectAnalytics: build.query({
        query: ({ projectId, dateFrom, dateTo, ...runScopeArgs }) => {
          const params = new URLSearchParams();
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          setRunScopeParams(params, runScopeArgs);

          const qs = params.toString();
          return {
            url: `/elitea_core/analytics/prompt_lib/${projectId}${qs ? `?${qs}` : ''}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      // AI half of the same tab: adoption, tokens, cost, models and the adopter leaderboard, from
      // metered calls in usage_event.
      projectAnalyticsUsage: build.query({
        query: ({ projectId, dateFrom, dateTo }) => {
          const params = new URLSearchParams();
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);

          const qs = params.toString();
          return {
            url: `/usage/analytics/prompt_lib/${projectId}${qs ? `?${qs}` : ''}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      analyticsUsers: build.query({
        query: ({
          projectId,
          dateFrom,
          dateTo,
          limit = 20,
          offset = 0,
          search = '',
          sortBy = 'total_events',
          sortOrder = 'desc',
        }) => {
          const params = new URLSearchParams();
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          params.set('limit', String(limit));
          params.set('offset', String(offset));
          if (search) params.set('search', search);
          params.set('sort_by', sortBy);
          params.set('sort_order', sortOrder);
          return {
            url: `/usage/analytics_users/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      analyticsUserDetail: build.query({
        query: ({ projectId, userId, dateFrom, dateTo, ...runScopeArgs }) => {
          const params = new URLSearchParams();
          params.set('user_id', String(userId));
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          setRunScopeParams(params, runScopeArgs);
          return {
            url: `/usage/analytics_user_detail/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      analyticsTools: build.query({
        query: ({
          projectId,
          dateFrom,
          dateTo,
          limit = 20,
          offset = 0,
          search = '',
          sortBy = 'calls',
          sortOrder = 'desc',
          ...runScopeArgs
        }) => {
          const params = new URLSearchParams();
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          setRunScopeParams(params, runScopeArgs);
          params.set('limit', String(limit));
          params.set('offset', String(offset));
          if (search) params.set('search', search);
          params.set('sort_by', sortBy);
          params.set('sort_order', sortOrder);
          return {
            url: `/usage/analytics_tools/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      analyticsToolDetail: build.query({
        query: ({ projectId, toolName, dateFrom, dateTo }) => {
          const params = new URLSearchParams();
          params.set('tool_name', toolName);
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          return {
            url: `/usage/analytics_tool_detail/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      analyticsAgents: build.query({
        query: ({
          projectId,
          dateFrom,
          dateTo,
          limit = 20,
          offset = 0,
          search = '',
          sortBy = 'events',
          sortOrder = 'desc',
        }) => {
          const params = new URLSearchParams();
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          params.set('limit', String(limit));
          params.set('offset', String(offset));
          if (search) params.set('search', search);
          params.set('sort_by', sortBy);
          params.set('sort_order', sortOrder);
          return {
            url: `/usage/analytics_agents/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      analyticsAgentDetail: build.query({
        query: ({ projectId, entityId, dateFrom, dateTo }) => {
          const params = new URLSearchParams();
          params.set('entity_id', String(entityId));
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          return {
            url: `/usage/analytics_agent_detail/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      analyticsAgentRuns: build.query({
        query: ({
          projectId,
          entityId,
          dateFrom,
          dateTo,
          limit = 20,
          offset = 0,
          sortBy = 'started_at',
          sortOrder = 'desc',
        }) => {
          const params = new URLSearchParams();
          params.set('entity_id', String(entityId));
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          params.set('limit', String(limit));
          params.set('offset', String(offset));
          params.set('sort_by', sortBy);
          params.set('sort_order', sortOrder);
          return {
            url: `/usage/analytics_agent_runs/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      analyticsComplexity: build.query({
        query: ({
          projectId,
          dateFrom,
          dateTo,
          limit = 20,
          offset = 0,
          sortBy = 'cu_median',
          sortOrder = 'desc',
          search,
        }) => {
          const params = new URLSearchParams();
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          params.set('limit', String(limit));
          params.set('offset', String(offset));
          params.set('sort_by', sortBy);
          params.set('sort_order', sortOrder);
          if (search) params.set('search', search);
          return {
            url: `/usage/analytics_complexity/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      analyticsComplexityDetail: build.query({
        query: ({
          projectId,
          entityId,
          entityType = 'application',
          entityProjectId,
          versionId,
          conversationIds,
          runId,
          dateFrom,
          dateTo,
          limit = 20,
          offset = 0,
          sortBy,
          sortOrder,
        }) => {
          const params = new URLSearchParams();
          params.set('entity_id', String(entityId));
          params.set('entity_type', entityType);
          if (entityProjectId) params.set('entity_project_id', String(entityProjectId));
          if (versionId) params.set('version_id', String(versionId));
          if (conversationIds?.length) params.set('conversation_ids', conversationIds.join(','));
          if (runId) params.set('run_id', runId);
          if (sortBy) params.set('sort_by', sortBy);
          if (sortOrder) params.set('sort_order', sortOrder);
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          params.set('limit', String(limit));
          params.set('offset', String(offset));
          return {
            url: `/usage/analytics_complexity_detail/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      analyticsChatsSummary: build.query({
        query: ({ projectId, dateFrom, dateTo, includeDaily = false }) => {
          const params = new URLSearchParams();
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          if (includeDaily) params.set('include_daily', 'true');
          return {
            url: `/usage/analytics_chats_summary/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      analyticsChats: build.query({
        query: ({
          projectId,
          dateFrom,
          dateTo,
          limit = 10,
          offset = 0,
          search = '',
          sortBy = 'llm_cost',
          sortOrder = 'desc',
        }) => {
          const params = new URLSearchParams();
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          params.set('limit', String(limit));
          params.set('offset', String(offset));
          if (search) params.set('search', search);
          params.set('sort_by', sortBy);
          params.set('sort_order', sortOrder);
          return {
            url: `/usage/analytics_chats/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      analyticsChatActivity: build.query({
        query: ({
          projectId,
          dateFrom,
          dateTo,
          limit = 10,
          offset = 0,
          search = '',
          sortBy = 'llm_cost',
          sortOrder = 'desc',
        }) => {
          const params = new URLSearchParams();
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          params.set('limit', String(limit));
          params.set('offset', String(offset));
          if (search) params.set('search', search);
          params.set('sort_by', sortBy);
          params.set('sort_order', sortOrder);
          return {
            url: `/usage/analytics_chat_activity/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      analyticsChatDetail: build.query({
        query: ({ projectId, conversationUuid, dateFrom, dateTo }) => {
          const params = new URLSearchParams();
          params.set('conversation_uuid', conversationUuid);
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          return {
            url: `/usage/analytics_chat_detail/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      analyticsChatRuns: build.query({
        query: ({
          projectId,
          conversationUuid,
          dateFrom,
          dateTo,
          limit = 20,
          offset = 0,
          sortBy = 'started_at',
          sortOrder = 'desc',
        }) => {
          const params = new URLSearchParams();
          params.set('conversation_uuid', conversationUuid);
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          params.set('limit', String(limit));
          params.set('offset', String(offset));
          params.set('sort_by', sortBy);
          params.set('sort_order', sortOrder);
          return {
            url: `/usage/analytics_chat_runs/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      analyticsSkills: build.query({
        query: ({
          projectId,
          dateFrom,
          dateTo,
          limit = 20,
          offset = 0,
          search = '',
          sortBy = 'runs',
          sortOrder = 'desc',
        }) => {
          const params = new URLSearchParams();
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          params.set('limit', String(limit));
          params.set('offset', String(offset));
          if (search) params.set('search', search);
          params.set('sort_by', sortBy);
          params.set('sort_order', sortOrder);
          return {
            url: `/usage/analytics_skills/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      analyticsSkillDetail: build.query({
        query: ({ projectId, skillId, skillProjectId, dateFrom, dateTo }) => {
          const params = new URLSearchParams();
          params.set('skill_id', String(skillId));
          if (skillProjectId !== undefined && skillProjectId !== null)
            params.set('skill_project_id', String(skillProjectId));
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          return {
            url: `/usage/analytics_skill_detail/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      // `runId` / `evalRunId` scope the payload to one Agent/Pipeline run or one evaluation run instead of a date range
      analyticsCosts: build.query({
        query: ({ projectId, dateFrom, dateTo, ...runScopeArgs }) => {
          const params = new URLSearchParams();
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          setRunScopeParams(params, runScopeArgs);
          const qs = params.toString();
          return {
            url: `/usage/analytics_costs/prompt_lib/${projectId}${qs ? `?${qs}` : ''}`,
            method: 'GET',
          };
        },
        keepUnusedDataFor: CACHE_LIFETIME,
        providesTags: [TAG_TYPE_ANALYTICS],
      }),
      analyticsRunDetail: build.query({
        query: ({ projectId, ...runScopeArgs }) => {
          const params = new URLSearchParams();
          setRunScopeParams(params, runScopeArgs);
          return {
            url: `/usage/analytics_run_detail/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
      // Activity tab: per-bucket active vs AI-active user counts, filterable by role and bucketed
      // by day/week/month. `roles` must be sent as a repeated param (roles=a&roles=b), so it is
      // appended manually rather than passed through RTK Query's `params` object.
      analyticsActivity: build.query({
        query: ({ projectId, dateFrom, dateTo, granularity = 'day', roles = [] }) => {
          const params = new URLSearchParams();
          if (dateFrom) params.set('date_from', dateFrom);
          if (dateTo) params.set('date_to', dateTo);
          params.set('granularity', granularity);
          roles.forEach(role => params.append('roles', role));
          return {
            url: `/usage/analytics_activity/prompt_lib/${projectId}?${params.toString()}`,
            method: 'GET',
          };
        },
        providesTags: [TAG_TYPE_ANALYTICS],
        keepUnusedDataFor: CACHE_LIFETIME,
      }),
    }),
  });

export const {
  useProjectAnalyticsQuery,
  useLazyProjectAnalyticsQuery,
  useProjectAnalyticsUsageQuery,
  useAnalyticsUsersQuery,
  useAnalyticsUserDetailQuery,
  useAnalyticsToolsQuery,
  useAnalyticsToolDetailQuery,
  useAnalyticsAgentsQuery,
  useAnalyticsAgentDetailQuery,
  useAnalyticsAgentRunsQuery,
  useAnalyticsSkillsQuery,
  useAnalyticsSkillDetailQuery,
  useAnalyticsCostsQuery,
  useAnalyticsRunDetailQuery,
  useAnalyticsActivityQuery,
  useAnalyticsChatsSummaryQuery,
  useAnalyticsChatsQuery,
  useAnalyticsChatActivityQuery,
  useAnalyticsChatDetailQuery,
  useAnalyticsChatRunsQuery,
  useAnalyticsComplexityQuery,
  useAnalyticsComplexityDetailQuery,
} = analyticsApi;
