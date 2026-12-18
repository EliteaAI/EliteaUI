import { createContext } from 'react';

import { EDIT_ENTITY_LAYOUTS, EDIT_ENTITY_MODES } from '../constants/editEntityLayout.constants';

// The defaults are what every step rendered outside EditEntityModal has always shown.
export const EditEntityLayoutContext = createContext({
  layout: EDIT_ENTITY_LAYOUTS.comparison,
  mode: EDIT_ENTITY_MODES.edit,
  currentLabel: 'CURRENT',
  suggestedLabel: 'SUGGESTED',
});
