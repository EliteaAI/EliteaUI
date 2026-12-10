import { eliteaApi } from '@/api';

const apiSlicePath = '/elitea_core/capability_discovery_settings';

const TAG_TYPE_CAPABILITY_DISCOVERY_SETTINGS = 'CAPABILITY_DISCOVERY_SETTINGS';

const capabilityDiscoverySettingsApi = eliteaApi
  .enhanceEndpoints({
    addTagTypes: [TAG_TYPE_CAPABILITY_DISCOVERY_SETTINGS],
  })
  .injectEndpoints({
    endpoints: build => ({
      capabilityDiscoverySettings: build.query({
        query: ({ projectId }) => ({
          url: `${apiSlicePath}/prompt_lib/${projectId}`,
        }),
        providesTags: [TAG_TYPE_CAPABILITY_DISCOVERY_SETTINGS],
      }),
      setCapabilityDiscoveryEnabled: build.mutation({
        query: ({ projectId, enabled }) => ({
          url: `${apiSlicePath}/prompt_lib/${projectId}`,
          method: 'PUT',
          body: { enabled },
        }),
        invalidatesTags: [TAG_TYPE_CAPABILITY_DISCOVERY_SETTINGS],
      }),
    }),
  });

export const { useCapabilityDiscoverySettingsQuery, useSetCapabilityDiscoveryEnabledMutation } =
  capabilityDiscoverySettingsApi;
