import { getFilenameFromContentDisposition } from '@/[fsd]/shared/lib/helpers';
import { eliteaApi } from '@/api/eliteaApi.js';
import { PAGE_SIZE } from '@/common/constants.js';

export const SCHEDULES_TAG = 'SCHEDULES_TAG';
export const SCHEDULE_RUNS_TAG = 'SCHEDULE_RUNS_TAG';
// The runs of the caller's hidden Test draft share one tag, because the draft id is never sent
export const DRAFT_RUNS_ID = 'DRAFT';
const SCHEDULE_SETTINGS_TAG = 'SCHEDULE_SETTINGS_TAG';

// false is a real value (enabled=false); only unset, blank and empty list are left out
const isSet = value => value !== undefined && value !== null && value !== '' && value?.length !== 0;

// A toolkit index is named by its toolkit id and index name; an agent or pipeline by its application id.
// `entityId` is the application id, or the toolkit id when an `indexName` comes with it.
const toTargetParams = (entityId, indexName) =>
  indexName ? { toolkit_id: entityId, index_name: indexName } : { application_id: entityId };

const schedulesPath = projectId => `/elitea_core/schedules/prompt_lib/${projectId}`;
const LIST_ID = 'LIST';
const listTag = { type: SCHEDULES_TAG, id: LIST_ID };

// A change to one schedule refetches the lists, that schedule and its runs; other schedules stay cached
const scheduleTags = scheduleId => [
  listTag,
  { type: SCHEDULES_TAG, id: scheduleId },
  { type: SCHEDULE_RUNS_TAG, id: scheduleId },
];

const schedulePath = (projectId, scheduleId) => `${schedulesPath(projectId)}/${scheduleId}`;

// POST .../pause or .../resume with no body. Enabled changes in every cached list entry at once
// and all patches are undone on error.
const setEnabledMutation = (build, action, enabled) =>
  build.mutation({
    query: ({ projectId, scheduleId }) => ({
      url: `${schedulePath(projectId, scheduleId)}/${action}`,
      method: 'POST',
    }),
    async onQueryStarted({ scheduleId }, { dispatch, getState, queryFulfilled }) {
      const patches = scheduleApi.util.selectCachedArgsForQuery(getState(), 'getScheduleList').map(args =>
        dispatch(
          scheduleApi.util.updateQueryData('getScheduleList', args, draft => {
            const row = draft?.rows?.find(item => item.id === scheduleId);
            if (row) row.enabled = enabled;
          }),
        ),
      );
      try {
        await queryFulfilled;
      } catch {
        patches.forEach(patch => patch.undo());
      }
    },
    invalidatesTags: (_, error, { scheduleId }) => (error ? [] : scheduleTags(scheduleId)),
  });

const isRunActiveRefusal = error => error.status === 409;

export const scheduleApi = eliteaApi
  .enhanceEndpoints({
    addTagTypes: [SCHEDULES_TAG, SCHEDULE_RUNS_TAG, SCHEDULE_SETTINGS_TAG],
  })
  .injectEndpoints({
    endpoints: build => ({
      getScheduleList: build.query({
        query: ({
          projectId,
          page = 0,
          pageSize = PAGE_SIZE,
          sortBy,
          sortOrder,
          entityType,
          entityId,
          versionId,
          indexName,
          status,
          enabled,
          search,
          ownerIds,
          triggerKind,
          webhookType,
        }) => {
          const filterParams = {
            trigger_kind: triggerKind,
            webhook_type: webhookType,
            entity_type: entityType,
            entity_id: entityId,
            version_id: versionId,
            index_name: indexName,
            status,
            enabled,
            search,
            owner_ids: ownerIds?.join(','),
          };
          return {
            url: schedulesPath(projectId),
            params: {
              ...Object.fromEntries(Object.entries(filterParams).filter(([, value]) => isSet(value))),
              sort_by: sortBy,
              sort_order: sortOrder,
              limit: pageSize,
              offset: page * pageSize,
            },
          };
        },
        transformResponse: response => ({
          ...response,
          runWithoutAskingAllowed: response?.run_without_asking_allowed === true,
        }),
        providesTags: [listTag],
      }),

      getSchedule: build.query({
        query: ({ projectId, scheduleId }) => ({ url: schedulePath(projectId, scheduleId) }),
        providesTags: (_, _error, { scheduleId }) => [{ type: SCHEDULES_TAG, id: scheduleId }],
      }),

      getScheduleRuns: build.query({
        query: ({ projectId, scheduleId, page = 0, pageSize = PAGE_SIZE }) => ({
          url: `${schedulePath(projectId, scheduleId)}/runs`,
          params: { limit: pageSize, offset: page * pageSize },
        }),
        providesTags: (_, _error, { scheduleId }) => [{ type: SCHEDULE_RUNS_TAG, id: scheduleId }],
      }),

      // One run with its log `events` and `summary`
      getScheduleRun: build.query({
        query: ({ projectId, scheduleId, runId }) => ({
          url: `${schedulePath(projectId, scheduleId)}/runs/${runId}`,
        }),
        providesTags: (_, _error, { scheduleId }) => [{ type: SCHEDULE_RUNS_TAG, id: scheduleId }],
      }),

      createSchedule: build.mutation({
        query: ({ projectId, ...body }) => ({
          url: schedulesPath(projectId),
          method: 'POST',
          body,
        }),
        invalidatesTags: (_, error) => (error ? [] : [listTag]),
      }),

      // The indexes of one toolkit with what the schedule picker needs: `scheduled` and `schedulable`.
      // A row can name the index `name` or `index_name`.
      getToolkitIndexOptions: build.query({
        query: ({ projectId, toolkitId }) => ({
          url: `/elitea_core/index_meta/prompt_lib/${projectId}/${toolkitId}`,
          params: { summary: true },
        }),
        transformResponse: response =>
          (Array.isArray(response) ? response : (response?.rows ?? [])).map(row => ({
            name: row.name ?? row.index_name,
            state: row.state,
            updatedOn: row.updated_on,
            scheduled: !!row.scheduled,
            schedulable: row.schedulable !== false,
          })),
        // The `scheduled` flag changes with every schedule create, delete, pause and import
        providesTags: [listTag],
      }),

      // Dry run of the save risk scan; it writes nothing, so it invalidates nothing
      checkScheduleRisk: build.mutation({
        query: ({ projectId, ...body }) => ({
          url: `${schedulesPath(projectId)}/check`,
          method: 'POST',
          body,
        }),
      }),

      // #7401: can each toolkit run with no person signed in; a webhook is blocked by any row that is not ok
      checkScheduleConnections: build.mutation({
        query: ({ projectId, ...body }) => ({
          url: `${schedulesPath(projectId)}/connections`,
          method: 'POST',
          body,
        }),
        // The owner's check of a saved trigger switches it off on a lost login: refresh what the page shows
        invalidatesTags: (result, error, { schedule_id: scheduleId }) =>
          !error && scheduleId && result?.lost_login ? scheduleTags(scheduleId) : [],
      }),

      runSchedule: build.mutation({
        // payload: the sample body of a webhook test run
        query: ({ projectId, scheduleId, trigger = 'manual', payload }) => ({
          url: `${schedulePath(projectId, scheduleId)}/run`,
          method: 'POST',
          body: payload === undefined ? { trigger } : { trigger, payload },
        }),
        invalidatesTags: (_, error, { scheduleId }) => (error ? [] : scheduleTags(scheduleId)),
      }),

      // Test Run of an unsaved form: the server runs the Save body as a run with no schedule, so nothing is saved.
      startDraftTestRun: build.mutation({
        query: ({ projectId, ...body }) => ({
          url: `${schedulesPath(projectId)}/test_run`,
          method: 'POST',
          body,
        }),
        invalidatesTags: (_, error) =>
          error && !isRunActiveRefusal(error) ? [] : [{ type: SCHEDULE_RUNS_TAG, id: DRAFT_RUNS_ID }],
      }),

      // The caller's Test runs of one application or toolkit index, newest first
      getDraftTestRuns: build.query({
        query: ({ projectId, applicationId, indexName, page = 0, pageSize = PAGE_SIZE }) => ({
          url: `${schedulesPath(projectId)}/test_run`,
          params: { ...toTargetParams(applicationId, indexName), limit: pageSize, offset: page * pageSize },
        }),
        providesTags: [{ type: SCHEDULE_RUNS_TAG, id: DRAFT_RUNS_ID }],
      }),

      // One Test run with its log `events` and `summary`
      getDraftTestRun: build.query({
        query: ({ projectId, applicationId, indexName, runId }) => ({
          url: `${schedulesPath(projectId)}/test_run/${runId}`,
          params: toTargetParams(applicationId, indexName),
        }),
        providesTags: [{ type: SCHEDULE_RUNS_TAG, id: DRAFT_RUNS_ID }],
      }),

      // The caller's answer on a waiting Test run that has no chat; the run has no schedule, so the route has no id
      decideTestRunWithoutChat: build.mutation({
        query: ({ projectId, runId, action }) => ({
          url: `${schedulesPath(projectId)}/test_run/${runId}/decision`,
          method: 'POST',
          body: { action },
        }),
        invalidatesTags: (_, error) => (error ? [] : [{ type: SCHEDULE_RUNS_TAG, id: DRAFT_RUNS_ID }]),
      }),

      // The owner's answer on a waiting run that has no chat (it waits for credentials)
      decideRunWithoutChat: build.mutation({
        query: ({ projectId, scheduleId, runId, action }) => ({
          url: `${schedulePath(projectId, scheduleId)}/runs/${runId}/decision`,
          method: 'POST',
          body: { action },
        }),
        invalidatesTags: (_, error, { scheduleId }) => (error ? [] : scheduleTags(scheduleId)),
      }),

      // enabled is never sent: pause and resume are their own actions
      updateSchedule: build.mutation({
        // eslint-disable-next-line no-unused-vars
        query: ({ projectId, scheduleId, enabled, ...body }) => ({
          url: schedulePath(projectId, scheduleId),
          method: 'PUT',
          body,
        }),
        invalidatesTags: (_, error, { scheduleId }) => (error ? [] : scheduleTags(scheduleId)),
      }),

      // rotate keeps the old secret valid 24 h more, regenerate replaces it now; the answer has the new secret once
      changeWebhookSecret: build.mutation({
        query: ({ projectId, scheduleId, mode, signingSecretValue }) => ({
          url: `${schedulePath(projectId, scheduleId)}/secret`,
          method: 'POST',
          body: { mode, ...(signingSecretValue && { signing_secret_value: signingSecretValue }) },
        }),
        invalidatesTags: (_, error, { scheduleId }) => (error ? [] : scheduleTags(scheduleId)),
      }),

      pauseSchedule: setEnabledMutation(build, 'pause', false),
      resumeSchedule: setEnabledMutation(build, 'resume', true),

      changeScheduleOwner: build.mutation({
        query: ({ projectId, scheduleId, ownerId }) => ({
          url: `${schedulePath(projectId, scheduleId)}/owner`,
          method: 'POST',
          body: { owner_id: ownerId },
        }),
        // A 403 or 404 means the row changed on the server, so the list refetches too
        invalidatesTags: (_, error, { scheduleId }) =>
          !error || [403, 404].includes(error.status) ? scheduleTags(scheduleId) : [],
      }),

      deleteSchedule: build.mutation({
        query: ({ projectId, scheduleId }) => ({
          url: schedulePath(projectId, scheduleId),
          method: 'DELETE',
        }),
        invalidatesTags: (_, error) => (error ? [] : [listTag]),
      }),

      // Lazy use only. A function responseHandler also runs for error responses, so branch on ok
      // to keep the server's JSON error in error.data (buildErrorMessage reads it).
      // ids exports only these schedules (one schedule from a row menu); no ids exports the project
      exportSchedules: build.query({
        query: ({ projectId, ids }) => ({
          url: `${schedulesPath(projectId)}/export`,
          params: ids?.length ? { ids: ids.join(',') } : undefined,
          responseHandler: async response =>
            response.ok
              ? {
                  blob: await response.blob(),
                  filename: getFilenameFromContentDisposition(
                    response.headers.get('content-disposition') || '',
                    `schedules_${projectId}.yaml`,
                  ),
                }
              : response.json(),
        }),
        keepUnusedDataFor: 0,
      }),

      importSchedules: build.mutation({
        query: ({ projectId, file }) => {
          const body = new FormData();
          body.append('file', file);
          return {
            url: `${schedulesPath(projectId)}/import`,
            method: 'POST',
            body,
            formData: true,
          };
        },
        invalidatesTags: (result, error) =>
          !error && (result?.created?.length || result?.updated?.length) ? [listTag] : [],
      }),

      // Project setting "Run without approval"; read by any member
      getScheduleSettings: build.query({
        query: ({ projectId }) => ({ url: `${schedulesPath(projectId)}/settings` }),
        providesTags: (_, _error, { projectId }) => [{ type: SCHEDULE_SETTINGS_TAG, id: projectId }],
      }),

      // Project admin only. Optimistic so the checkbox does not flicker back; the list refetch
      // gives the schedule form the new run_without_asking_allowed flag.
      updateScheduleSettings: build.mutation({
        // Each control sends only its own key; the API keeps a key the body leaves out (#7400)
        query: ({ projectId, allowRunWithoutAsking, webhookMaxConcurrentRuns }) => ({
          url: `${schedulesPath(projectId)}/settings`,
          method: 'PUT',
          body: {
            ...(allowRunWithoutAsking !== undefined && { allow_run_without_asking: allowRunWithoutAsking }),
            ...(webhookMaxConcurrentRuns !== undefined && {
              webhook_max_concurrent_runs: webhookMaxConcurrentRuns,
            }),
          },
        }),
        async onQueryStarted(
          { projectId, allowRunWithoutAsking, webhookMaxConcurrentRuns },
          { dispatch, queryFulfilled },
        ) {
          const patch = dispatch(
            scheduleApi.util.updateQueryData('getScheduleSettings', { projectId }, draft => {
              if (allowRunWithoutAsking !== undefined) draft.allow_run_without_asking = allowRunWithoutAsking;
            }),
          );
          try {
            await queryFulfilled;
          } catch {
            patch.undo();
            return;
          }
          // The cap is written only once accepted: an optimistic value and its undo would reset the field's draft
          if (webhookMaxConcurrentRuns !== undefined) {
            dispatch(
              scheduleApi.util.updateQueryData('getScheduleSettings', { projectId }, draft => {
                draft.webhook_max_concurrent_runs = webhookMaxConcurrentRuns;
              }),
            );
          }
        },
        invalidatesTags: (_, error) => (error ? [] : [listTag]),
      }),
    }),
  });

export const {
  useGetScheduleQuery,
  useGetScheduleRunsQuery,
  useGetScheduleRunQuery,
  useGetScheduleListQuery,
  useCreateScheduleMutation,
  useCheckScheduleConnectionsMutation,
  useCheckScheduleRiskMutation,
  useGetToolkitIndexOptionsQuery,
  useDecideRunWithoutChatMutation,
  useRunScheduleMutation,
  useStartDraftTestRunMutation,
  useDecideTestRunWithoutChatMutation,
  useGetDraftTestRunsQuery,
  useGetDraftTestRunQuery,
  useUpdateScheduleMutation,
  usePauseScheduleMutation,
  useResumeScheduleMutation,
  useChangeScheduleOwnerMutation,
  useChangeWebhookSecretMutation,
  useDeleteScheduleMutation,
  useLazyExportSchedulesQuery,
  useImportSchedulesMutation,
  useGetScheduleSettingsQuery,
  useUpdateScheduleSettingsMutation,
} = scheduleApi;
