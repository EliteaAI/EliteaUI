import { useMemo } from 'react';

import { McpAuthHelpers } from '@/[fsd]/features/mcp/lib/helpers';
import * as ToolkitFormHelpers from '@/[fsd]/features/toolkits/lib/helpers/toolkitForm.helpers';
import { useValidateToolkitQuery } from '@/api/toolkits';

/**
 * What the validation API of one toolkit (`toolkit_validator`) says about it, shaped like the result of
 * `useToolValidation`, so `ToolValidationBanner` shows it. It works for a toolkit or MCP that is only suggested
 * too, since it needs no saved version. With no `toolkitId` nothing is requested.
 *
 * @returns {{ validationInfo: string, governedRefusal: { message: string, code: string } | undefined,
 *   toolValidationMessage: string, errorType: undefined, isForeignPrivateCredential: boolean }}
 */
export const useToolkitItemValidation = ({ projectId, toolkitId } = {}) => {
  // The same tokens the chat sends, so an OAuth toolkit is not reported as unauthorized
  const mcpTokens = McpAuthHelpers.getAllTokens();

  const { error } = useValidateToolkitQuery(
    { projectId, toolkitId, mcpTokens },
    { skip: !projectId || !toolkitId },
  );

  return useMemo(() => {
    // A failed request (not a 400) says nothing about the toolkit itself
    const data = error?.status === 400 ? error.data : null;
    const connectionErrors = data?.connection_errors || [];

    const refused = connectionErrors.find(item => item?.code && item?.message);
    const messages = [
      ...Object.values(ToolkitFormHelpers.parseValidationResponse(data || {})),
      ...(typeof data?.error === 'string' && data.error ? [data.error] : []),
    ];
    if (!messages.length) messages.push(...connectionErrors.map(item => item?.message).filter(Boolean));

    const message = [...new Set(messages)].join(' ');

    return {
      validationInfo: message,
      governedRefusal: refused ? { message: refused.message, code: refused.code } : undefined,
      toolValidationMessage: message,
      errorType: undefined,
      isForeignPrivateCredential: false,
    };
  }, [error]);
};
