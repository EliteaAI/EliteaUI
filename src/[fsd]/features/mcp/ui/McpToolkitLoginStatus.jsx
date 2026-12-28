import { memo, useMemo } from 'react';

import { useFormikContext } from 'formik';

import { McpSavedLoginHelpers } from '@/[fsd]/features/mcp/lib/helpers';
import { useLoadToolsAfterLogin } from '@/[fsd]/features/mcp/lib/hooks';
import McpSavedLoginStatus from '@/[fsd]/features/mcp/ui/McpSavedLoginStatus';
import { useFormDirtyExcluding, useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';

const McpToolkitLoginStatus = memo(props => {
  const { schema, onLoginChange, onToolsLoaded, disabled = false } = props;
  const { values: formValues } = useFormikContext();
  const values = useMemo(() => McpSavedLoginHelpers.withServerUrl(formValues, schema), [formValues, schema]);
  const isFormDirty = useFormDirtyExcluding();
  const projectId = useSelectedProjectId();
  const loadTools = useLoadToolsAfterLogin({ values, projectId, isFormDirty, onToolsLoaded });

  return (
    <McpSavedLoginStatus
      values={values}
      isLoginExpected={Boolean(schema?.metadata?.mcp_server_url)}
      onLoginChange={onLoginChange}
      onLoginSaved={loadTools}
      disabled={disabled}
    />
  );
});

McpToolkitLoginStatus.displayName = 'McpToolkitLoginStatus';

export default McpToolkitLoginStatus;
