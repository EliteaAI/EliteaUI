import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { getIn, useFormikContext } from 'formik';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';

import { Box, CircularProgress, Typography } from '@mui/material';

import Tooltip from '@/ComponentsLib/Tooltip';
import { useOAuthAppListQuery } from '@/[fsd]/features/credentials/api/oauthAppsApi';
import {
  ConfigurationTitlesConstants,
  LlmModelFormConstants,
  StoredLoginConstants,
} from '@/[fsd]/features/credentials/lib/constants';
import {
  CredentialProbeHelpers,
  OAuthAppHelpers,
  StoredLoginHelpers,
} from '@/[fsd]/features/credentials/lib/helpers';
import { useCredentialPageStoredLogin } from '@/[fsd]/features/credentials/lib/hooks';
import { CredentialLogoutModal, LlmModelForm } from '@/[fsd]/features/credentials/ui';
import { CREDENTIALS_TOUR_TARGET_IDS } from '@/[fsd]/features/interactive-tours/lib/constants';
import { McpSavedLoginConstants } from '@/[fsd]/features/mcp/lib/constants';
import { McpAuthFlowHelpers, McpAuthHelpers, McpSavedLoginHelpers } from '@/[fsd]/features/mcp/lib/helpers';
import { useConfigOAuthModal, useMcpTokenChange } from '@/[fsd]/features/mcp/lib/hooks';
import { McpAuthModal, McpCredentialLoginStatus } from '@/[fsd]/features/mcp/ui';
import { ToolComponentHelpers } from '@/[fsd]/features/toolkits/lib/helpers';
import { ToolkitForm } from '@/[fsd]/features/toolkits/ui';
import { useFormDirtyExcluding, useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { Button, Chip } from '@/[fsd]/shared/ui';
import { FormViewToggle } from '@/[fsd]/shared/ui/tab-group-button';
import { PUBLIC_PROJECT_ID, ToolkitViewOptions } from '@/common/constants';
import { updateObjectByPath } from '@/common/utils.jsx';
import useCreateConfiguration from '@/hooks/application/useCreateConfiguration';
import { ToolTypes } from '@/pages/Applications/Components/Tools/consts';

const { Create_Personal_Title, Create_Project_Title, Manual_Title } = ConfigurationTitlesConstants;

const CredentialForm = memo(props => {
  const {
    credentialDetails,
    onChangeCredentialDetail,
    isViewToggleVisible = true,
    showOnlyRequiredFields = false,
    showOnlyConfigurationFields = false,
    showNameFieldForcedly = false,
    showToolkitIcon = false,
    isConfigurationDataLoading,
    configurationsAsSchema,
    toolErrors,
    setToolErrors,
    showValidation,
    setShowValidation,
    validationErrorMessages,
    setValidationErrorMessages,
    apiError,
    setApiError,
    // Reloads the credential after the server saved or removed its login
    onLoginSaved,
  } = props;
  const { toastSuccess } = useToast();
  const [view, setView] = useState(ToolkitViewOptions.Form);
  const {
    setFieldValue,
    setValues,
    resetForm,
    values: formikValues,
    initialValues: formikInitialValues,
    errors: formikErrors,
    touched: formikTouched,
    isSubmitting: formikIsSubmitting,
    submitCount: formikSubmitCount,
    status: formikStatus,
  } = useFormikContext();
  const formikStateRef = useRef({});
  formikStateRef.current = {
    values: formikValues,
    initialValues: formikInitialValues,
    errors: formikErrors,
    touched: formikTouched,
    isSubmitting: formikIsSubmitting,
    submitCount: formikSubmitCount,
    status: formikStatus,
  };

  const [searchParams, setSearchParams] = useSearchParams();

  const { personal_project_id } = useSelector(state => state.user);
  const selectedProjectId = useSelectedProjectId();
  // Teams/Outlook/SharePoint credentials are never shared: every project uses the admin's OAuth app instead
  const excludedFields = useMemo(() => {
    const isOAuthAppCredential = OAuthAppHelpers.isOAuthAppCredentialType(credentialDetails?.type);
    return selectedProjectId !== PUBLIC_PROJECT_ID || isOAuthAppCredential ? ['shared'] : [];
  }, [selectedProjectId, credentialDetails?.type]);

  const toolType = useMemo(() => {
    return credentialDetails?.type || '';
  }, [credentialDetails?.type]);

  const toolSchema = useMemo(() => {
    return credentialDetails?.schema;
  }, [credentialDetails?.schema]);

  const checkConnectionConfig = useMemo(() => {
    return toolSchema?.metadata?.check_connection;
  }, [toolSchema?.metadata?.check_connection]);

  const isTestConnectionAllowed = useMemo(() => {
    if (!credentialDetails?.has_test_connection) return false;

    const enabledWhen = checkConnectionConfig?.enabled_when;
    if (!enabledWhen) return true;

    const requiredFields = enabledWhen?.all_fields_set;
    if (!Array.isArray(requiredFields) || requiredFields.length === 0) return true;

    return requiredFields.every(fieldKey => {
      const value = credentialDetails?.settings?.[fieldKey];
      if (value === null || value === undefined) return false;
      if (typeof value === 'string') return value.trim().length > 0;
      return true;
    });
  }, [
    checkConnectionConfig?.enabled_when,
    credentialDetails?.has_test_connection,
    credentialDetails?.settings,
  ]);

  const isMcpLogin = toolType === McpSavedLoginConstants.MCP_LOGIN_TYPE;
  const isLlmModelForm = toolType === LlmModelFormConstants.LLM_MODEL_CONFIGURATION_TYPE;

  const ToolComponent = useMemo(() => {
    if (searchParams.get('forceCustom') === 'true' || view === ToolkitViewOptions.Json) {
      return ToolkitForm.ToolCustom;
    }
    if (isLlmModelForm) {
      return LlmModelForm;
    }
    const toolTypedComponent = ToolComponentHelpers.getToolComponent(toolType, toolSchema, true);
    return toolTypedComponent;
  }, [searchParams, view, toolType, toolSchema, isLlmModelForm]);
  const rendersOwnConnectionTest = ToolComponent === LlmModelForm;

  const [configurationErrors, setConfigurationErrors] = useState({});
  const [showConfigurationValidateError, setShowConfigurationValidateError] = useState(false);
  const [configurationName, setConfigurationName] = useState(credentialDetails?.settings?.title || '');
  const [configuration, setConfiguration] = useState({
    elitea_title: credentialDetails?.settings?.elitea_title || Manual_Title,
    private: credentialDetails?.settings?.private,
  });

  const editField = useCallback(
    async (field, value, replace) => {
      setValidationErrorMessages(prevState => {
        const fieldName = field.replace('settings.', '');
        if (prevState[fieldName]) {
          const updatedMessages = { ...prevState };
          delete updatedMessages[fieldName];
          return updatedMessages;
        }
        return prevState;
      });
      onChangeCredentialDetail(prevState => {
        return updateObjectByPath(prevState || {}, field, value, replace);
      });

      await setFieldValue(field, value);
    },
    [onChangeCredentialDetail, setFieldValue, setValidationErrorMessages],
  );

  // A value the form fills in on its own (e.g. the admin's default OAuth app) is not a user edit:
  // it also goes into Formik's baseline, so it never marks the form dirty or blocks leaving after save.
  const setDefaultField = useCallback(
    (field, value) => {
      const state = formikStateRef.current;
      const same = current => JSON.stringify(current) === JSON.stringify(value);
      // Already the baseline and the value: nothing to move (e.g. re-fired after a save)
      if (same(getIn(state.initialValues, field)) && same(getIn(state.values, field))) return;
      onChangeCredentialDetail(prevState => updateObjectByPath(prevState || {}, field, value));
      // resetForm moves Formik's baseline; the user's own edits stay dirty against it
      const values = updateObjectByPath(state.values || {}, field, value);
      const initialValues = updateObjectByPath(state.initialValues || {}, field, value);
      // A second call in the same tick builds on this one, not on the last render
      formikStateRef.current = { ...state, values, initialValues };
      // Keep touched/errors/submit state: only the baseline moves
      resetForm({
        values: initialValues,
        errors: state.errors,
        touched: state.touched,
        isSubmitting: state.isSubmitting,
        submitCount: state.submitCount,
        status: state.status,
      });
      // Re-apply the user's own edits on top of the new baseline, in one update
      setValues(values, false);
    },
    [onChangeCredentialDetail, resetForm, setValues],
  );

  const onSaveConfiguration = useCallback(
    async config => {
      setConfiguration({
        elitea_title: config?.settings?.elitea_title,
        private: config?.project_id === personal_project_id,
      });
      if (config?.project_id) {
        // Update the settings without triggering form dirty state
        onChangeCredentialDetail(prevState => {
          return {
            ...prevState,
            settings: {
              ...(prevState?.settings || {}),
              elitea_title: config?.settings?.elitea_title,
              private: config?.project_id === personal_project_id,
            },
          };
        });
      }
    },
    [onChangeCredentialDetail, personal_project_id],
  );
  // Use configuration type directly for useCreateConfiguration
  const configurationType = useMemo(() => credentialDetails?.type, [credentialDetails?.type]);

  // Config OAuth: when check_connection returns requires_authorization, open modal; on success retry test connection
  const onTestConnectionRef = useRef();
  const storedLoginRef = useRef();
  const isFormDirtyRef = useRef(false);
  // A saved credential with no unsaved edits is tested by reference; anything else by the typed values
  const isFormDirty = useFormDirtyExcluding();
  useEffect(() => {
    isFormDirtyRef.current = isFormDirty;
  }, [isFormDirty]);
  const configurationUuid = CredentialProbeHelpers.getProbeConfigurationUuid(credentialDetails, isFormDirty);
  // The sign-in names the saved credential, so the server reads its secret and the form never sends one.
  // Unrelated unsaved edits keep the reference; a changed sign-in setting or a typed secret sends no reference.
  const signInConfigurationUuid = CredentialProbeHelpers.getSignInConfigurationUuid(
    credentialDetails,
    isFormDirty,
    formikInitialValues?.settings,
  );
  // `data` is the credential as saved (the form edits `settings`); a stored-login type signs in on the server
  const storedLogin = useCredentialPageStoredLogin({
    credential: credentialDetails?.id ? credentialDetails : null,
  });
  storedLoginRef.current = storedLogin;
  // Jira/Confluence Sign in mode (#7919): the consent page comes from the picked admin app, not a 401
  const isPatCapable = StoredLoginHelpers.isPatCapableType(credentialDetails?.type);
  const appSignInId = isPatCapable ? credentialDetails?.settings?.oauth_app_id : undefined;
  const { data: { apps: signInApps = [] } = {}, isFetching: isFetchingSignInApps } = useOAuthAppListQuery(
    { projectId: credentialDetails?.project_id ?? selectedProjectId, type: credentialDetails?.type },
    { skip: !appSignInId },
  );
  const signInApp = useMemo(() => signInApps.find(app => app.id === appSignInId), [signInApps, appSignInId]);
  const isAppSignIn = Boolean(appSignInId);
  const configOAuth = useConfigOAuthModal({
    // A saved login reports through onSaved: a re-test would see no browser token and reopen the sign-in
    onSuccess: () => {
      if (!storedLoginRef.current?.saveLogin) onTestConnectionRef.current?.();
    },
    onSaved: () => {
      toastSuccess(StoredLoginConstants.LOGIN_SAVED_MESSAGE);
      onLoginSaved?.();
    },
    showSuccessToast: !storedLogin.saveLogin,
    saveLogin: isFormDirty ? undefined : storedLogin.saveLogin,
    credentials: {
      client_id: credentialDetails?.settings?.client_id,
      client_secret: credentialDetails?.settings?.client_secret,
      scopes: credentialDetails?.settings?.scopes,
      oauth_app_id: credentialDetails?.settings?.oauth_app_id,
      credential_type: credentialDetails?.type,
      configuration_uuid: signInConfigurationUuid,
      // Never a guess: a shared credential lives in another project than the open one
      configuration_project_id: signInConfigurationUuid ? credentialDetails?.project_id : undefined,
    },
  });

  // OAuth logout: each credential gets its own token key to prevent cross-credential token sharing.
  // When credential_uid is available (editing an existing credential), compose a per-credential key:
  //   "<configuration_uuid>:<oauth_discovery_endpoint>"
  // We use credentialDetails.uuid (the real UUID) — NOT credential_uid from URL params
  // (which is the integer DB ID) — so the key matches the backend's configuration_uuid
  // that is set during expand_configuration().
  const oauthServerUrl = StoredLoginHelpers.getCredentialAuthority(
    credentialDetails?.type,
    credentialDetails?.settings,
  );
  // Build a credential-scoped key when we have both a UUID and a discovery endpoint.
  const credentialUuid = credentialDetails?.uuid;
  const oauthTokenKey = useMemo(() => {
    if (credentialUuid && oauthServerUrl) {
      return `${credentialUuid}:${oauthServerUrl}`;
    }
    return oauthServerUrl;
  }, [credentialUuid, oauthServerUrl]);
  const { isLoggedIn: isOAuthLoggedIn } = useMcpTokenChange({ serverUrl: oauthTokenKey });
  const isMicrosoftEntraOAuth = useMemo(
    () => McpAuthFlowHelpers.isMicrosoftEntraEndpoint(oauthServerUrl),
    [oauthServerUrl],
  );
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // A team credential's stored login belongs to the project: members see it, only admins change it
  const storedLoginLocked = storedLogin.enabled && !storedLogin.canManageLogin;
  // A stored-login type is connected only by its saved login; the browser holds no token for it (#7917)
  const showsLoggedIn = storedLogin.enabled ? storedLogin.hasStoredLogin : isOAuthLoggedIn;
  const onConfigAuthRequired = useCallback(
    (...args) => {
      if (storedLoginLocked) {
        setApiError(StoredLoginHelpers.getLockedLoginHint(false));
        return;
      }
      // The saved login must match the saved settings, so unsaved edits are saved first
      if (storedLogin.enabled && isFormDirtyRef.current) {
        setApiError('Save the credential first, then connect: the login must match the saved settings.');
        return;
      }
      configOAuth.handleConfigAuthRequired(...args);
    },
    [storedLoginLocked, storedLogin.enabled, setApiError, configOAuth],
  );

  const onAppSignIn = useCallback(() => {
    setApiError('');
    if (!credentialDetails?.uuid) {
      setApiError('Save the credential first, then sign in.');
      return;
    }
    const prompt = StoredLoginHelpers.buildAppSignInPrompt(signInApp);
    if (!prompt) {
      setApiError('The selected sign-in app is not available. Pick another app or use a token.');
      return;
    }
    onConfigAuthRequired(
      prompt,
      prompt.auth_metadata.server_url,
      `${credentialDetails.uuid}:${signInApp.id}`,
      StoredLoginHelpers.buildAppSignInOptions(signInApp),
    );
  }, [credentialDetails?.uuid, signInApp, onConfigAuthRequired, setApiError]);

  const onConfirmLogout = useCallback(async () => {
    if (!(await storedLogin.removeLogin())) return;
    McpAuthHelpers.logout(oauthTokenKey);
    setShowLogoutModal(false);
    toastSuccess('You have successfully logged out!');
    if (storedLogin.enabled) onLoginSaved?.();
  }, [oauthTokenKey, storedLogin, toastSuccess, onLoginSaved]);

  const onLogout = useCallback(() => {
    setShowLogoutModal(true);
  }, []);

  const onCloseLogoutModal = useCallback(() => {
    setShowLogoutModal(false);
  }, []);
  const { onTestConnection, isTestingConnection } = useCreateConfiguration({
    type: configurationType,
    configuration,
    configurationName,
    settings: credentialDetails?.settings,
    onSaveConfiguration,
    setShowConfigurationValidateError,
    configurationErrors,
    configurationsAsSchema,
    setValidationErrorMessages,
    setShowValidation,
    setTestConnectionError: setApiError,
    onConfigAuthRequired,
    // Pass the credential-scoped token key so the correct token is fetched/stored
    oauthTokenKey,
    configurationUuid,
  });
  useEffect(() => {
    onTestConnectionRef.current = onTestConnection;
  }, [onTestConnection]);

  // Save & Connect: the flag is read once and dropped at once, so a reload never repeats the sign-in
  const [connectPending, setConnectPending] = useState(
    () => searchParams.get(StoredLoginConstants.CONNECT_AFTER_SAVE_PARAM) === '1',
  );
  const onLoginStarted = useCallback(() => setConnectPending(false), []);
  useEffect(() => {
    if (searchParams.get(StoredLoginConstants.CONNECT_AFTER_SAVE_PARAM) !== '1') return;
    setSearchParams(
      prev => {
        const next = new URLSearchParams(prev);
        next.delete(StoredLoginConstants.CONNECT_AFTER_SAVE_PARAM);
        return next;
      },
      { replace: true },
    );
  }, [searchParams, setSearchParams]);
  // Starts once the saved credential has loaded; the callbacks change on every render
  useEffect(() => {
    if (!connectPending || !storedLogin.enabled) return;
    setConnectPending(false);
    if (storedLogin.hasStoredLogin || !storedLogin.canManageLogin) return;
    if (!isAppSignIn) {
      onTestConnection();
    } else if (signInApp || !isFetchingSignInApps) {
      // A missing app is reported by onAppSignIn instead of waiting for it forever
      onAppSignIn();
    } else {
      setConnectPending(true);
    }
  }, [
    connectPending,
    storedLogin,
    onTestConnection,
    isAppSignIn,
    signInApp,
    isFetchingSignInApps,
    onAppSignIn,
  ]);

  const onClickTestConnection = useCallback(async () => {
    onTestConnection();
    setValidationErrorMessages({});
    setApiError('');
  }, [onTestConnection, setApiError, setValidationErrorMessages]);

  useEffect(() => {
    // Initialize configuration name from credentialDetails when it changes
    if (credentialDetails?.settings?.title && !configurationName) {
      setConfigurationName(credentialDetails.settings.title);
    }
  }, [credentialDetails?.settings?.title, configurationName]);

  useEffect(() => {
    setConfigurationErrors(prevState => ({
      ...prevState,
      configurationName:
        [Create_Personal_Title, Create_Project_Title, Manual_Title].includes(configuration?.elitea_title) &&
        !configurationName,
    }));
  }, [configuration?.elitea_title, configurationName]);

  useEffect(() => {
    if (
      configuration?.elitea_title !== Create_Personal_Title &&
      configuration?.elitea_title !== Create_Project_Title
    ) {
      setShowConfigurationValidateError(false);
    }
  }, [configuration?.elitea_title]);

  const testConnectionTooltipTitle = useMemo(() => {
    if (!credentialDetails?.has_test_connection) {
      return `${credentialDetails?.check_connection_label || 'Test connection'} is not available for this credential type`;
    }

    if (!isTestConnectionAllowed) {
      return (
        checkConnectionConfig?.disabled_tooltip || 'Test connection is not available for current settings'
      );
    }

    return '';
  }, [
    checkConnectionConfig?.disabled_tooltip,
    credentialDetails?.check_connection_label,
    credentialDetails?.has_test_connection,
    isTestConnectionAllowed,
  ]);

  const styles = credentialFormStyles(isLlmModelForm);

  return isConfigurationDataLoading ? (
    <Box
      sx={{ height: '100%', width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center' }}
    >
      <CircularProgress />
    </Box>
  ) : (
    <Box sx={styles.container}>
      {credentialDetails.type !== ToolTypes.custom.value && !!toolSchema && isViewToggleVisible && (
        <FormViewToggle
          containerSX={styles.formViewToggle}
          view={view}
          onChangeView={setView}
        />
      )}
      {isMcpLogin && credentialDetails?.uuid && (
        <McpCredentialLoginStatus
          credential={credentialDetails}
          hasUnsavedChanges={isFormDirty}
          startLogin={connectPending}
          onLoginStarted={onLoginStarted}
          onLoginChange={onLoginSaved}
        />
      )}
      <Box data-tour={CREDENTIALS_TOUR_TARGET_IDS.form}>
        <ToolComponent
          editToolDetail={credentialDetails}
          // editToolDetail={values}
          setEditToolDetail={onChangeCredentialDetail}
          editField={editField}
          setDefaultField={setDefaultField}
          toolErrors={toolErrors}
          setToolErrors={setToolErrors}
          showValidation={showValidation}
          configurationErrors={configurationErrors}
          setConfigurationErrors={setConfigurationErrors}
          showConfigurationValidateError={showConfigurationValidateError}
          setShowConfigurationValidateError={setShowConfigurationValidateError}
          configurationName={configurationName}
          setConfigurationName={setConfigurationName}
          configuration={configuration}
          setConfiguration={setConfiguration}
          schema={toolSchema}
          showOnlyRequiredFields={showOnlyRequiredFields}
          showOnlyConfigurationFields={showOnlyConfigurationFields}
          showNameFieldForcedly={showNameFieldForcedly}
          showToolkitIcon={showToolkitIcon}
          checkboxAsteriskRequired={false}
          priorityFieldsOrder={['title']}
          fieldNeedToRenderAtBottom={['shared']}
          excludedFields={excludedFields}
          advancedFields={isMcpLogin ? McpSavedLoginConstants.MCP_LOGIN_ADVANCED_FIELDS : undefined}
          isAdvancedInUse={
            isMcpLogin ? McpSavedLoginHelpers.hasOwnOAuthSettings(credentialDetails?.settings) : undefined
          }
          shouldInitRequiredFields={false}
          showSections
          showTools={false}
          validationErrorMessages={validationErrorMessages}
          setValidationErrorMessages={setValidationErrorMessages}
        />
      </Box>
      {!rendersOwnConnectionTest && (
        <Box sx={styles.testConnectionContainer}>
          <Tooltip
            title={testConnectionTooltipTitle}
            placement="bottom"
          >
            <Box
              component="span"
              data-tour={CREDENTIALS_TOUR_TARGET_IDS.testConnection}
            >
              <Button.BaseBtn
                variant="elitea"
                color="secondary"
                onClick={onClickTestConnection}
                disabled={
                  !credentialDetails?.has_test_connection || !isTestConnectionAllowed || isTestingConnection
                }
                loading={isTestingConnection}
              >
                {credentialDetails?.check_connection_label || 'Test connection'}
              </Button.BaseBtn>
            </Box>
          </Tooltip>
          {isAppSignIn && storedLogin.enabled && (
            <Typography
              variant="bodySmall"
              data-testid="credential-sign-in-status"
            >
              {StoredLoginHelpers.getSignInStatusText(storedLogin)}
            </Typography>
          )}
          {isAppSignIn && storedLogin.enabled && (
            <Tooltip
              title={
                storedLoginLocked ? StoredLoginHelpers.getLockedLoginHint(storedLogin.hasStoredLogin) : ''
              }
              placement="bottom"
            >
              <span>
                <Button.BaseBtn
                  variant="elitea"
                  color="secondary"
                  onClick={onAppSignIn}
                  disabled={storedLoginLocked}
                >
                  {StoredLoginHelpers.getSignInButtonLabel(storedLogin)}
                </Button.BaseBtn>
                {storedLogin.hasStoredLogin && (
                  <Button.BaseBtn
                    variant="elitea"
                    color="secondary"
                    onClick={onLogout}
                    disabled={storedLoginLocked}
                  >
                    Log out
                  </Button.BaseBtn>
                )}
              </span>
            </Tooltip>
          )}
          {!isAppSignIn && oauthTokenKey && (
            <Tooltip
              title={
                storedLoginLocked ? StoredLoginHelpers.getLockedLoginHint(storedLogin.hasStoredLogin) : ''
              }
              placement="bottom"
            >
              <span>
                {showsLoggedIn ? (
                  <Button.BaseBtn
                    variant="elitea"
                    color="secondary"
                    onClick={onLogout}
                    disabled={storedLoginLocked}
                  >
                    Logout
                  </Button.BaseBtn>
                ) : (
                  <Button.BaseBtn
                    variant="elitea"
                    color="secondary"
                    onClick={onClickTestConnection}
                    disabled={isTestingConnection || storedLoginLocked}
                  >
                    Login
                  </Button.BaseBtn>
                )}
              </span>
            </Tooltip>
          )}
        </Box>
      )}
      {apiError && (
        <Typography
          variant="bodyMedium"
          component="div"
          sx={styles.errorMessage}
          data-testid="credential-form-api-error-message"
        >
          {typeof apiError === 'string' ? apiError : apiError.message}
          {apiError?.code && (
            <Chip.ErrorCodeChip
              code={apiError.code}
              testId="credential-form-api-error-code"
            />
          )}
        </Typography>
      )}
      <McpAuthModal {...configOAuth.getModalProps()} />
      <CredentialLogoutModal
        open={showLogoutModal}
        isMicrosoftEntra={isMicrosoftEntraOAuth}
        onClose={onCloseLogoutModal}
        onConfirm={onConfirmLogout}
      />
    </Box>
  );
});

CredentialForm.displayName = 'CredentialForm';

/** @type {MuiSx} */
const credentialFormStyles = isLlmModelForm => ({
  container: {
    maxWidth: '40.1875rem',
    margin: '0.75rem auto 0',
    position: 'relative',
    height: '100%',
    ...(isLlmModelForm && { height: 'auto', minHeight: '100%', paddingBottom: '1.5rem' }),
  },
  formViewToggle: {
    marginBottom: '1.5rem',
  },
  testConnectionContainer: {
    display: 'flex',
    marginTop: isLlmModelForm ? '1rem' : '2rem',
    marginLeft: isLlmModelForm ? '2.25rem' : '0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: '0.5rem',
  },
  errorMessage: {
    marginTop: '.5rem',
    paddingLeft: '0.25rem',
    color: ({ palette }) => `${palette.error.main}`,
  },
});

export default CredentialForm;
