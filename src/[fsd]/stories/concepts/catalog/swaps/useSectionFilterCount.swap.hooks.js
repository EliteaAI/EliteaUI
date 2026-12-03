// Switch for the number on the filter button (re-exported by section-page/lib/hooks in Storybook, see
// .storybook/main.js): the team's count of tags and folder; in the catalog concept a team project also counts
// «Created by» when it is not «Anyone» (the author_id in the address), a personal one «Used by» › Not in any agent.
import { useSearchParams } from 'react-router-dom';

import { useAuthorIdFromUrl, useProjectType } from '@/[fsd]/shared/lib/hooks';
import { useSectionFilterCount as useTeamSectionFilterCount } from '@/[fsd]/widgets/section-page/lib/hooks/useSectionFilterCount.hooks';

import { NOT_IN_AGENTS_PARAM } from '../catalog.constants';
import { useConceptSwap } from '../conceptSwap';

export const useSectionFilterCount = () => {
  const count = useTeamSectionFilterCount();
  const { catalog } = useConceptSwap();
  const { isTeam } = useProjectType();
  const authorId = useAuthorIdFromUrl();
  const [searchParams] = useSearchParams();
  const isNotInAgents = searchParams.get(NOT_IN_AGENTS_PARAM) === 'true';
  return count + (catalog && isTeam && authorId ? 1 : 0) + (catalog && !isTeam && isNotInAgents ? 1 : 0);
};
