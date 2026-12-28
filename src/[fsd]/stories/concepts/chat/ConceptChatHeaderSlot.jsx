// The place over NewChat's chat column (the patch `concept-new-chat` in .storybook/main.js adds it there, Storybook only):
// the concept's chat header in a story with `chatAccess` (ConceptSwapProvider), nothing anywhere else.
import { memo } from 'react';

import ConceptChatHeader from './ConceptChatHeader';
import { useConceptSwap } from './ConceptSwapContext';

const ConceptChatHeaderSlot = memo(props => {
  const { chatAccess } = useConceptSwap();
  return chatAccess ? <ConceptChatHeader {...props} /> : null;
});

ConceptChatHeaderSlot.displayName = 'ConceptChatHeaderSlot';

export default ConceptChatHeaderSlot;
