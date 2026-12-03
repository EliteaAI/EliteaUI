// Switch for the Agents project list (imported by AgentsPage in Storybook, see .storybook/main.js): the team's
// PrivateAgentsList, or the concept list when the story asks for it. The admin view stays the team's in both.
import { memo } from 'react';

import { ContentType } from '@/common/constants';
import PrivateAgentsList from '@/pages/Applications/PrivateAgentsList';

import ConceptAgentsList from '../ConceptAgentsList';
import { useConceptSwap } from '../conceptSwap';

const PrivateAgentsListSwap = memo(props => {
  const { catalog } = useConceptSwap();
  const List =
    catalog && props.cardContentType !== ContentType.ApplicationAdmin ? ConceptAgentsList : PrivateAgentsList;
  return <List {...props} />;
});

PrivateAgentsListSwap.displayName = 'PrivateAgentsListSwap';

export default PrivateAgentsListSwap;
