import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useFormikContext } from 'formik';

import { Box, Tooltip, Typography } from '@mui/material';

import { MCP_TOUR_TARGET_IDS } from '@/[fsd]/features/interactive-tours';
import { PAT_REQUIRED_ACTION_HINT } from '@/[fsd]/features/mcp/lib/constants';
import { McpAuthHelpers, McpHeaderAuthHelpers, McpSavedLoginHelpers } from '@/[fsd]/features/mcp/lib/helpers';
import {
  useAutoVerifyMcpConnection,
  useInternalMcpPatStatus,
  useMcpAuthCheck,
  useMcpAuthModal,
  useMcpTokenChange,
} from '@/[fsd]/features/mcp/lib/hooks';
import { McpAuthModal, McpLogoutModal } from '@/[fsd]/features/mcp/ui';
import { useIsFrom, useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import OnlineIcon from '@/assets/online-icon.svg?react';
import RouteDefinitions from '@/routes';

const McpAuthStatus = memo((props = {}) => {
  const { authConfig, browserOnlyNote } = props;
  const { values } = useFormikContext();
  const { id, type: toolkitType, settings: { url, headers } = {} } = values ?? {};
  const { client_id, client_secret, scopes } = McpSavedLoginHelpers.getToolkitOAuthClient(values?.settings);
  const { values: formValues } = useFormikContext();
  const projectId = useSelectedProjectId();

  const isFromCreateMcp = useIsFrom(RouteDefinitions.CreateMCP);
  const { toastSuccess } = useToast();

  // Check if this is a pre-built MCP (e.g., mcp_github)
  const isPrebuildMcp = useMemo(() => McpAuthHelpers.isPrebuildMcpType(toolkitType), [toolkitType]);
  // The runtime sends this header and never starts OAuth; it says nothing about the header being valid (#7988)
  const isHeaderAuthenticated = useMemo(
    () => !authConfig && toolkitType === 'mcp' && McpHeaderAuthHelpers.hasConfiguredAuthorization(headers),
    [authConfig, toolkitType, headers],
  );

  // Use the token change hook to monitor login status.
  // authConfig.tokenOptions overrides the default derivation for non-MCP toolkits (e.g. SharePoint).
  const tokenOptions = useMemo(
    () =>
      authConfig?.tokenOptions ??
      (isPrebuildMcp
        ? { toolkitType }
        : authConfig?.tokenStorageKey
          ? { serverUrl: authConfig.tokenStorageKey }
          : { serverUrl: url }),
    [authConfig, isPrebuildMcp, toolkitType, url],
  );
  const { isLoggedIn: hasLoggedInToMcp } = useMcpTokenChange(tokenOptions);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const automaticallyCheckedToolkitRef = useRef(null);

  const {
    showModal,
    mcpAuthMetadata,
    runtimeServerUrl,
    handleMcpAuthRequired,
    handleCloseModal,
    handleCancelModal,
  } = useMcpAuthModal({
    values,
  });

  // Handle successful connection test (for header-based auth servers without OAuth)
  const handleConnectionSuccess = useCallback(() => {
    if (isPrebuildMcp) {
      McpAuthHelpers.setConnectionVerified(null, toolkitType);
    } else if (url) {
      // Mark server as "connection verified" so UI updates
      McpAuthHelpers.setConnectionVerified(url);
    }
  }, [isPrebuildMcp, toolkitType, url]);

  // Use lightweight MCP auth check hook
  const { runAuthCheck, isRunning } = useMcpAuthCheck({
    toolkitId: id,
    values: formValues,
    onMcpAuthRequired: handleMcpAuthRequired,
    onSuccess: handleConnectionSuccess,
  });

  const { patInvalid } = useInternalMcpPatStatus({ projectId, toolkitType });

  useAutoVerifyMcpConnection({
    values,
    enabled: !isHeaderAuthenticated,
    authConfig,
    isRunning,
    patInvalid,
    runAuthCheck,
  });

  useEffect(() => {
    const toolkitKey = id ? `${projectId}:${id}:${toolkitType}` : null;
    const shouldCheckExistingToolkit =
      toolkitKey &&
      !authConfig &&
      isPrebuildMcp &&
      !hasLoggedInToMcp &&
      !isRunning &&
      !patInvalid &&
      automaticallyCheckedToolkitRef.current !== toolkitKey;

    if (!shouldCheckExistingToolkit) return;

    // Existing pre-built MCPs still use the interactive OAuth flow when needed.
    automaticallyCheckedToolkitRef.current = toolkitKey;
    runAuthCheck();
  }, [
    id,
    projectId,
    toolkitType,
    authConfig,
    isPrebuildMcp,
    hasLoggedInToMcp,
    isRunning,
    patInvalid,
    runAuthCheck,
  ]);

  const styles = getStyles(hasLoggedInToMcp);

  const onConfirmLogout = useCallback(() => {
    const logoutKey = authConfig?.tokenStorageKey ?? authConfig?.serverUrl;
    if (logoutKey) {
      McpAuthHelpers.logout(logoutKey);
    } else if (isPrebuildMcp) {
      McpAuthHelpers.logout(null, toolkitType);
    } else if (url) {
      McpAuthHelpers.logout(url);
    }
    setShowLogoutModal(false);
    toastSuccess('You have successfully logged out!');
  }, [authConfig, isPrebuildMcp, toolkitType, url, toastSuccess]);

  const onLogout = useCallback(() => {
    setShowLogoutModal(true);
  }, []);

  const onLogin = useCallback(() => {
    if (authConfig?.onLogin) {
      // Delegate to the injected handler (e.g. SharePoint HTTP check_connection).
      // Pass handleMcpAuthRequired so the handler can open the OAuth modal on 401.
      authConfig.onLogin(handleMcpAuthRequired);
      return;
    }
    runAuthCheck();
  }, [authConfig, handleMcpAuthRequired, runAuthCheck]);

  const onCloseLogout = useCallback(() => {
    setShowLogoutModal(false);
  }, []);

  // For pre-built MCPs, we don't require URL to show the auth status.
  // authConfig implies an external flow (e.g. SharePoint) that is always capable of login.
  const canLogin = !!(authConfig || isPrebuildMcp || url);
  const isButtonDisabled = !canLogin || isRunning || authConfig?.isRunning || patInvalid;
  const buttonLabel = hasLoggedInToMcp ? 'Logout' : isRunning ? 'Logging in...' : 'Login';

  // For injected auth flows (authConfig), always render regardless of id/create-mode,
  // since the parent (e.g. SharepointOAuthStatus) already gates rendering on OAuth mode.
  const shouldRender = authConfig ? true : hasLoggedInToMcp || (!isFromCreateMcp && id);

  if (isHeaderAuthenticated) {
    return shouldRender ? (
      <Box
        sx={styles.headerAuthContainer}
        data-tour={MCP_TOUR_TARGET_IDS.connectionStatus}
      >
        <Typography
          data-testid="toolkit-connection-status"
          variant="bodySmall"
          sx={styles.headerAuthText}
        >
          Authorization header configured
        </Typography>
      </Box>
    ) : null;
  }

  return shouldRender ? (
    <>
      <Box
        sx={styles.loginStatusContainer}
        data-tour={MCP_TOUR_TARGET_IDS.connectionStatus}
      >
        <Box sx={styles.statusContent}>
          <OnlineIcon style={styles.statusIconOnline} />
          <Typography
            data-testid="toolkit-connection-status"
            variant="bodySmall"
            sx={styles.loginStatusText}
          >
            {hasLoggedInToMcp ? 'Connected!' : 'Not Connected'}
          </Typography>
          {browserOnlyNote && (
            <Tooltip title={browserOnlyNote}>
              <Typography
                variant="bodySmall"
                sx={styles.browserOnlyNote}
                data-testid="toolkit-browser-only-note"
              >
                · Browser only: chats only, not usable by schedules or webhooks
              </Typography>
            </Tooltip>
          )}
        </Box>
        <Tooltip title={patInvalid ? PAT_REQUIRED_ACTION_HINT : ''}>
          <Box component="span">
            <Button.BaseBtn
              onClick={hasLoggedInToMcp ? onLogout : onLogin}
              disabled={isButtonDisabled}
              variant={BUTTON_VARIANTS.secondary}
              data-testid="toolkit-connection-login-button"
            >
              {buttonLabel}
            </Button.BaseBtn>
          </Box>
        </Tooltip>
      </Box>
      {showModal && (
        <McpAuthModal
          serverUrl={authConfig?.serverUrl ?? url ?? runtimeServerUrl}
          tokenStorageKey={authConfig?.tokenStorageKey}
          mcpAuthMetadata={mcpAuthMetadata}
          formClientId={client_id}
          formClientSecret={client_secret}
          formScopes={scopes}
          projectId={projectId}
          toolkitId={id}
          toolkitType={isPrebuildMcp ? toolkitType : undefined}
          open={showModal}
          onClose={handleCloseModal}
          onCancel={handleCancelModal}
        />
      )}
      <McpLogoutModal
        serverUrl={authConfig?.tokenStorageKey ?? authConfig?.serverUrl ?? url ?? runtimeServerUrl}
        toolkitType={isPrebuildMcp ? toolkitType : undefined}
        open={showLogoutModal}
        onClose={onCloseLogout}
        onConfirm={onConfirmLogout}
      />
    </>
  ) : null;
});

/** @type {MuiSx} */
const getStyles = hasLoggedInToMcp => ({
  statusIconOnline: {
    width: '.875rem',
    height: '.875rem',
  },
  statusContent: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    color: hasLoggedInToMcp ? palette.icon.success : palette.icon.attention,
  }),
  loginStatusText: ({ palette }) => ({
    color: hasLoggedInToMcp ? palette.components.mcp.text.loginSuccess : palette.components.mcp.text.logout,
  }),
  headerAuthContainer: ({ palette }) => ({
    marginTop: '1rem',
    marginBottom: '1rem',
    height: '2.75rem',
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    padding: '.5rem 1rem',
    borderRadius: '2.345rem',
    border: `0.0625rem solid ${palette.border.lines}`,
  }),
  headerAuthText: ({ palette }) => ({
    color: palette.text.secondary,
  }),
  browserOnlyNote: ({ palette }) => ({
    color: palette.text.secondary,
  }),
  loginStatusContainer: ({ palette }) => ({
    marginTop: '1rem',
    height: '2.75rem',
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    marginBottom: '1rem',
    padding: '.5rem .5rem .5rem 1rem',
    borderRadius: '2.345rem',
    backgroundColor: hasLoggedInToMcp
      ? palette.components.mcp.background.loginSuccess
      : palette.components.mcp.background.logout,
    border: `0.0625rem solid ${hasLoggedInToMcp ? palette.components.mcp.border.loginSuccess : palette.components.mcp.background.logout}`,
    justifyContent: 'space-between',
  }),
});

McpAuthStatus.displayName = 'McpAuthStatus';

export default McpAuthStatus;
