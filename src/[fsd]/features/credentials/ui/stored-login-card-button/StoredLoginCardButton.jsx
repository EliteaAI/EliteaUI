import { memo } from 'react';

import { Box, Button, Tooltip } from '@mui/material';

import { StoredLoginHelpers } from '@/[fsd]/features/credentials/lib/helpers';
import { useStoredOAuthLogin } from '@/[fsd]/features/credentials/lib/hooks';
import { McpAuthModal } from '@/[fsd]/features/mcp';
import OfflineIcon from '@/assets/offline-icon.svg?react';
import OnlineIcon from '@/assets/online-icon.svg?react';

// Login state of an Outlook / MS Teams / SharePoint / Dataverse toolkit on its agent or pipeline card
const StoredLoginCardButton = memo(props => {
  const { toolkitType, credentialRef, projectId, toolName, loginExpired, onLoginChange } = props;

  const config = StoredLoginHelpers.getCardStoredLoginConfig(toolkitType);
  const name = toolName || config?.label || toolkitType;

  const {
    credential,
    isConnected: isOnline,
    isBusy,
    canManageLogin,
    login,
    modalProps,
  } = useStoredOAuthLogin({
    configurationType: config?.configurationType ?? toolkitType,
    credentialRef: config ? credentialRef : undefined,
    projectId,
    getAuthority: config?.getAuthority,
    loginExpired,
    onLoginChange,
  });

  if (!config || !StoredLoginHelpers.isStoredLoginCredential(toolkitType, credential)) return null;

  const isLocked = !canManageLogin;

  const statusTip = isLocked
    ? `${name}: ${StoredLoginHelpers.getLockedLoginHint(isOnline)}`
    : isOnline
      ? `${name} is connected`
      : `${name} is not connected. Log in to use.`;

  const styles = storedLoginCardButtonStyles(isOnline);

  return (
    <>
      <Tooltip
        title={statusTip}
        placement="top"
      >
        <Box
          sx={styles.statusIconBox}
          data-testid="stored-login-card-status"
        >
          {!isOnline && (
            <Box component="span">
              <Button
                variant="elitea"
                color="tertiary"
                size="small"
                onClick={login}
                disabled={isBusy || isLocked}
                sx={styles.loginText}
                data-testid="stored-login-card-button"
              >
                Log in
              </Button>
            </Box>
          )}
          <Box
            component={isOnline ? OnlineIcon : OfflineIcon}
            sx={styles.statusIcon}
          />
        </Box>
      </Tooltip>
      <McpAuthModal {...modalProps} />
    </>
  );
});

StoredLoginCardButton.displayName = 'StoredLoginCardButton';

/** @type {MuiSx} */
const storedLoginCardButtonStyles = isOnline => ({
  statusIconBox: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    marginLeft: '0.25rem',
    color: isOnline ? palette.icon.default : palette.icon.attention,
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
});

export default StoredLoginCardButton;
