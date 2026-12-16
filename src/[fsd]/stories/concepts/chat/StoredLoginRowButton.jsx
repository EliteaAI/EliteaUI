// Chat concept: the row's «Log in» of an Outlook, MS Teams, SharePoint or Dataverse toolkit; the same sign-in as the
// «Log in» part of src/[fsd]/features/credentials/ui/stored-login-link/StoredLoginLink.jsx
import { memo, useCallback } from 'react';

import { StoredLoginHelpers } from '@/[fsd]/features/credentials/lib/helpers';
import { useStoredOAuthLogin } from '@/[fsd]/features/credentials/lib/hooks';
import { McpAuthModal } from '@/[fsd]/features/mcp';

import LogInButton from './LogInButton';

const StoredLoginRowButton = memo(props => {
  const { projectId, storedLogin, disabled } = props;
  const config = StoredLoginHelpers.getCardStoredLoginConfig(storedLogin?.toolkitType);

  const { isBusy, canManageLogin, login, modalProps } = useStoredOAuthLogin({
    configurationType: config?.configurationType ?? storedLogin?.toolkitType,
    credentialRef: config ? storedLogin?.credentialRef : undefined,
    projectId,
    getAuthority: config?.getAuthority,
  });

  const onLogin = useCallback(
    event => {
      event.stopPropagation();
      login();
    },
    [login],
  );

  return (
    <>
      <LogInButton
        onClick={onLogin}
        isRunning={isBusy}
        disabled={disabled || !canManageLogin}
      />
      <McpAuthModal {...modalProps} />
    </>
  );
});

StoredLoginRowButton.displayName = 'StoredLoginRowButton';

export default StoredLoginRowButton;
