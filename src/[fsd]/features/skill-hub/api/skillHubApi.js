import { RtkTagsConstants } from '@/[fsd]/shared/lib/constants';
import { eliteaApi } from '@/api/eliteaApi.js';
import { PAGE_SIZE, PUBLIC_PROJECT_ID } from '@/common/constants';
import { removeDuplicateObjects } from '@/common/utils.jsx';

const {
  TAG_TYPE_PUBLIC_SKILLS,
  TAG_TYPE_PUBLIC_SKILL_DETAILS,
  TAG_TYPE_SKILLS,
  TAG_TYPE_APPLICATION_SKILLS,
} = RtkTagsConstants;
const TAG_TYPE_AGENTS_WITH_SKILL = 'TAG_TYPE_AGENTS_WITH_SKILL';

const apiSlicePath = '/elitea_core';
const apiSlicePathForLike = '/social/like/prompt_lib/';
const mode = 'prompt_lib';
const headers = {
  'Content-Type': 'application/json',
};

const SKILL_ENTITY_TYPE_AGENT = 'agent';

const skillHubApi = eliteaApi
  .enhanceEndpoints({
    addTagTypes: [TAG_TYPE_PUBLIC_SKILLS, TAG_TYPE_PUBLIC_SKILL_DETAILS, TAG_TYPE_AGENTS_WITH_SKILL],
  })
  .injectEndpoints({
    endpoints: build => ({
      // Lazy list of published skills from the PUBLIC project. Shape: { total, rows }.
      publicSkillsList: build.query({
        query: ({ page = 0, params, pageSize = PAGE_SIZE }) => ({
          url: `${apiSlicePath}/public_skills/${mode}/`,
          params: {
            ...params,
            limit: pageSize,
            offset: page * pageSize,
          },
        }),
        providesTags: [TAG_TYPE_PUBLIC_SKILLS],
        transformResponse: response => ({
          total: response?.total ?? (response?.rows?.length || 0),
          rows: response?.rows ?? [],
        }),
      }),
      pagedPublicSkills: build.query({
        query: ({ page = 0, params, pageSize = PAGE_SIZE }) => ({
          url: `${apiSlicePath}/public_skills/${mode}/`,
          params: {
            ...params,
            limit: pageSize,
            offset: page * pageSize,
          },
        }),
        providesTags: [TAG_TYPE_PUBLIC_SKILLS],
        transformResponse: (response, meta, args) => ({
          total: response?.total ?? 0,
          rows: response?.rows ?? [],
          isLoadMore: args.page > 0,
        }),
        serializeQueryArgs: ({ endpointName, queryArgs }) => {
          const sortedObject = {};
          Object.keys(queryArgs)
            .filter(prop => prop !== 'page')
            .sort()
            .forEach(prop => {
              sortedObject[prop] = queryArgs[prop];
            });
          return endpointName + JSON.stringify(sortedObject);
        },
        merge: (currentCache, newItems) => {
          if (newItems.isLoadMore) {
            currentCache.rows = removeDuplicateObjects([...currentCache.rows, ...newItems.rows]);
          } else {
            currentCache.rows = newItems.rows;
            currentCache.total = newItems.total;
          }
        },
        forceRefetch({ currentArg, previousArg }) {
          return currentArg !== previousArg;
        },
      }),
      getPublicSkillDetails: build.query({
        query: ({ skillId, versionName }) => {
          let url = `${apiSlicePath}/public_skill/${mode}/${skillId}`;
          if (versionName) {
            url += '/' + encodeURIComponent(versionName);
          }
          return { url };
        },
        providesTags: (result, error) => {
          if (error) return [];
          return [TAG_TYPE_PUBLIC_SKILL_DETAILS, { type: TAG_TYPE_PUBLIC_SKILL_DETAILS, id: result?.id }];
        },
      }),
      likeSkill: build.mutation({
        query: skillId => ({
          url: `${apiSlicePathForLike}${PUBLIC_PROJECT_ID}/skill/${skillId}`,
          method: 'POST',
        }),
        invalidatesTags: (result, error, skillId) => [{ type: TAG_TYPE_PUBLIC_SKILL_DETAILS, id: skillId }],
      }),
      unlikeSkill: build.mutation({
        query: skillId => ({
          url: `${apiSlicePathForLike}${PUBLIC_PROJECT_ID}/skill/${skillId}`,
          method: 'DELETE',
        }),
        invalidatesTags: (result, error, skillId) => [{ type: TAG_TYPE_PUBLIC_SKILL_DETAILS, id: skillId }],
      }),
      // Agents (in the CURRENT project) that already have this PUBLIC skill attached.
      agentsWithSkill: build.query({
        query: ({ projectId, publicSkillId }) => ({
          url: `${apiSlicePath}/agents_with_skill/${mode}/${projectId}/${publicSkillId}`,
        }),
        providesTags: (result, error, arg) => [{ type: TAG_TYPE_AGENTS_WITH_SKILL, id: arg?.publicSkillId }],
        transformResponse: response => ({
          total: response?.total ?? (response?.rows?.length || 0),
          rows: response?.rows ?? [],
        }),
      }),
      // Attach a PUBLIC skill to one or more agents in the current project in a single call.
      // Response: { results: [{ agent_version_id, ok, error?, http_status? }] } (HTTP 200 even on partial failure).
      attachPublicSkill: build.mutation({
        query: ({ projectId, publicSkillId, publicVersionId, agentVersionIds }) => ({
          url: `${apiSlicePath}/attach_public_skill/${mode}/${projectId}`,
          method: 'POST',
          headers,
          body: {
            public_skill_id: publicSkillId,
            public_version_id: publicVersionId,
            agent_version_ids: agentVersionIds,
            entity_type: SKILL_ENTITY_TYPE_AGENT,
          },
        }),
        invalidatesTags: (result, error, arg) => {
          if (error) return [];
          const attachedVersionIds = (result?.results || [])
            .filter(row => row.ok)
            .map(row => row.agent_version_id);
          return [
            { type: TAG_TYPE_AGENTS_WITH_SKILL, id: arg?.publicSkillId },
            ...(attachedVersionIds.length ? [TAG_TYPE_SKILLS] : []),
            ...attachedVersionIds.map(id => ({ type: TAG_TYPE_APPLICATION_SKILLS, id })),
          ];
        },
      }),
    }),
  });

export const {
  useLazyPublicSkillsListQuery,
  usePagedPublicSkillsQuery,
  useGetPublicSkillDetailsQuery,
  useLazyGetPublicSkillDetailsQuery,
  useLikeSkillMutation,
  useUnlikeSkillMutation,
  useAgentsWithSkillQuery,
  useLazyAgentsWithSkillQuery,
  useAttachPublicSkillMutation,
} = skillHubApi;
