import { eliteaApi } from '@/api';

const apiSlicePath = '/elitea_core';

const TAG_TYPE_AGENT_MONITORING = 'AGENT_MONITORING';

// The project's monitored agents (which agents the scheduled evaluation watches, and how) and the
// Monitoring view built over them. Every change refetches the view: its rows join the selection.
export const agentMonitoringApi = eliteaApi
  .enhanceEndpoints({
    addTagTypes: [TAG_TYPE_AGENT_MONITORING],
  })
  .injectEndpoints({
    endpoints: build => ({
      agentMonitoringView: build.query({
        query: ({ projectId, search, status, reason, mode, limit }) => ({
          url: `${apiSlicePath}/eval_monitoring/prompt_lib/${projectId}`,
          params: {
            limit,
            ...(search ? { search } : {}),
            ...(status ? { status } : {}),
            ...(reason ? { reason } : {}),
            ...(mode ? { mode } : {}),
          },
        }),
        providesTags: (_, _error, { projectId }) => [{ type: TAG_TYPE_AGENT_MONITORING, id: projectId }],
      }),
      monitoredAgents: build.query({
        query: ({ projectId }) => ({
          url: `${apiSlicePath}/eval_monitoring_agents/prompt_lib/${projectId}`,
        }),
        providesTags: (_, _error, { projectId }) => [{ type: TAG_TYPE_AGENT_MONITORING, id: projectId }],
      }),
      monitoredAgentTags: build.query({
        query: ({ projectId, applicationId }) => ({
          url: `${apiSlicePath}/eval_monitoring_agents/prompt_lib/${projectId}/${applicationId}`,
        }),
        providesTags: (_, _error, { projectId }) => [{ type: TAG_TYPE_AGENT_MONITORING, id: projectId }],
      }),
      addMonitoredAgents: build.mutation({
        query: ({ projectId, agents }) => ({
          url: `${apiSlicePath}/eval_monitoring_agents/prompt_lib/${projectId}`,
          method: 'POST',
          body: { agents },
        }),
        invalidatesTags: (_, _error, { projectId }) => [{ type: TAG_TYPE_AGENT_MONITORING, id: projectId }],
      }),
      updateMonitoredAgent: build.mutation({
        query: ({ projectId, applicationId, versionPolicy, versionTag, settings }) => ({
          url: `${apiSlicePath}/eval_monitoring_agents/prompt_lib/${projectId}/${applicationId}`,
          method: 'PUT',
          body: { version_policy: versionPolicy, version_tag: versionTag, settings },
        }),
        invalidatesTags: (_, _error, { projectId }) => [{ type: TAG_TYPE_AGENT_MONITORING, id: projectId }],
      }),
      removeMonitoredAgent: build.mutation({
        query: ({ projectId, applicationId }) => ({
          url: `${apiSlicePath}/eval_monitoring_agents/prompt_lib/${projectId}/${applicationId}`,
          method: 'DELETE',
        }),
        invalidatesTags: (_, _error, { projectId }) => [{ type: TAG_TYPE_AGENT_MONITORING, id: projectId }],
      }),
      // One sync LLM call over the agent's recent monitoring results; nothing is saved
      analyzeMonitoredAgent: build.mutation({
        query: ({ projectId, applicationId, runs }) => ({
          url: `${apiSlicePath}/analyze_monitoring/prompt_lib/${projectId}`,
          method: 'POST',
          body: { application_id: applicationId, ...(runs ? { runs } : {}) },
        }),
      }),
      runMonitoredAgentsNow: build.mutation({
        // versionId (one agent): evaluate that version live, e.g. the one Analyze with AI forked
        query: ({ projectId, applicationIds, versionId }) => ({
          url: `${apiSlicePath}/eval_monitoring_run/prompt_lib/${projectId}`,
          method: 'POST',
          body: {
            ...(applicationIds?.length ? { application_ids: applicationIds } : {}),
            ...(versionId != null ? { version_id: versionId } : {}),
          },
        }),
        invalidatesTags: (_, _error, { projectId }) => [{ type: TAG_TYPE_AGENT_MONITORING, id: projectId }],
      }),
    }),
  });

export const {
  useAgentMonitoringViewQuery,
  useMonitoredAgentsQuery,
  useMonitoredAgentTagsQuery,
  useAddMonitoredAgentsMutation,
  useUpdateMonitoredAgentMutation,
  useRemoveMonitoredAgentMutation,
  useRunMonitoredAgentsNowMutation,
  useAnalyzeMonitoredAgentMutation,
} = agentMonitoringApi;
