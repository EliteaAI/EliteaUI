import { memo, useCallback } from 'react';

import { Tooltip, Typography } from '@mui/material';

import { StoredLoginHelpers } from '@/[fsd]/features/credentials/lib/helpers';
import { useStoredOAuthLogin } from '@/[fsd]/features/credentials/lib/hooks';
import { McpAuthModal } from '@/[fsd]/features/mcp';

// "Log in." link of the chat participants panel for an Outlook / MS Teams / Dataverse toolkit.
// The login is saved on the credential, as from the toolkit page, so scheduled runs can use it.
const StoredLoginLink = memo(props => {
  const { toolkitType, credentialRef, projectId, onLoginChange } = props;

  const config = StoredLoginHelpers.getCardStoredLoginConfig(toolkitType);

  const { isBusy, canManageLogin, login, modalProps } = useStoredOAuthLogin({
    configurationType: config?.configurationType ?? toolkitType,
    credentialRef: config ? credentialRef : undefined,
    projectId,
    getAuthority: config?.getAuthority,
    onLoginChange,
  });

  const onClick = useCallback(
    event => {
      event.stopPropagation();
      login();
    },
    [login],
  );
  const stopPropagation = useCallback(event => event.stopPropagation(), []);

  const isBlocked = !canManageLogin;
  const styles = storedLoginLinkStyles();

  return (
    <>
      <Tooltip title={isBlocked ? StoredLoginHelpers.getLockedLoginHint(false) : ''}>
        <Typography
          variant="bodySmall"
          component="span"
          onClick={isBlocked || isBusy ? undefined : onClick}
          onMouseDown={stopPropagation}
          onMouseEnter={stopPropagation}
          onMouseLeave={stopPropagation}
          sx={[styles.linkText, isBlocked && styles.linkTextBlocked]}
          data-testid="stored-login-link"
        >
          {isBusy ? 'Logging in...' : 'Log in.'}
        </Typography>
      </Tooltip>
      <McpAuthModal {...modalProps} />
    </>
  );
});

StoredLoginLink.displayName = 'StoredLoginLink';

/** @type {MuiSx} */
const storedLoginLinkStyles = () => ({
  linkText: ({ palette }) => ({
    textDecoration: 'underline',
    cursor: 'pointer',
    color: palette.primary.main,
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
});

export default StoredLoginLink;
