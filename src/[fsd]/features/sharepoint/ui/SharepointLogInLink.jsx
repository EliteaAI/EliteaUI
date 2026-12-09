import { memo, useCallback, useMemo, useState } from 'react';

import { Tooltip, Typography } from '@mui/material';

import { useTeamLoginAccess } from '@/[fsd]/features/credentials/lib/hooks';
import {
  McpAuthHelpers,
  McpAuthModal,
  McpLogoutModal,
  useConfigOAuthModal,
  useMcpTokenChange,
} from '@/[fsd]/features/mcp';
import { getSharepointConnectionTokenKey } from '@/[fsd]/features/sharepoint/lib/helpers';
import { useSharepointCheckConnection } from '@/[fsd]/features/sharepoint/lib/hooks/useSharepointCheckConnection.hooks';
import { useToast } from '@/[fsd]/shared/lib/hooks';

const SharepointLogInLink = memo(props => {
  const { projectId, spConfig, toolkitId } = props;
  const { toastSuccess } = useToast();

  const oauthEndpoint = spConfig?.oauth_discovery_endpoint ?? '';
  const configUuid = spConfig?.configuration_uuid || spConfig?.id;
  const siteUrl = spConfig?.site_url ?? '';
  const connectionTokenKey = useMemo(
    () => getSharepointConnectionTokenKey({ oauthEndpoint, configUuid, siteUrl }),
    [oauthEndpoint, configUuid, siteUrl],
  );

  const { isLoggedIn } = useMcpTokenChange({ serverUrl: connectionTokenKey });
  // Only a project admin signs in on a team credential. A token this browser already holds can still be cleared.
  const { isBlocked, hint } = useTeamLoginAccess({
    toolkitType: oauthEndpoint ? 'sharepoint' : undefined,
    credentialUuid: spConfig?.configuration_uuid,
    credentialProjectId: spConfig?.configuration_project_id,
  });
  const loginBlocked = isBlocked && !isLoggedIn;
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const configOAuth = useConfigOAuthModal({
    credentials: {
      client_id: spConfig?.client_id,
      client_secret: spConfig?.client_secret,
      scopes: spConfig?.scopes,
      oauth_app_id: spConfig?.oauth_app_id,
      credential_type: 'sharepoint',
      configuration_uuid: spConfig?.configuration_uuid,
      configuration_project_id: spConfig?.configuration_project_id,
    },
    toolkitId,
  });

  const authModalProps = useMemo(() => configOAuth.getModalProps(), [configOAuth]);

  const onNonDelegatedSuccess = useCallback(() => {
    if (connectionTokenKey) McpAuthHelpers.setConnectionVerified(connectionTokenKey);
  }, [connectionTokenKey]);

  const { runCheck, isRunning } = useSharepointCheckConnection({
    projectId,
    spConfig,
    onSuccess: !oauthEndpoint ? onNonDelegatedSuccess : undefined,
  });

  const onLogin = useCallback(
    e => {
      e.stopPropagation();
      if (loginBlocked) return;
      runCheck(configOAuth.handleConfigAuthRequired, connectionTokenKey);
    },
    [loginBlocked, runCheck, configOAuth.handleConfigAuthRequired, connectionTokenKey],
  );

  const onLogout = useCallback(e => {
    e.stopPropagation();
    setShowLogoutModal(true);
  }, []);

  const onConfirmLogout = useCallback(() => {
    McpAuthHelpers.logout(connectionTokenKey);
    setShowLogoutModal(false);
    toastSuccess('You have successfully logged out!');
  }, [connectionTokenKey, toastSuccess]);

  const stopPropagation = useCallback(e => e.stopPropagation(), []);

  return (
    <>
      <Tooltip title={loginBlocked ? hint : ''}>
        <Typography
          variant="bodySmall"
          onClick={isLoggedIn ? onLogout : onLogin}
          onMouseDown={stopPropagation}
          onMouseEnter={stopPropagation}
          onMouseLeave={stopPropagation}
          disabled={isRunning || loginBlocked}
          sx={[styles.linkText, loginBlocked && styles.linkTextBlocked]}
        >
          {isLoggedIn ? 'Log out.' : isRunning ? 'Logging in...' : 'Log in.'}
        </Typography>
      </Tooltip>
      <McpAuthModal {...authModalProps} />
      <McpLogoutModal
        serverUrl={connectionTokenKey}
        open={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        onConfirm={onConfirmLogout}
      />
    </>
  );
});

/** @type {MuiSx} */
const styles = {
  linkText: ({ palette }) => ({
    textDecoration: 'underline',
    cursor: 'pointer',
    color: palette.primary.main,
    border: 'none',
    background: 'none',
    padding: 0,
    font: 'inherit',
    display: 'inline',
    '&:hover': {
      color: 'primary.dark',
    },
  }),
  linkTextBlocked: ({ palette }) => ({
    color: palette.text.disabled,
    cursor: 'not-allowed',
    '&:hover': {
      color: palette.text.disabled,
    },
  }),
};

SharepointLogInLink.displayName = 'SharepointLogInLink';

export default SharepointLogInLink;
