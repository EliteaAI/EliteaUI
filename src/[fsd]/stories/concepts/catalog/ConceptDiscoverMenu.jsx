// ⋯ of the Discover side card, its button drawn as the card's other tertiary buttons. The items come from the kind:
// agents Export and Share, as the team's AgentHubModalMenu without Fork, which became the card's «Copy to my project»
// button; skills Export, Copy to my project (dev's Fork), Share and Run History, as SkillHubModalMenu.
import { memo } from 'react';

import { Box } from '@mui/material';

import { Controls } from '@/[fsd]/shared/ui';

const ConceptDiscoverMenu = memo(props => {
  const { menuItems, testId } = props;
  const styles = conceptDiscoverMenuStyles();

  return (
    <Box sx={styles.root}>
      <Controls.ControlsDropdown
        menuItems={menuItems}
        anchorButtonProps={{ 'data-testid': testId }}
      />
    </Box>
  );
});

ConceptDiscoverMenu.displayName = 'ConceptDiscoverMenu';

// ControlsDropdown fills its button at rest (interactive.active), so beside the rating, bookmark and close buttons it
// looked hovered all the time: here it is a tertiary button like them — no fill at rest, the
// tertiary fill on hover and while the menu is open
/** @type {MuiSx} */
const conceptDiscoverMenuStyles = () => ({
  root: ({ palette }) => ({
    '& button.MuiIconButton-root': {
      background: 'transparent',
    },
    '& button.MuiIconButton-root:hover, & button.MuiIconButton-root[aria-expanded="true"]': {
      backgroundColor: palette.components.button.background.tertiary.hover,
    },
  }),
});

export default ConceptDiscoverMenu;
