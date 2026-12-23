import { memo } from 'react';

import { EditEntityButton } from '@/[fsd]/entities/edit-entity-with-ai';
import { PERMISSIONS } from '@/common/constants';

import AIEditPipelineModal from './AIEditPipelineModal';
import BuildPipelineWithAiModal from './BuildPipelineWithAiModal';

// On the create page the window builds a new pipeline; on an existing pipeline it edits it
const AIEditPipelineButton = memo(props => {
  const { label, isCreateMode = false, onVersionCreated, hideSaveAsVersion = false } = props;
  return (
    <EditEntityButton
      permission={PERMISSIONS.applications.update}
      buttonTestId="edit-pipeline-with-ai-button"
      label={label}
      renderModal={({ open, onClose }) =>
        isCreateMode ? (
          <BuildPipelineWithAiModal
            open={open}
            onClose={onClose}
          />
        ) : (
          <AIEditPipelineModal
            open={open}
            onClose={onClose}
            onVersionCreated={onVersionCreated}
            hideSaveAsVersion={hideSaveAsVersion}
          />
        )
      }
    />
  );
});

AIEditPipelineButton.displayName = 'AIEditPipelineButton';

export default AIEditPipelineButton;
