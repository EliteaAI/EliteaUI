import { PAGE_SIZE } from '@/common/constants.js';
import { convertToJson, removeDuplicateObjects } from '@/common/utils.jsx';

import { eliteaApi } from './eliteaApi.js';
import { TAG_TYPE_PROJECT } from './project.js';

const apiSlicePath = '/admin';
const TAG_TYPE_USERS = 'TAG_TYPE_USERS';
const TAG_TYPE_ROLES = 'TAG_TYPE_ROLES';
const TAG_TYPE_MODERATION_STATUS = 'TAG_TYPE_MODERATION_STATUS';
const PROJECT_MODE = 'default';
// The users list answers at most 100 rows per call
const MEMBER_IDS_PAGE_SIZE = 100;

const getUsersUrl = projectId => apiSlicePath + '/users/' + PROJECT_MODE + '/' + projectId;

export const apis = eliteaApi
  .enhanceEndpoints({
    addTagTypes: [TAG_TYPE_USERS, TAG_TYPE_PROJECT],
  })
  .injectEndpoints({
    endpoints: build => ({
      userList: build.query({
        query: ({ projectId, page, params, pageSize = PAGE_SIZE }) => ({
          url: getUsersUrl(projectId),
          params: {
            ...params,
            limit: pageSize,
            offset: page * pageSize,
          },
        }),
        providesTags: (result, error) => {
          if (error) {
            return [];
          }
          return [TAG_TYPE_USERS];
        },
        transformResponse: (response, meta, args) => {
          return {
            ...response,
            isLoadMore: args.page > 0,
          };
        },
        // Only keep one cacheEntry marked by the query's endpointName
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
        // merge new page data into existing cache
        merge: (currentCache, newItems) => {
          if (newItems.isLoadMore) {
            currentCache.rows = removeDuplicateObjects([...currentCache.rows, ...newItems.rows]);
          } else {
            // isLoadMore means whether it's starting to fetch page 0,
            // clear cache to avoid duplicate records
            currentCache.rows = newItems.rows;
            currentCache.total = newItems.total;
          }
        },
        // Refetch when the page, pageSize ... arg changes
        forceRefetch({ currentArg, previousArg }) {
          return currentArg !== previousArg;
        },
      }),
      // Everyone in a whole-team chat mentions every project member, so all pages are read
      projectMemberIds: build.query({
        queryFn: async ({ projectId }, _queryApi, _extraOptions, baseQuery) => {
          const ids = [];
          for (let offset = 0; ; offset += MEMBER_IDS_PAGE_SIZE) {
            const result = await baseQuery({
              url: getUsersUrl(projectId),
              params: { limit: MEMBER_IDS_PAGE_SIZE, offset },
            });
            if (result.error) return { error: result.error };
            const rows = result.data?.rows ?? [];
            ids.push(...rows.map(user => user.id));
            if (!rows.length || ids.length >= (result.data?.total ?? ids.length)) return { data: ids };
          }
        },
        providesTags: (result, error) => (error ? [] : [TAG_TYPE_USERS]),
      }),
      roleList: build.query({
        query: ({ projectId, page, params, pageSize = PAGE_SIZE }) => ({
          url: apiSlicePath + '/roles/' + PROJECT_MODE + '/' + projectId,
          params: {
            ...params,
            limit: pageSize,
            offset: page * pageSize,
          },
        }),
        providesTags: (result, error) => {
          if (error) {
            return [];
          }
          return [TAG_TYPE_ROLES];
        },
        // Only keep one cacheEntry marked by the query's endpointName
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
        // Refetch when the page, pageSize ... arg changes
        forceRefetch({ currentArg, previousArg }) {
          return currentArg !== previousArg;
        },
      }),
      userCreate: build.mutation({
        query: ({ projectId, ...body }) => {
          return {
            url: apiSlicePath + '/users/' + PROJECT_MODE + '/' + projectId,
            method: 'POST',
            body,
          };
        },
        invalidatesTags: [TAG_TYPE_USERS],
      }),
      userUpdate: build.mutation({
        query: ({ projectId, ...body }) => {
          return {
            url: apiSlicePath + '/users/' + PROJECT_MODE + '/' + projectId,
            method: 'PUT',
            body,
          };
        },
        invalidatesTags: [TAG_TYPE_USERS],
        onQueryStarted: async ({ projectId, id, ids, roles }, { dispatch, getState, queryFulfilled }) => {
          const updatedIds = ids ?? (id != null ? [id] : []);
          const idSet = new Set(updatedIds);
          const {
            eliteaApi: { queries },
          } = getState();
          const patchResults = Object.keys(queries || {})
            .filter(key => {
              if (queries[key].endpointName !== 'userList') return false;
              const args = convertToJson(key.replace('userList', ''));
              return args?.projectId === projectId;
            })
            .map(key =>
              dispatch(
                eliteaApi.util.updateQueryData(
                  'userList',
                  convertToJson(key.replace('userList', '')),
                  draft => {
                    draft.rows?.forEach(row => {
                      if (idSet.has(row.id)) {
                        row.roles = roles;
                      }
                    });
                  },
                ),
              ),
            );
          try {
            await queryFulfilled;
          } catch {
            patchResults.forEach(patch => patch.undo());
          }
        },
      }),
      userDelete: build.mutation({
        query: ({ projectId, params, leave }) => {
          return {
            // Leaving needs no right to remove users, so it has its own endpoint
            url: leave
              ? apiSlicePath + '/project_leave/' + PROJECT_MODE + '/' + projectId
              : apiSlicePath + '/users/' + PROJECT_MODE + '/' + projectId + '?id[]=' + params.ids.join(','),
            method: 'DELETE',
          };
        },
        // Removing yourself revokes the permission to list users, so refetching it would only return a 403.
        // The project list is refetched instead so the project the user just left disappears from it.
        // A rejected mutation also runs this callback, and a failed delete changed nothing.
        invalidatesTags: (_result, error, { removesSelf }) => {
          if (!removesSelf) return [TAG_TYPE_USERS];
          return error ? [] : [TAG_TYPE_PROJECT];
        },
      }),
      moderationStatus: build.query({
        query: ({ projectId, entityId }) => ({
          url: apiSlicePath + '/moderation_status/' + PROJECT_MODE + '/' + projectId + '/' + entityId,
        }),
        providesTags: (_, error, { entityId }) => {
          if (error) return [];
          return [{ type: TAG_TYPE_MODERATION_STATUS, id: entityId }];
        },
      }),
      createModerationRequest: build.mutation({
        query: ({ projectId, entityId, ...body }) => ({
          url: apiSlicePath + '/moderation_status/' + PROJECT_MODE + '/' + projectId + '/' + entityId,
          method: 'POST',
          body,
        }),
        invalidatesTags: (_, error, { entityId }) => {
          if (error) return [];
          return [{ type: TAG_TYPE_MODERATION_STATUS, id: entityId }];
        },
      }),
    }),
  });

export const {
  useUserListQuery,
  useProjectMemberIdsQuery,
  useRoleListQuery,
  useUserCreateMutation,
  useUserUpdateMutation,
  useUserDeleteMutation,
  useModerationStatusQuery,
  useLazyModerationStatusQuery,
  useCreateModerationRequestMutation,
} = apis;
