// Switch for the Discover tab of the Agents page (AgentsPage imports the agent-hub ui barrel; redirected here in
// Storybook, see CONCEPT_SWAPS in .storybook/main.js): the team's AgentsTab everywhere, and in the catalog concept's
// stories the concept tab (ConceptAgentsTab) with the story's starting state.
import { memo } from 'react';

import { AgentsTab as TeamAgentsTab } from '@/[fsd]/features/agent-hub/ui';

import ConceptAgentsTab from '../ConceptAgentsTab';
import { useDiscoverStart } from '../conceptSwap';

export const AgentsTab = memo(props => {
  const agentsDiscover = useDiscoverStart('agentsDiscover');
  if (!agentsDiscover) return <TeamAgentsTab {...props} />;
  return (
    <ConceptAgentsTab
      {...props}
      {...agentsDiscover}
    />
  );
});

AgentsTab.displayName = 'AgentsTab';
