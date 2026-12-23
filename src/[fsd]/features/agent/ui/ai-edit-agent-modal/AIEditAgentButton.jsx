import { memo } from 'react';

import { EditEntityButton } from '@/[fsd]/entities/edit-entity-with-ai';
import { PERMISSIONS } from '@/common/constants';

import AIEditAgentModal from './AIEditAgentModal';

const AIEditAgentButton = memo(props => {
  const { onVersionCreated, hideSaveAsVersion = false } = props;

  return (
    <EditEntityButton
      permission={PERMISSIONS.applications.update}
      buttonTestId="edit-agent-with-ai-button"
      renderModal={({ open, onClose }) => (
        <AIEditAgentModal
          open={open}
          onClose={onClose}
          onVersionCreated={onVersionCreated}
          hideSaveAsVersion={hideSaveAsVersion}
        />
      )}
    />
  );
});

AIEditAgentButton.displayName = 'AIEditAgentButton';

export default AIEditAgentButton;
