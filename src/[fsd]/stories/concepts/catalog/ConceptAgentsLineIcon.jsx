// The Agents icon of the left menu (ApplicationsIcon: four rounded squares) with a thinner line, for a number next to
// it on a card. ApplicationsIcon draws its squares as filled outlines, so its line cannot be thinned by a prop: these are
// the same squares on the same 16 px grid, drawn as strokes.
import { memo } from 'react';

import { SvgIcon } from '@mui/material';

const SQUARES = [
  [1.95, 1.95],
  [9.04, 1.95],
  [1.95, 9.04],
  [9.04, 9.04],
];

const ConceptAgentsLineIcon = memo(props => {
  const { sx } = props;
  const styles = conceptAgentsLineIconStyles();
  return (
    <SvgIcon
      viewBox="0 0 16 16"
      sx={[styles.icon, sx]}
    >
      {SQUARES.map(([x, y]) => (
        <rect
          key={`${x}-${y}`}
          x={x}
          y={y}
          width="5.01"
          height="5.01"
          rx="0.9"
        />
      ))}
    </SvgIcon>
  );
});

ConceptAgentsLineIcon.displayName = 'ConceptAgentsLineIcon';

/** @type {MuiSx} */
const conceptAgentsLineIconStyles = () => ({
  icon: {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 0.9,
  },
});

export default ConceptAgentsLineIcon;
