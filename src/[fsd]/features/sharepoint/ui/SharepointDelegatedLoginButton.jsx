import { memo, useCallback, useMemo } from 'react';

import { Box, Button, Tooltip } from '@mui/material';

import { useTeamLoginAccess } from '@/[fsd]/features/credentials/lib/hooks';
import { McpAuthModal, useConfigOAuthModal, useMcpTokenChange } from '@/[fsd]/features/mcp';
import { useSharepointCheckConnection } from '@/[fsd]/features/sharepoint/lib/hooks/useSharepointCheckConnection.hooks';
import OfflineIcon from '@/assets/offline-icon.svg?react';
import OnlineIcon from '@/assets/online-icon.svg?react';

const SharepointDelegatedLoginButton = memo(props => {
  const { projectId, spConfig, toolName, toolkitId } = props;
  const oauthEndpoint = spConfig?.oauth_discovery_endpoint ?? '';
  const configUuid = spConfig?.configuration_uuid || spConfig?.id;
  const oauthTokenKey = useMemo(
    () => (configUuid && oauthEndpoint ? `${configUuid}:${oauthEndpoint}` : oauthEndpoint),
    [configUuid, oauthEndpoint],
  );

  const { isLoggedIn: isOAuthLoggedIn } = useMcpTokenChange({ serverUrl: oauthTokenKey });
  // Only a project admin signs in on a team credential; the owner of a personal one always may
  const { isBlocked, hint } = useTeamLoginAccess({
    toolkitType: oauthEndpoint ? 'sharepoint' : undefined,
    credentialUuid: spConfig?.configuration_uuid,
    credentialProjectId: spConfig?.configuration_project_id,
  });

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

  const { runCheck, isRunning } = useSharepointCheckConnection({ projectId, spConfig });

  const onLogin = useCallback(() => {
    runCheck(configOAuth.handleConfigAuthRequired, oauthTokenKey);
  }, [runCheck, configOAuth.handleConfigAuthRequired, oauthTokenKey]);

  const statusTip = isOAuthLoggedIn
    ? `${toolName || 'SharePoint'} is connected`
    : isBlocked
      ? `${toolName || 'SharePoint'} is not connected. ${hint}`
      : `${toolName || 'SharePoint'} is not connected. Log in to use.`;

  return (
    <>
      <Tooltip
        title={statusTip}
        placement="top"
      >
        <Box sx={styles.statusIconBox(isOAuthLoggedIn)}>
          {!isOAuthLoggedIn && (
            <Button
              variant="elitea"
              color="tertiary"
              size="small"
              onClick={onLogin}
              disabled={isRunning || isBlocked}
              sx={styles.loginText}
            >
              Log in
            </Button>
          )}
          {isOAuthLoggedIn ? (
            <OnlineIcon style={styles.statusIcon} />
          ) : (
            <OfflineIcon style={styles.statusIcon} />
          )}
        </Box>
      </Tooltip>
      <McpAuthModal {...configOAuth.getModalProps()} />
    </>
  );
});

SharepointDelegatedLoginButton.displayName = 'SharepointDelegatedLoginButton';

/** @type {Object} */
const styles = {
  statusIconBox:
    online =>
    ({ palette }) => ({
      display: 'flex',
      alignItems: 'center',
      marginLeft: '0.25rem',
      color: online ? palette.icon.default : palette.icon.attention,
      gap: '0.5rem',
    }),
  statusIcon: {
    width: '1rem',
    height: '1rem',
  },
  loginText: ({ palette }) => ({
    color: palette.primary.main,
    '&:hover': {
      color: 'primary.dark',
    },
  }),
};

export default SharepointDelegatedLoginButton;
