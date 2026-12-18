import { useCallback } from 'react';

import { useFormikContext } from 'formik';

// Not the hooks barrel: it re-exports chat hooks that import back into the pages
import { useDetachAppliedAgentTools } from '@/[fsd]/features/agent/lib/hooks/useDetachAppliedAgentTools.hooks';

export default function useDiscardApplicationChanges(doOtherResets) {
  const { resetForm } = useFormikContext();
  // Tools and skills "Apply without Saving" of Edit with AI attached straight away are detached again
  const detachAppliedAgentTools = useDetachAppliedAgentTools();
  const discardApplicationChanges = useCallback(() => {
    resetForm();
    doOtherResets?.();
    detachAppliedAgentTools();
  }, [detachAppliedAgentTools, doOtherResets, resetForm]);
  return { discardApplicationChanges };
}
