// Switch for the shared hooks of the chat screen (Storybook only, see CONCEPT_SWAPS in .storybook/main.js): the team's
// hooks as they are, but useIsSmallWindow says «never small» inside a story that turns on keepPanelOnRight — the
// Participants panel stays on the right of the chat in a narrow window too, it does not move over the messages.
// Every other story gets the team's hook.
import { useIsSmallWindow as useTeamIsSmallWindow } from '@/[fsd]/shared/lib/hooks/useIsSmallWindow.hooks';

import { useConceptSwap } from '../ConceptSwapContext';

export * from '@/[fsd]/shared/lib/hooks';

export const useIsSmallWindow = onResizeCallback => {
  const { keepPanelOnRight } = useConceptSwap();
  const team = useTeamIsSmallWindow(onResizeCallback);
  return keepPanelOnRight ? { isSmallWindow: false } : team;
};
