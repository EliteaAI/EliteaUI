import { useCallback, useState } from 'react';

/**
 * The "Apply changes" / "Use suggested" flags of the fields an AI draft can change, shared by the agent and
 * pipeline Edit with AI and Build with AI windows.
 *
 * `resetFieldApplyFlags` puts every flag back to `defaultFlags` (a new draft arrived, or the window closed).
 */
export const useFieldApplyFlags = defaultFlags => {
  const [fieldApplyFlags, setFieldApplyFlags] = useState(defaultFlags);

  const handleToggleField = useCallback(field => {
    setFieldApplyFlags(prev => ({ ...prev, [field]: !prev[field] }));
  }, []);

  const resetFieldApplyFlags = useCallback(() => setFieldApplyFlags({ ...defaultFlags }), [defaultFlags]);

  return { fieldApplyFlags, handleToggleField, resetFieldApplyFlags };
};
