// The runs icon next to a number: the play triangle in a ring. The bare PlayIcon points its sharp corner at the number,
// so the gap read smaller than the one after the rating's star.
import { memo } from 'react';

import { SvgIcon } from '@mui/material';

const ConceptRunsIcon = memo(props => {
  const { sx } = props;
  const styles = conceptRunsIconStyles();
  return (
    <SvgIcon
      viewBox="0 0 16 16"
      sx={[styles.icon, sx]}
    >
      <circle
        cx="8"
        cy="8"
        r="6.45"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.1"
      />
      <path d="M6.6 5.7v4.6c0 .3.33.49.59.33l3.6-2.3a.39.39 0 0 0 0-.66l-3.6-2.3a.39.39 0 0 0-.59.33Z" />
    </SvgIcon>
  );
});

ConceptRunsIcon.displayName = 'ConceptRunsIcon';

/** @type {MuiSx} */
const conceptRunsIconStyles = () => ({
  icon: ({ palette }) => ({
    color: palette.icon.default,
  }),
});

export default ConceptRunsIcon;
