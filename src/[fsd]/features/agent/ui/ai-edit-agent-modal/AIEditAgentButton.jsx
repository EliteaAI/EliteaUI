import { memo } from 'react';

import { EditEntityButton } from '@/[fsd]/entities/edit-entity-with-ai';
import { PERMISSIONS } from '@/common/constants';

import AIEditAgentModal from './AIEditAgentModal';

const AIEditAgentButton = memo(props => {
  const { onVersionCreated } = props;

  return (
    <EditEntityButton
      permission={PERMISSIONS.applications.update}
      buttonTestId="edit-agent-with-ai-button"
      renderModal={({ open, onClose }) => (
        <AIEditAgentModal
          open={open}
          onClose={onClose}
          onVersionCreated={onVersionCreated}
        />
      )}
    />
  );
});

AIEditAgentButton.displayName = 'AIEditAgentButton';

export default AIEditAgentButton;
