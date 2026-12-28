// Switch for the Participants panel of the chat page (Storybook only, see CONCEPT_SWAPS in .storybook/main.js): the
// team's ParticipantsWrapper as it is, but in a story that turns on lockNarrowPanel the panel cannot be expanded where
// the chat would get too narrow: the expand button is hidden and an expanded panel
// collapses; once the window is wide enough again, a panel the rule collapsed opens back.
import { memo, useEffect, useRef } from 'react';

import { useSelector } from 'react-redux';

import { GlobalStyles } from '@mui/material';

import ParticipantsWrapperTeam from '@/[fsd]/features/chat/participants/ui/ParticipantsWrapper';
import { useGetWindowWidth } from '@/[fsd]/shared/lib/hooks';
import { COLLAPSED_SIDE_BAR_WIDTH, SIDE_BAR_WIDTH } from '@/common/constants';

import { useConceptSwap } from '../ConceptSwapContext';

// The row of the chat and the panel, below which an expanded panel (288px) leaves the input under 480px:
// 480 input + 84 the chat's paddings around it + 288 panel
const MIN_ROW_FOR_EXPANDED_PANEL = 852;

// the whole header row of the button goes, not only the button: its 2rem row left a gap above the icons;
// the icons take the button's place, so the list loses its .5rem top margin too
const HEADER_ROW =
  '[data-tour="chat-participants"] > :has(> [data-testid="chat-participants-panel-toggle-button"])';
const HIDE_EXPAND_BUTTON = {
  [HEADER_ROW]: { display: 'none !important' },
  [`${HEADER_ROW} + *`]: { marginTop: '0 !important' },
};

const ParticipantsWrapper = memo(props => {
  const { collapsed, onParticipantsCollapsed } = props;
  const { lockNarrowPanel } = useConceptSwap();
  const { windowWidth } = useGetWindowWidth();
  const sideBarCollapsed = useSelector(state => state.settings.sideBarCollapsed);

  const rowWidth = windowWidth - (sideBarCollapsed ? COLLAPSED_SIDE_BAR_WIDTH : SIDE_BAR_WIDTH);
  const isNarrow = Boolean(lockNarrowPanel) && rowWidth < MIN_ROW_FOR_EXPANDED_PANEL;

  // the chat page keeps «collapsed» itself and sizes the chat by it: the panel is folded through its own toggle
  const collapsedByRule = useRef(false);
  useEffect(() => {
    if (isNarrow && !collapsed) {
      collapsedByRule.current = true;
      onParticipantsCollapsed?.();
    } else if (!isNarrow && collapsed && collapsedByRule.current) {
      collapsedByRule.current = false;
      onParticipantsCollapsed?.();
    }
  }, [isNarrow, collapsed, onParticipantsCollapsed]);

  if (!lockNarrowPanel || !isNarrow) return <ParticipantsWrapperTeam {...props} />;

  // a style, not a wrapper: a box around the team's Grid item breaks the chat row (the panel took the whole row);
  // !important: the button's own sx class has the same weight and comes later
  return (
    <>
      <GlobalStyles styles={HIDE_EXPAND_BUTTON} />
      <ParticipantsWrapperTeam {...props} />
    </>
  );
});

ParticipantsWrapper.displayName = 'ParticipantsWrapper';

export { ParticipantsWrapper };
export default ParticipantsWrapper;
