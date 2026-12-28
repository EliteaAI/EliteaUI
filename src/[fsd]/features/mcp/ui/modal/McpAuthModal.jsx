import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Link,
  Typography,
} from '@mui/material';

import { McpAuthFlowConstants } from '@/[fsd]/features/mcp/lib/constants';
import {
  McpAuthFlowHelpers,
  McpAuthHelpers,
  McpAuthWindowHelpers,
  McpClientRegistrationHelpers,
} from '@/[fsd]/features/mcp/lib/helpers';
import CloseIcon from '@/components/Icons/CloseIcon';

import OAuthFormFields from './OAuthFormFields';

const { MCP_OAUTH_FLOWS, MCP_OAUTH_ERRORS } = McpAuthFlowConstants;

const PRE_REGISTERED_APPLICATION_NOTICE = 'This server requires a pre-registered OAuth application.';
const POPUP_CLOSED_HINT =
  'We have not received your sign-in. If the window is still open, finish there. If it has closed, the sign-in did not complete: click Try again.';

// Microsoft credentials sign in with the user's own Entra app; none of them is an MCP server (#7496)
const MICROSOFT_CREDENTIAL_LABELS = {
  dataverse: 'Dataverse (OneCRM)',
  outlook: 'Outlook',
  teams: 'MS Teams',
  sharepoint: 'SharePoint',
  ms_graph: 'Microsoft Graph',
};
// The toolkit needs exactly the scopes the server sent, so an edit could only break the login
const FIXED_SCOPE_CREDENTIAL_TYPES = new Set(['dataverse']);

const describeRequestedCredentials = ({ needClientId, needsClientSecret, mustEnterClientSecret }) => {
  if (needClientId && mustEnterClientSecret) return 'Please provide your client credentials.';
  if (needClientId && needsClientSecret) {
    return 'Please provide its Client ID, and its Client Secret if the application has one.';
  }
  if (needClientId) return 'Please provide its Client ID.';
  if (mustEnterClientSecret) return 'Please provide its Client Secret.';
  return 'Provide its Client Secret if the application has one.';
};

const convertScopes = scopes => {
  if (Array.isArray(scopes)) return scopes.join(' ').trim();
  if (typeof scopes === 'string') return scopes;
  // Prevent objects or other non-string values from rendering as [object Object]
  return '';
};

const McpAuthModal = memo(props => {
  const {
    serverUrl,
    // Credential-scoped token storage key ("<uuid>:<oauth_discovery_endpoint>").
    // When provided, token storage/lookup uses this key instead of serverUrl so
    // two credentials sharing the same oauth_discovery_endpoint stay isolated.
    // Falls back to serverUrl when absent (remote MCPs, pre-built MCP flows).
    tokenStorageKey,
    mcpAuthMetadata,
    formClientId = '',
    formClientSecret = '',
    formScopes,
    // Default app mode (#7149): the admin app's secret is resolved server-side from this id
    oauthAppId,
    hasLinkedLogin, // the toolkit has a saved login, so a client remembered in the tab must be that login's own
    hasStoredClientSecret, // #7917: the saved credential holds a secret the server uses at exchange
    // Credential type (teams/outlook/sharepoint) the server checks the app serves
    oauthAppCredentialType,
    // { configurationUuid, configurationProjectId, credentialType } of a saved credential: the backend
    // reads its stored secret, so the form's vault reference is not sent
    credentialRef,
    projectId,
    toolkitId,
    toolkitType, // Pre-built MCP type (e.g., 'mcp_github') - used as storage key
    title, // Optional modal title override (e.g. 'Configuration OAuth')
    saveLogin, // #7643: { configurationUuid } - sign in once for unattended runs; the login stays server-side
    appSignIn, // #7919: { authorizeParams, pkce } of an admin app sign-in
    onSaved,
    open,
    onClose,
    onCancel,
  } = props;

  // The key used for token storage: prefer credential-scoped key when available.
  const storageKey = tokenStorageKey || serverUrl;

  // Derive values from mcpAuthMetadata
  const authServers = mcpAuthMetadata?.authServers;
  const oauthAuthorizationServer = mcpAuthMetadata?.oauthAuthorizationServer;
  const oauthMetadata = mcpAuthMetadata?.oauthMetadata;
  const providedSettings = mcpAuthMetadata?.providedSettings;
  // From the credential form, or from the runtime's sign-in prompt for a Default-app credential
  const effectiveOAuthAppId = oauthAppId || providedSettings?.oauth_app_id;
  const effectiveCredentialType = oauthAppCredentialType || providedSettings?.credential_type;
  const microsoftCredentialLabel = MICROSOFT_CREDENTIAL_LABELS[effectiveCredentialType];
  const isToolkitSignIn = Boolean(effectiveOAuthAppId || microsoftCredentialLabel);
  const isScopeLocked =
    Boolean(effectiveOAuthAppId) || FIXED_SCOPE_CREDENTIAL_TYPES.has(effectiveCredentialType);
  const resourceScopes = mcpAuthMetadata?.resourceScopes;
  const protectedResource = mcpAuthMetadata?.protectedResource;

  // Use provided settings from backend if available, otherwise use form values
  const client_id = providedSettings?.mcp_client_id || formClientId;
  const client_secret = providedSettings?.mcp_client_secret || formClientSecret;
  const scopes = providedSettings?.scopes || formScopes;

  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [scope, setScope] = useState(convertScopes(resourceScopes) || convertScopes(scopes));
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState(false);
  const [popupClosedHint, setPopupClosedHint] = useState(false);
  const [saveCredentials, setSaveCredentials] = useState(false);
  const authWindowRef = useRef(null);
  const attemptRef = useRef(0);
  const stopPopupWatchRef = useRef(null);
  const successTimerRef = useRef(null);
  const isGoneRef = useRef(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    // StrictMode runs the cleanup once and mounts again
    isGoneRef.current = false;
    return () => {
      isGoneRef.current = true;
      stopPopupWatchRef.current?.();
      McpAuthWindowHelpers.closeUnusedAuthPopup(authWindowRef.current);
      // A parent can remove the dialog because the sign-in worked, so the success is still reported
      if (successTimerRef.current) {
        clearTimeout(successTimerRef.current);
        onCloseRef.current?.(true);
      }
    };
  }, []);

  // Check if this is a pre-built MCP
  const isPrebuildMcp = useMemo(() => McpAuthHelpers.isPrebuildMcpType(toolkitType), [toolkitType]);

  const isSavingLogin = Boolean(saveLogin);

  // Load saved credentials when modal opens
  useEffect(() => {
    if (open && (storageKey || isPrebuildMcp)) {
      const savedCreds = isSavingLogin ? null : McpAuthHelpers.getSavedCredentials(storageKey, toolkitType);
      const ownClientId = client_id?.trim();
      const isForAnotherClient = (ownClientId || hasLinkedLogin) && savedCreds?.client_id !== ownClientId;
      if (savedCreds && !isForAnotherClient) {
        setClientId(savedCreds.client_id || '');
        setClientSecret(savedCreds.client_secret || '');
        setSaveCredentials(true);
      } else {
        setClientId('');
        setClientSecret('');
        setSaveCredentials(false);
      }
      setScope(convertScopes(resourceScopes) || convertScopes(scopes));
    }
  }, [
    open,
    storageKey,
    isPrebuildMcp,
    toolkitType,
    scopes,
    resourceScopes,
    isSavingLogin,
    hasLinkedLogin,
    client_id,
  ]);

  useEffect(() => {
    if (!open) return;
    setAuthError('');
    setAuthSuccess(false);
    setPopupClosedHint(false);
  }, [open, storageKey]);

  const availableScopes = useMemo(() => {
    // Prefer resource-level scopes — these are what the MCP resource actually requires.
    // Fall back to auth server scopes, then to form-provided scopes.
    if (resourceScopes?.length > 0) return resourceScopes;
    if (oauthAuthorizationServer?.scopes_supported?.length > 0) {
      return oauthAuthorizationServer.scopes_supported;
    }
    return Array.isArray(scopes) ? scopes : [];
  }, [resourceScopes, oauthAuthorizationServer, scopes]);

  const styles = useMemo(() => {
    const modalStyles = getModalStyles();
    return {
      ...modalStyles,
      description: {
        marginBottom: '1rem',
      },
    };
  }, []);

  const clientRequirements = useMemo(
    () =>
      McpClientRegistrationHelpers.getOAuthClientRequirements(
        oauthAuthorizationServer,
        effectiveOAuthAppId || hasStoredClientSecret
          ? { ...providedSettings, has_mcp_client_secret: true }
          : providedSettings,
      ),
    [oauthAuthorizationServer, providedSettings, effectiveOAuthAppId, hasStoredClientSecret],
  );
  const hasAuthServerMetadata = Boolean(
    oauthAuthorizationServer?.authorization_endpoint &&
    oauthAuthorizationServer?.token_endpoint &&
    authServers?.length,
  );
  const { authFlow, requiresClientSecret, isClientSecretMandatory } = clientRequirements;
  const needClientId = hasAuthServerMetadata && clientRequirements.needClientId && !client_id?.trim();
  const needsClientSecret =
    hasAuthServerMetadata && clientRequirements.needClientSecret && !client_secret?.trim();
  const mustEnterClientSecret = needsClientSecret && isClientSecretMandatory;
  const showsCredentialFields = needClientId || needsClientSecret;

  const descriptionText = useMemo(() => {
    if (providedSettings?.has_pat) {
      return 'The pre-configured access token for this MCP server appears to be expired or invalid. Please update the token in the toolkit settings, or complete OAuth authorization below to use a different authentication method.';
    }
    const AUTH_FLOW_MESSAGES = {
      [MCP_OAUTH_FLOWS.OIDC]: 'Using OIDC flow.',
      [MCP_OAUTH_FLOWS.DCR]: 'Supports automatic client registration.',
      [MCP_OAUTH_FLOWS.PKCE]: 'Using PKCE flow for enhanced security.',
    };
    const selectFlowSuffix = () => {
      if (!hasAuthServerMetadata) return '';
      if (!showsCredentialFields || !requiresClientSecret) return AUTH_FLOW_MESSAGES[authFlow] || '';
      const requestedCredentials = describeRequestedCredentials({
        needClientId,
        needsClientSecret,
        mustEnterClientSecret,
      });
      return `${PRE_REGISTERED_APPLICATION_NOTICE} ${requestedCredentials}`;
    };
    // A Default app (admin OAuth app) sign-in is a toolkit sign-in, not an MCP server's (#7474)
    if (effectiveOAuthAppId) {
      const provider = providedSettings?.provider_label || 'Microsoft';
      return `Sign in with your ${provider} account to use this toolkit. Sign-in settings are managed by your administrator.`;
    }
    if (microsoftCredentialLabel) {
      const requestedCredentials = showsCredentialFields
        ? ` ${describeRequestedCredentials({ needClientId, needsClientSecret, mustEnterClientSecret })}`
        : '';
      return `Sign in with your Microsoft account to connect ${microsoftCredentialLabel}.${requestedCredentials}`;
    }
    const flowSuffix = selectFlowSuffix();
    return `This MCP server requires OAuth authorization to access its tools.${flowSuffix ? ` ${flowSuffix}` : ''}`;
  }, [
    effectiveOAuthAppId,
    microsoftCredentialLabel,
    providedSettings?.has_pat,
    providedSettings?.provider_label,
    hasAuthServerMetadata,
    showsCredentialFields,
    requiresClientSecret,
    needClientId,
    needsClientSecret,
    mustEnterClientSecret,
    authFlow,
  ]);

  const isAuthorizeDisabled = useMemo(() => {
    if ((authLoading && !popupClosedHint) || authSuccess) return true;

    // For pre-built MCPs, storageKey may not be required (backend manages it)
    if (!storageKey && !isPrebuildMcp) return true;

    if (!hasAuthServerMetadata) return true;

    if (needClientId && !clientId?.trim()) return true;
    return !!(mustEnterClientSecret && !clientSecret?.trim());
  }, [
    authLoading,
    popupClosedHint,
    authSuccess,
    storageKey,
    isPrebuildMcp,
    needClientId,
    mustEnterClientSecret,
    clientId,
    clientSecret,
    hasAuthServerMetadata,
  ]);

  const handleCancel = useCallback(() => {
    // The sign-in is already done during the success text, so a close reports it now, not a cancel
    if (successTimerRef.current) {
      clearTimeout(successTimerRef.current);
      successTimerRef.current = null;
      onClose?.(true);
      return;
    }
    // The cancelled flow keeps waiting, so its late result must not reach the dialog
    attemptRef.current += 1;
    stopPopupWatchRef.current?.();
    // Close auth popup window if it's still open
    if (authWindowRef.current && !authWindowRef.current.closed) {
      authWindowRef.current.close();
    }
    authWindowRef.current = null;
    setAuthLoading(false);
    setAuthError('');
    setAuthSuccess(false);
    setPopupClosedHint(false);
    onCancel?.();
  }, [onCancel, onClose]);

  const onAuthorize = useCallback(async () => {
    // For pre-built MCPs, serverUrl may not be available (managed by backend)
    if (!storageKey && !isPrebuildMcp) return;

    // Open popup immediately to prevent browser blocking
    const authWindow = window.open('about:blank', '_blank', 'width=500,height=700');
    if (!authWindow) {
      setAuthError('Popup blocked. Please allow popups for this site and try again.');
      return;
    }
    // Store reference so we can close it if user cancels
    authWindowRef.current = authWindow;
    McpAuthWindowHelpers.showPreparingText(authWindow);
    McpAuthWindowHelpers.detachFromOpener(authWindow);

    setAuthLoading(true);
    setAuthError('');
    setAuthSuccess(false);
    setPopupClosedHint(false);
    // A cancelled flow keeps waiting, so its late result must not reach a newer attempt
    const attempt = ++attemptRef.current;
    stopPopupWatchRef.current?.();
    // The popup can read closed while the sign-in page is still open, so this only adds a hint
    const stopPopupWatch = McpAuthWindowHelpers.watchAuthPopupClosed(authWindow, () =>
      setPopupClosedHint(true),
    );
    stopPopupWatchRef.current = stopPopupWatch;
    try {
      await McpAuthFlowHelpers.startMcpAuthFlow({
        serverUrl: storageKey,
        resourceMetadata: {
          authorization_servers: authServers,
          oauth_authorization_server: oauthAuthorizationServer,
          resource: protectedResource,
        },
        // Pass OAuth metadata for storage (from mcp_authorization_required message)
        oauthMetadata: oauthMetadata || {
          token_endpoint: oauthAuthorizationServer?.token_endpoint,
          grant_types_supported: oauthAuthorizationServer?.grant_types_supported,
        },
        // Use props if provided, otherwise use user input from state
        clientId: client_id?.trim() || clientId,
        clientSecret: client_secret?.trim() || clientSecret,
        scope,
        authWindow, // Pass the pre-opened window
        projectId,
        toolkitId,
        oauthAppId: effectiveOAuthAppId,
        credentialType: effectiveCredentialType,
        credentialRef,
        // Pass toolkitType for pre-built MCPs so tokens are stored under toolkitType key
        toolkitType: isPrebuildMcp ? toolkitType : undefined,
        saveLogin,
        appSignIn,
        // The callback page closes the popup while the token exchange still runs
        onAuthCode: () => {
          stopPopupWatch();
          if (attempt === attemptRef.current) setPopupClosedHint(false);
        },
      });
      if (saveLogin) onSaved?.();

      // The saved login keeps its client on the credential; per-tab remembered clients are left as they are
      if (!saveLogin) {
        // Save credentials if checkbox is checked and user provided them
        const finalClientId = client_id?.trim() || clientId;
        const finalClientSecret = client_secret?.trim() || clientSecret;
        if (saveCredentials && !effectiveOAuthAppId && (finalClientId || finalClientSecret)) {
          McpAuthHelpers.setSavedCredentials({
            serverUrl: storageKey,
            clientId: finalClientId,
            clientSecret: finalClientSecret,
            toolkitType,
          });
        } else if (!saveCredentials) {
          // Remove saved credentials if checkbox is unchecked
          McpAuthHelpers.removeSavedCredentials(storageKey, toolkitType);
        }
      }

      if (attempt !== attemptRef.current) return;
      if (isGoneRef.current) {
        onCloseRef.current?.(true);
        return;
      }
      stopPopupWatch();
      authWindowRef.current = null;
      setAuthError('');
      setPopupClosedHint(false);
      setAuthSuccess(true);
      successTimerRef.current = setTimeout(() => {
        successTimerRef.current = null;
        onClose?.(true);
      }, 1500);
    } catch (error) {
      if (attempt !== attemptRef.current) return;
      stopPopupWatch();
      setPopupClosedHint(false);
      setAuthError(error.message || 'Authorization failed');
      McpAuthWindowHelpers.closeUnusedAuthPopup(authWindowRef.current);
      authWindowRef.current = null;
    } finally {
      if (attempt === attemptRef.current) setAuthLoading(false);
    }
  }, [
    storageKey,
    authServers,
    oauthAuthorizationServer,
    protectedResource,
    oauthMetadata,
    client_id,
    client_secret,
    clientId,
    clientSecret,
    scope,
    saveLogin,
    appSignIn,
    onSaved,
    onClose,
    projectId,
    toolkitId,
    toolkitType,
    isPrebuildMcp,
    saveCredentials,
    effectiveOAuthAppId,
    effectiveCredentialType,
    credentialRef,
  ]);

  const onClientIdChange = useCallback(e => {
    setClientId(e.target.value);
  }, []);

  const onClientSecretChange = useCallback(e => {
    setClientSecret(e.target.value);
  }, []);

  const onScopeChange = useCallback(
    e => {
      // The default app's scopes are set by the administrator; Dataverse needs its scopes as sent
      if (isScopeLocked) return;
      setScope(e.target.value);
    },
    [isScopeLocked],
  );

  const onSaveCredentialsChange = useCallback(e => {
    setSaveCredentials(e.target.checked);
  }, []);

  const handleKeyDown = event => {
    if (event.key === 'Enter' && !isAuthorizeDisabled) {
      event.preventDefault();
      onAuthorize();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      handleCancel();
    }
  };

  return (
    <Dialog
      open={open}
      keepMounted
      onKeyDown={handleKeyDown}
      slotProps={{
        paper: {
          sx: styles.dialogPaper,
        },
      }}
    >
      <DialogTitle
        variant="headingMedium"
        color="text.secondary"
        sx={styles.dialogTitle}
      >
        {title || (isToolkitSignIn ? 'Toolkit Authorization' : 'MCP Authorization')}
        <IconButton
          variant="elitea"
          color="tertiary"
          aria-label="close"
          onClick={handleCancel}
          sx={styles.closeButton}
        >
          <CloseIcon sx={styles.closeButtonIcon} />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={styles.dialogContent}>
        <Typography
          variant="bodyMedium"
          component={'div'}
          sx={styles.description}
        >
          {descriptionText}
        </Typography>
        <Typography
          variant="headingSmall"
          component={'div'}
          sx={styles.serverUrl}
        >
          {'Server: '}
          <Typography
            variant="bodyMedium"
            component={'span'}
          >
            <Link
              href={serverUrl}
              target="_blank"
              rel="noopener noreferrer"
              sx={styles.link}
            >
              {serverUrl}
            </Link>
          </Typography>
        </Typography>
        {hasAuthServerMetadata ? (
          <OAuthFormFields
            clientId={clientId}
            clientSecret={clientSecret}
            scope={scope}
            onClientIdChange={onClientIdChange}
            onClientSecretChange={onClientSecretChange}
            onScopeChange={onScopeChange}
            availableScopes={availableScopes}
            needSecret={needsClientSecret}
            isSecretRequired={mustEnterClientSecret}
            needClientId={needClientId}
            autoFocus={true}
            saveCredentials={saveCredentials}
            onSaveCredentialsChange={onSaveCredentialsChange}
            // A saved login keeps its client on the credential, so a per-tab "remember" makes no sense there
            showSaveCredentials={showsCredentialFields && !saveLogin}
            scopeLocked={isScopeLocked}
            // GitHub Apps: access comes from the App's permissions, the only scope is offline_access (#7923)
            hideScope={providedSettings?.uses_scopes === false}
          />
        ) : (
          // Closing clears the metadata while the dialog is still fading out: that is not a discovery failure
          mcpAuthMetadata && (
            <Typography
              component={'div'}
              variant="bodyMedium"
              sx={styles.errorText}
              data-testid="mcp-auth-metadata-unavailable"
            >
              {MCP_OAUTH_ERRORS.AUTH_SERVER_METADATA_UNAVAILABLE}
            </Typography>
          )
        )}
        {popupClosedHint && (
          <Typography
            component={'div'}
            variant="bodyMedium"
            color="text.secondary"
            sx={styles.hintText}
          >
            {POPUP_CLOSED_HINT}
          </Typography>
        )}
        {authError && (
          <Typography
            component={'div'}
            variant="bodyMedium"
            sx={styles.errorText}
          >
            {authError}
            {authError.includes('Popup blocked') && (
              <>
                <br />
                💡 Please check your browser settings to allow popups for this site, then try again.
              </>
            )}
          </Typography>
        )}
        {authSuccess && (
          <Typography
            variant="bodyMedium"
            component={'div'}
            sx={styles.successText}
          >
            ✓ Authorization successful! You are signed in.
          </Typography>
        )}
      </DialogContent>
      <DialogActions sx={styles.dialogActions}>
        <Button
          variant="elitea"
          color="secondary"
          onClick={handleCancel}
          disabled={authSuccess}
          disableRipple
        >
          Cancel
        </Button>
        <Button
          variant="elitea"
          color="primary"
          onClick={onAuthorize}
          disabled={isAuthorizeDisabled}
          disableRipple
        >
          {popupClosedHint ? 'Try again' : authLoading ? 'Authorizing…' : 'Authorize'}
        </Button>
      </DialogActions>
    </Dialog>
  );
});

/** @type {MuiSx} */
const getModalStyles = () => ({
  dialogPaper: ({ palette, spacing }) => ({
    background: palette.background.default.tertiary,
    borderRadius: spacing(2),
    border: `0.0625rem solid ${palette.border.lines}`,
    boxShadow: palette.boxShadow.default,
    marginTop: 0,
    maxWidth: '35rem',
    marginLeft: 0,
    marginRight: 0,
    marginBottom: 0,
  }),
  dialogTitle: ({ palette, spacing }) => ({
    height: spacing(7.5),
    padding: spacing(2, 2.5, 2, 3),
    borderBottom: `0.0625rem solid ${palette.border.lines}`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  }),
  closeButton: ({ spacing }) => ({
    position: 'absolute',
    right: spacing(2),
    top: spacing(2),
  }),
  closeButtonIcon: {
    fontSize: '1rem',
  },
  dialogContent: ({ palette, spacing }) => ({
    padding: spacing(3),
    paddingTop: `${spacing(3)} !important`,
    backgroundColor: palette.background.default.tertiary,
    borderBottom: `0.0625rem solid ${palette.border.lines}`,
  }),
  dialogActions: ({ palette, spacing }) => ({
    padding: spacing(2, 3),
    backgroundColor: palette.background.default.tertiary,
    justifyContent: 'flex-end',
    gap: spacing(1),
  }),
  serverUrl: ({ palette }) => ({
    color: palette.text.secondary,
  }),
  errorText: ({ palette }) => ({
    color: palette.status.rejected,
    marginTop: '1rem',
  }),
  successText: ({ palette }) => ({
    color: palette.status.published,
    marginTop: '1rem',
  }),
  hintText: {
    marginTop: '1rem',
  },
  link: {
    textDecoration: 'underline',
    '&:hover': {
      cursor: 'pointer',
      textDecoration: 'underline',
    },
  },
});

McpAuthModal.displayName = 'McpAuthModal';

export default McpAuthModal;
