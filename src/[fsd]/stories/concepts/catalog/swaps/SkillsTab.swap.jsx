// Switch for the Discover tab of the Skills page (Skills.jsx imports the skill-hub ui barrel; redirected here in
// Storybook, see CONCEPT_SWAPS in .storybook/main.js): the team's SkillsTab everywhere, and in the catalog concept's
// Discover stories the concept tab (ConceptSkillsTab) with the story's starting state.
import { memo } from 'react';

import { SkillsTab as TeamSkillsTab } from '@/[fsd]/features/skill-hub/ui';

import ConceptSkillsTab from '../ConceptSkillsTab';
import { useConceptSwap } from '../conceptSwap';

export const SkillsTab = memo(props => {
  const { discover } = useConceptSwap();
  if (!discover) return <TeamSkillsTab {...props} />;
  return (
    <ConceptSkillsTab
      {...props}
      {...discover}
    />
  );
});

SkillsTab.displayName = 'SkillsTab';
