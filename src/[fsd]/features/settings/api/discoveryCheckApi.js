import { eliteaApi } from '@/api';

const discoveryCheckPath = '/elitea_core/discovery_check';
const discoveryChecksPath = '/elitea_core/discovery_checks';
const toolkitDiscoverySwitchPath = '/elitea_core/toolkit_discovery_switch';
const versionDiscoverySwitchPath = '/elitea_core/version_discovery_switch';

const TAG_TYPE_DISCOVERY_SWITCH = 'DISCOVERY_SWITCH';

export const discoveryCheckApi = eliteaApi
  .enhanceEndpoints({
    addTagTypes: [TAG_TYPE_DISCOVERY_SWITCH],
  })
  .injectEndpoints({
    endpoints: build => ({
      discoveryCheck: build.query({
        query: ({ projectId, entityType, entityId }) => ({
          url: `${discoveryCheckPath}/prompt_lib/${projectId}/${entityType}/${entityId}`,
        }),
      }),
      discoveryChecks: build.query({
        query: ({ projectId, kind, check, search, sortBy, sortOrder, limit, offset }) => {
          const params = new URLSearchParams();
          if (kind) params.set('kind', kind);
          if (check) params.set('check', check);
          if (search) params.set('search', search);
          params.set('sort_by', sortBy);
          params.set('sort_order', sortOrder);
          params.set('limit', String(limit));
          params.set('offset', String(offset));
          return { url: `${discoveryChecksPath}/prompt_lib/${projectId}?${params.toString()}` };
        },
        providesTags: [TAG_TYPE_DISCOVERY_SWITCH],
      }),
      toolkitDiscoverySwitch: build.query({
        query: ({ projectId, toolkitId }) => ({
          url: `${toolkitDiscoverySwitchPath}/prompt_lib/${projectId}/${toolkitId}`,
        }),
        providesTags: [TAG_TYPE_DISCOVERY_SWITCH],
      }),
      versionDiscoverySwitch: build.query({
        query: ({ projectId, applicationId, versionId }) => ({
          url: `${versionDiscoverySwitchPath}/prompt_lib/${projectId}/${applicationId}/${versionId}`,
        }),
        providesTags: [TAG_TYPE_DISCOVERY_SWITCH],
      }),
      setToolkitDiscoverySwitch: build.mutation({
        query: ({ projectId, toolkitId, off }) => ({
          url: `${toolkitDiscoverySwitchPath}/prompt_lib/${projectId}/${toolkitId}`,
          method: 'PUT',
          body: { off },
        }),
        invalidatesTags: (result, error) => (error ? [] : [TAG_TYPE_DISCOVERY_SWITCH]),
      }),
      setVersionDiscoverySwitch: build.mutation({
        query: ({ projectId, applicationId, versionId, off }) => ({
          url: `${versionDiscoverySwitchPath}/prompt_lib/${projectId}/${applicationId}/${versionId}`,
          method: 'PUT',
          body: { off },
        }),
        invalidatesTags: (result, error) => (error ? [] : [TAG_TYPE_DISCOVERY_SWITCH]),
      }),
    }),
  });

export const {
  useDiscoveryCheckQuery,
  useDiscoveryChecksQuery,
  useToolkitDiscoverySwitchQuery,
  useVersionDiscoverySwitchQuery,
  useSetToolkitDiscoverySwitchMutation,
  useSetVersionDiscoverySwitchMutation,
} = discoveryCheckApi;
