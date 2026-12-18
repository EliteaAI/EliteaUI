import { useContext } from 'react';

import { EDIT_ENTITY_LAYOUTS, EDIT_ENTITY_MODES } from '../constants/editEntityLayout.constants';
import { EditEntityLayoutContext } from '../context/EditEntityLayoutContext';

export const useEditEntityLayout = () => {
  const value = useContext(EditEntityLayoutContext);

  return {
    ...value,
    isSingleLayout: value.layout === EDIT_ENTITY_LAYOUTS.single,
    isBuildMode: value.mode === EDIT_ENTITY_MODES.build,
  };
};
