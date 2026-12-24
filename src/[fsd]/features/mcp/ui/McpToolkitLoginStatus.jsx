import { memo } from 'react';

import { useFormikContext } from 'formik';

import { useLoadToolsAfterLogin } from '@/[fsd]/features/mcp/lib/hooks';
import McpSavedLoginStatus from '@/[fsd]/features/mcp/ui/McpSavedLoginStatus';
import { useFormDirtyExcluding, useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';

const McpToolkitLoginStatus = memo(props => {
  const { onLoginChange, onToolsLoaded } = props;
  const { values } = useFormikContext();
  const isFormDirty = useFormDirtyExcluding();
  const projectId = useSelectedProjectId();
  const loadTools = useLoadToolsAfterLogin({ values, projectId, isFormDirty, onToolsLoaded });

  return (
    <McpSavedLoginStatus
      values={values}
      onLoginChange={onLoginChange}
      onLoginSaved={loadTools}
    />
  );
});

McpToolkitLoginStatus.displayName = 'McpToolkitLoginStatus';

export default McpToolkitLoginStatus;
