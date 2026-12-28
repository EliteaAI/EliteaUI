import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { useFormikContext } from 'formik';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { Box, Button as MuiButton } from '@mui/material';

import Tooltip from '@/ComponentsLib/Tooltip';
import { useTrackEvent } from '@/GA';
import { LlmModelFormConstants, StoredLoginConstants } from '@/[fsd]/features/credentials/lib/constants';
import {
  CredentialErrorHelpers,
  CredentialHelpers,
  LlmModelFormHelpers,
  StoredLoginHelpers,
} from '@/[fsd]/features/credentials/lib/helpers';
import { McpSavedLoginConstants } from '@/[fsd]/features/mcp/lib/constants';
import { AnalyticConstants } from '@/[fsd]/shared/lib/constants';
import { useFormDirtyExcluding, useProjectType, useToast } from '@/[fsd]/shared/lib/hooks';
import { Button } from '@/[fsd]/shared/ui';
import { useDeleteConfigurationMutation } from '@/api/configurations';
import { PERMISSIONS } from '@/common/constants';
import { ICON_SIZES } from '@/common/designTokens';
import { buildErrorMessage } from '@/common/utils.jsx';
import { StyledCircleProgress } from '@/components/Chat/StyledComponents';
import { useCreateCredential } from '@/hooks/credentials/useCreateCredential';
import { useUpdateCredential } from '@/hooks/credentials/useUpdateCredential.jsx';
import useCheckPermission from '@/hooks/useCheckPermission';
import useNavBlocker from '@/hooks/useNavBlocker';
import { TabBarItems } from '@/pages/Common/Components';
import RouteDefinitions from '@/routes.js';

const { GA_EVENT_NAMES, GA_EVENT_PARAMS } = AnalyticConstants;
const { LLM_MODEL_CONFIGURATION_TYPE, LLM_MODEL_FIELD_ERROR_ATTRIBUTE } = LlmModelFormConstants;

const scrollToFirstLlmModelFieldError = () =>
  requestAnimationFrame(() =>
    document
      .querySelector(`[${LLM_MODEL_FIELD_ERROR_ATTRIBUTE}]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
  );

const CredentialTabBar = memo(props => {
  const {
    credentialDetails,
    onClearCredentialDetails,
    configurationsAsSchema,
    onEnableEditTitle = () => {},
    hasErrors,
    setShowValidation,
    setApiError,
    setValidationErrorMessages,
  } = props;

  const trackEvent = useTrackEvent();

  const formik = useFormikContext();
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();
  const { credential_uid, credentialType } = useParams();
  const { toastSuccess } = useToast();

  const { checkPermission } = useCheckPermission();
  const { projectType } = useProjectType();

  const isEditing = !!credential_uid;

  const [wantToCancel, setWantToCancel] = useState(false);

  const [{ isLoading: isDeleting }] = useDeleteConfigurationMutation();

  // Check if we came from Model Configuration Settings (handle both new and legacy parameter names)
  const isFromModelConfiguration = searchParams.get('from') === 'ai-providers';

  const navigateBack = useCallback(
    (replace = false) => {
      if (isFromModelConfiguration)
        navigate(
          {
            pathname: RouteDefinitions.SettingsWithTab.replace(':tab', 'ai-providers'),
          },
          {
            replace,
            state: {
              expandSection: CredentialHelpers.normalizeCredentialSection(
                credentialType ?? credentialDetails?.section,
              ),
            },
          },
        );
      else
        navigate(
          {
            pathname: RouteDefinitions.CredentialsWithTab.replace(':tab', 'all'),
          },
          {
            replace,
          },
        );
    },
    [isFromModelConfiguration, navigate, credentialType, credentialDetails?.section],
  );

  const toolType = useMemo(() => credentialDetails?.type || '', [credentialDetails?.type]);
  const isLlmModel = toolType === LLM_MODEL_CONFIGURATION_TYPE;

  const { configurationKeys, schemaProperties } = useMemo(() => {
    const configSchema = (configurationsAsSchema || []).find(item => item.type === toolType);

    return {
      configurationKeys: Object.keys(configSchema?.config_schema?.properties?.data?.properties || {}),
      schemaProperties: configSchema?.config_schema?.properties?.data?.properties || {},
    };
  }, [configurationsAsSchema, toolType]);

  const { create, isLoading: isCreateLoading } = useCreateCredential(
    formik,
    credentialDetails,
    configurationKeys,
  );

  const { update, isLoading: isUpdateLoading } = useUpdateCredential(
    formik,
    credentialDetails,
    configurationKeys,
  );

  const isFormDirtyExcluding = useFormDirtyExcluding();
  // A new credential that keeps a server-side login is saved and connected in one step
  const connectAfterSave =
    !isEditing &&
    (toolType === McpSavedLoginConstants.MCP_LOGIN_TYPE ||
      Boolean(StoredLoginHelpers.getCredentialFormLoginConfig(toolType, formik.values?.settings)));

  const isLoading = useMemo(() => isCreateLoading || isUpdateLoading, [isCreateLoading, isUpdateLoading]);
  const isNewLlmModel = isLlmModel && !isEditing;
  // Opened from a toolkit with everything filled in: there is nothing left to type before Save & Connect
  const isFilledInMcpLogin =
    !isEditing &&
    toolType === McpSavedLoginConstants.MCP_LOGIN_TYPE &&
    Boolean(formik.values?.settings?.elitea_title && formik.values?.settings?.url);
  const canAttemptSave = isNewLlmModel || isFilledInMcpLogin || isFormDirtyExcluding;
  const shouldDisableSave = useMemo(
    () => isLoading || !canAttemptSave || (!isLlmModel && hasErrors),
    [isLoading, canAttemptSave, isLlmModel, hasErrors],
  );

  const blockOptions = useMemo(
    () => ({
      blockCondition: !!isFormDirtyExcluding && !wantToCancel,
    }),
    [isFormDirtyExcluding, wantToCancel],
  );

  const onSaveRef = React.useRef(create);
  const onUpdateRef = React.useRef(update);

  useEffect(() => {
    onSaveRef.current = create;
  }, [create]);

  useEffect(() => {
    onUpdateRef.current = update;
  }, [update]);

  useNavBlocker(blockOptions);

  const doSave = useCallback(async () => {
    try {
      const result = await (isEditing ? onUpdateRef : onSaveRef).current();

      if (!result.error) {
        if (!isEditing) {
          trackEvent(GA_EVENT_NAMES.CREDENTIALS_CREATED, {
            [GA_EVENT_PARAMS.CREDENTIALS_TYPE]: projectType === 'private' ? 'private' : 'project',
            [GA_EVENT_PARAMS.TOOLKIT_TYPE]: toolType || 'unknown',
          });
        }
        formik.resetForm();

        toastSuccess(`The credential has been ${isEditing ? 'updated' : 'created'} successfully`);
        // Save & Connect: open the new credential, which starts the sign-in at once (#7917)
        if (connectAfterSave && result.data?.id) {
          setTimeout(() => {
            navigate(
              {
                pathname: RouteDefinitions.EditCredentialFromMain.replace(':tab', 'all').replace(
                  ':credential_uid',
                  result.data.id,
                ),
                search: `?${StoredLoginConstants.CONNECT_AFTER_SAVE_PARAM}=1`,
              },
              { replace: true },
            );
          }, 100);
          return;
        }
        setTimeout(() => {
          navigateBack(true);
        }, 100);
      } else {
        if (typeof result.error?.data?.error === 'string' && result?.error?.data?.field === 'elitea_title')
          onEnableEditTitle?.();

        const newErrors = isLlmModel
          ? LlmModelFormHelpers.mapLlmModelSaveErrorToFields(result.error)
          : CredentialErrorHelpers.extractInformationFromCredentialError({
              error: result.error || {},
              schemaProperties,
              settings: credentialDetails?.settings || {},
            }).newErrors;
        if (Object.keys(newErrors).length > 0) {
          setValidationErrorMessages?.(newErrors);
          setShowValidation?.(true);
          setApiError?.('');
          if (isLlmModel) scrollToFirstLlmModelFieldError();
        } else {
          setApiError?.(buildErrorMessage(result.error) || 'Failed to save credential');
        }
      }
    } catch {
      setApiError('An unexpected error occurred');
    }
  }, [
    isEditing,
    isLlmModel,
    formik,
    toastSuccess,
    trackEvent,
    projectType,
    toolType,
    navigateBack,
    connectAfterSave,
    navigate,
    onEnableEditTitle,
    schemaProperties,
    credentialDetails?.settings,
    setApiError,
    setValidationErrorMessages,
    setShowValidation,
  ]);

  const onClickSave = useCallback(() => {
    if (!hasErrors) {
      doSave();
      return;
    }
    setShowValidation(true);
    if (isLlmModel) scrollToFirstLlmModelFieldError();
  }, [hasErrors, isLlmModel, setShowValidation, doSave]);

  const onCancel = useCallback(() => {
    setWantToCancel(true);
  }, [setWantToCancel]);

  useEffect(() => {
    if (wantToCancel) {
      onClearCredentialDetails();
      formik.resetForm();
      setWantToCancel(false);
    }
  }, [onClearCredentialDetails, wantToCancel, formik, navigateBack]);

  return (
    <>
      <TabBarItems>
        <Tooltip
          title="Save credential"
          placement="top"
        >
          <Box component="span">
            <MuiButton
              variant="elitea"
              color="primary"
              data-testid="credential-form-save-button"
              disabled={shouldDisableSave || isDeleting || !checkPermission(PERMISSIONS.configuration.update)}
              onClick={onClickSave}
            >
              {connectAfterSave ? 'Save & Connect' : 'Save'}
              {isLoading && <StyledCircleProgress size={ICON_SIZES.XL} />}
            </MuiButton>
          </Box>
        </Tooltip>
        <Button.DiscardButton
          title={isEditing ? 'Discard' : 'Cancel'}
          disabled={isLoading || isDeleting || !isFormDirtyExcluding}
          onDiscard={onCancel}
          dataTestId="credential-form-discard-button"
          modalDataTestId="credential-discard-confirm-modal"
          confirmButtonDataTestId="credential-discard-confirm-button"
        />
      </TabBarItems>
    </>
  );
});

CredentialTabBar.displayName = 'CredentialTabBar';

export default CredentialTabBar;
