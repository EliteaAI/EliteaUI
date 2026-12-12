// Switch for the page at /settings/analytics (ProtectedRoutes imports it; redirected here in Storybook, see CONCEPT_SWAPS in
// .storybook/main.js): the team's page everywhere, the concept only in the analytics concept's stories.
import { memo } from 'react';

import AnalyticsContainer from '@/[fsd]/features/settings/ui/analytics/AnalyticsContainer';

import ConceptAnalytics from '../ConceptAnalytics';
import { useConceptSwap } from '../conceptSwap';

const AnalyticsContainerSwap = memo(() => {
  const { analytics } = useConceptSwap();
  return analytics ? <ConceptAnalytics {...analytics} /> : <AnalyticsContainer />;
});

AnalyticsContainerSwap.displayName = 'AnalyticsContainerSwap';

export default AnalyticsContainerSwap;
