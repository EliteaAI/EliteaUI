import { useCallback } from 'react';

/**
 * Editing a field on the Summary step applies it: the field's "Use suggested" flag is switched on together
 * with the edit, then the draft is updated. Shared by the agent and pipeline summaries.
 */
export const useDraftFieldChange = ({ draftData, fieldApplyFlags, onDraftChange, onToggleField }) =>
  useCallback(
    (field, value) => {
      if (!fieldApplyFlags[field]) onToggleField(field);
      onDraftChange({ ...draftData, [field]: value });
    },
    [draftData, fieldApplyFlags, onDraftChange, onToggleField],
  );
