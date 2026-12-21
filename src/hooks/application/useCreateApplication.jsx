import { useCallback, useEffect } from 'react';

import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import { conversationStartersHelpers } from '@/[fsd]/features/agent/lib/helpers';
// Not the hooks barrel: it re-exports chat hooks that import back into the application hooks
import { useRefetchConversationStartersLimit } from '@/[fsd]/features/agent/lib/hooks/useConversationStartersLimit.hooks';
import { buildApplicationCreatePayload } from '@/[fsd]/features/pipelines/lib/helpers/applicationCreatePayload.helpers';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { useApplicationCreateMutation } from '@/api/applications';
import { PrivateApplicationTabs, SearchParams, ViewMode } from '@/common/constants';
import useSavePipeline from '@/pages/Pipelines/useSavePipeline';
import { actions } from '@/slices/pipeline';

import RouteDefinitions from '../../routes';

const useCreateApplication = (formik, resetBlockNav, options = {}) => {
  const { skipNavigation = false, onSuccess } = options;
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const projectId = useSelectedProjectId();
  const [createRequest, { data, error, isLoading, isError }] = useApplicationCreateMutation();
  const { isFromPipeline, yamlCode, orientation, duplicateNodeError } = useSavePipeline();
  const { toastError } = useToast();
  const { nodes: flowNodes } = useSelector(state => state.pipelineEditor);
  const refetchLimit = useRefetchConversationStartersLimit();
  const create = useCallback(async () => {
    if (duplicateNodeError) {
      toastError(duplicateNodeError);
      return;
    }
    await createRequest({
      projectId,
      ...buildApplicationCreatePayload({
        values: formik.values,
        isPipeline: isFromPipeline,
        yamlCode,
        orientation,
        flowNodes,
      }),
    });
  }, [
    createRequest,
    projectId,
    formik.values,
    isFromPipeline,
    yamlCode,
    duplicateNodeError,
    toastError,
    orientation,
    flowNodes,
  ]);

  // Separate from the effect below: formik changes on every render, and this must run once per error
  useEffect(() => {
    // The limit may have been lowered since the editor opened; show the one the backend applied
    if (conversationStartersHelpers.isConversationStartersLimitError(error)) refetchLimit();
  }, [error, refetchLimit]);

  useEffect(() => {
    if (error) {
      // todo: handle generic errors
      Array.isArray(error.data)
        ? error.data?.forEach(i => {
            // eslint-disable-next-line no-unused-vars
            const { ctx, loc, msg } = i;
            switch (loc[0]) {
              case 'name':
                formik.setFieldError('name', msg);
                break;
              case 'description':
                formik.setFieldError('description', msg);
                break;
              default:
                // eslint-disable-next-line no-console
                console.warn('Unhandled error', i);
            }
          })
        : // eslint-disable-next-line no-console
          console.error(error);
    }
  }, [error, formik]);

  useEffect(() => {
    if (data) {
      const { id } = data;
      const isForPipeline = !!formik.values?.version_details?.pipeline_settings;
      formik.resetForm(data);
      if (isForPipeline) {
        dispatch(actions.resetPipeline());
      }

      // Call custom onSuccess callback if provided (for chat context)
      if (onSuccess) {
        onSuccess(data);
      }

      // Only navigate if not skipped (for standalone pages)
      if (!skipNavigation) {
        const pathname = `${!isForPipeline ? RouteDefinitions.Applications : RouteDefinitions.Pipelines}/${PrivateApplicationTabs[0]}/${id}`;
        const search = `${SearchParams.DestTab}=configuration&name=${encodeURIComponent(data.name)}&${SearchParams.ViewMode}=${ViewMode.Owner}`;
        resetBlockNav?.();
        setTimeout(() => {
          navigate(
            {
              pathname,
              search,
            },
            {
              replace: true,
              state: {
                routeStack: [
                  {
                    breadCrumb: formik.values.name,
                    viewMode: ViewMode.Owner,
                    pagePath: `${pathname}?${search}`,
                  },
                ],
              },
            },
          );
        }, 0);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, skipNavigation, onSuccess]);

  return {
    isLoading,
    create,
    error,
    isError,
  };
};

export default useCreateApplication;
