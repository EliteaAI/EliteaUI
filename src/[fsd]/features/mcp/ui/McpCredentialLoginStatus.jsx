import { memo, useMemo } from 'react';

import { useSelector } from 'react-redux';

import McpSavedLoginStatus from '@/[fsd]/features/mcp/ui/McpSavedLoginStatus';

const SAVE_FIRST = 'Save the credential first, then connect: the login must match the saved settings.';

const McpCredentialLoginStatus = memo(props => {
  const { credential, hasUnsavedChanges, startLogin, onLoginStarted, onLoginChange } = props;
  const { personal_project_id } = useSelector(state => state.user);
  const { uuid, project_id, elitea_title, data } = credential;

  const loginAsToolkit = useMemo(
    () => ({
      type: 'mcp',
      name: elitea_title,
      settings: {
        url: data?.url,
        mcp_login_configuration: {
          elitea_title,
          configuration_uuid: uuid,
          private: project_id === personal_project_id,
        },
      },
    }),
    [data?.url, elitea_title, uuid, project_id, personal_project_id],
  );

  return (
    <McpSavedLoginStatus
      toolkit={loginAsToolkit}
      blockedHint={hasUnsavedChanges ? SAVE_FIRST : ''}
      startLogin={startLogin}
      onLoginStarted={onLoginStarted}
      onLoginChange={onLoginChange}
    />
  );
});

McpCredentialLoginStatus.displayName = 'McpCredentialLoginStatus';

export default McpCredentialLoginStatus;
