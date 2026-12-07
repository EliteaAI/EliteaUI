// Switch for the Discover tab of the Skills page (Skills.jsx imports the skill-hub ui barrel; redirected here in
// Storybook, see CONCEPT_SWAPS in .storybook/main.js): the team's SkillsTab everywhere, and in the catalog concept's
// stories the concept tab (ConceptSkillsTab) with the story's starting state.
import { memo } from 'react';

import { SkillsTab as TeamSkillsTab } from '@/[fsd]/features/skill-hub/ui';

import ConceptSkillsTab from '../ConceptSkillsTab';
import { useDiscoverStart } from '../conceptSwap';

export const SkillsTab = memo(props => {
  const skillsDiscover = useDiscoverStart('skillsDiscover');
  if (!skillsDiscover) return <TeamSkillsTab {...props} />;
  return (
    <ConceptSkillsTab
      {...props}
      {...skillsDiscover}
    />
  );
});

SkillsTab.displayName = 'SkillsTab';
