// Switch for the page at /settings/monitoring (ProtectedRoutes imports it; redirected here in Storybook, see
// CONCEPT_SWAPS in .storybook/main.js): the team's Monitoring page everywhere, Project Quality only in its stories.
import { memo } from 'react';

import MonitoringPage from '@/[fsd]/pages/monitoring/MonitoringPage';

import QualityPage from '../QualityPage';
import { useQualitySwap } from '../conceptSwap';

const MonitoringPageSwap = memo(() => {
  const { quality } = useQualitySwap();
  return quality ? <QualityPage /> : <MonitoringPage />;
});

MonitoringPageSwap.displayName = 'MonitoringPageSwap';

export default MonitoringPageSwap;
