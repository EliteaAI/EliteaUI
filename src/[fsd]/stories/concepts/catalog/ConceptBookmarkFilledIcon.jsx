// The bookmark of a favorite agent, filled: the outline of the team's BookmarkIcon (src/components/Icons/
// BookmarkIcon.jsx) with its inside painted. The library has only the outline.
import { memo } from 'react';

import { SvgIcon } from '@mui/material';

const ConceptBookmarkFilledIcon = memo(props => (
  <SvgIcon
    viewBox="0 0 16 16"
    {...props}
  >
    <path
      d="M11.8889 1.5H4.11111C3.81643 1.5 3.53381 1.60957 3.32544 1.80461C3.11706 1.99966 3 2.26419 3 2.54002V13.9802C3.00005 14.0731 3.02663 14.1642 3.07698 14.2441C3.12734 14.324 3.19963 14.3899 3.28636 14.4349C3.37309 14.4798 3.4711 14.5023 3.57021 14.4998C3.66932 14.4974 3.76592 14.4701 3.85 14.421L8 11.9932L12.1507 14.421C12.2348 14.47 12.3313 14.4971 12.4303 14.4994C12.5293 14.5018 12.6272 14.4793 12.7138 14.4344C12.8004 14.3894 12.8726 14.3236 12.923 14.2438C12.9733 14.1639 12.9999 14.073 13 13.9802V2.54002C13 2.26419 12.8829 1.99966 12.6746 1.80461C12.4662 1.60957 12.1836 1.5 11.8889 1.5Z"
      fill="currentColor"
    />
  </SvgIcon>
));

ConceptBookmarkFilledIcon.displayName = 'ConceptBookmarkFilledIcon';

export default ConceptBookmarkFilledIcon;
