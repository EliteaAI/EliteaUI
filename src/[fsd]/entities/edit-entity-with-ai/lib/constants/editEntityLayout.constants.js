export const EDIT_ENTITY_LAYOUTS = {
  // Current and suggested values side by side (Edit with AI).
  comparison: 'comparison',
  // One column holding only the suggested values (Build with AI opened with nothing typed).
  single: 'single',
};

export const EDIT_ENTITY_MODES = {
  // The entity exists: the left column is CURRENT and each field has "Apply changes".
  edit: 'edit',
  // The entity is being created: the left column is YOUR INPUT and each filled field has "Use suggested".
  build: 'build',
};

export const BUILD_CURRENT_LABEL = 'YOUR INPUT';
export const BUILD_SUGGESTED_LABEL = 'SUGGESTED';
