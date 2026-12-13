import { eliteaApi } from '@/api';

const discoveryCheckPath = '/elitea_core/discovery_check';
const discoveryChecksPath = '/elitea_core/discovery_checks';

const discoveryCheckApi = eliteaApi.injectEndpoints({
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
    }),
  }),
});

export const { useDiscoveryCheckQuery, useDiscoveryChecksQuery } = discoveryCheckApi;
