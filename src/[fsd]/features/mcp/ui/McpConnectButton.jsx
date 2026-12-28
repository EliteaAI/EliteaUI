import { memo, useCallback, useState } from 'react';

import { useSelector } from 'react-redux';

import { useCanManageTeamLogin } from '@/[fsd]/features/credentials/lib/hooks';
import { McpConnectChoiceModal } from '@/[fsd]/features/mcp/ui/modal';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';

const McpConnectButton = memo(props => {
  const { isPrivateOnly = false, isConnecting, disabled = false, onConnect } = props;
  const projectId = useSelectedProjectId();
  const { personal_project_id } = useSelector(state => state.user);
  const { canManageTeamLogin } = useCanManageTeamLogin();
  const [isChoiceOpen, setIsChoiceOpen] = useState(false);

  const isTeamProject = String(projectId) !== String(personal_project_id);

  const onClick = useCallback(() => {
    if (isTeamProject && !isPrivateOnly) setIsChoiceOpen(true);
    else onConnect({ isPrivate: true });
  }, [isTeamProject, isPrivateOnly, onConnect]);
  const onCloseChoice = useCallback(() => setIsChoiceOpen(false), []);
  const onChoose = useCallback(
    choice => {
      setIsChoiceOpen(false);
      onConnect(choice);
    },
    [onConnect],
  );

  return (
    <>
      <Button.BaseBtn
        onClick={onClick}
        disabled={disabled || isConnecting}
        variant={BUTTON_VARIANTS.secondary}
        data-testid="mcp-connect-button"
      >
        {isConnecting ? 'Connecting...' : 'Connect'}
      </Button.BaseBtn>
      {isChoiceOpen && (
        <McpConnectChoiceModal
          open
          canUseProjectLogin={canManageTeamLogin}
          onClose={onCloseChoice}
          onChoose={onChoose}
        />
      )}
    </>
  );
});

McpConnectButton.displayName = 'McpConnectButton';

export default McpConnectButton;
