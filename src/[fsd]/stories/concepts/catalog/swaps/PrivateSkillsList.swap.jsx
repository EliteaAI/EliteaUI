// Switch for the Skills project list (re-exported by the skill feature's ui barrel in Storybook, see .storybook/main.js):
// the team's PrivateSkillsList, or the concept list when the story asks for it.
import { memo } from 'react';

import PrivateSkillsList from '@/[fsd]/features/skill/ui/PrivateSkillsList';

import ConceptSkillsList from '../ConceptSkillsList';
import { useConceptSwap } from '../conceptSwap';

const PrivateSkillsListSwap = memo(props => {
  const { catalog } = useConceptSwap();
  const List = catalog ? ConceptSkillsList : PrivateSkillsList;
  return <List {...props} />;
});

PrivateSkillsListSwap.displayName = 'PrivateSkillsListSwap';

export default PrivateSkillsListSwap;
