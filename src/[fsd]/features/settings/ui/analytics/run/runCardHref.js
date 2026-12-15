import { AnalyticsCommonConstants } from '@/[fsd]/features/settings/lib/constants';
import { NavigationHelpers } from '@/[fsd]/shared/lib/helpers';
import RouteDefinitions from '@/routes';

const { ANALYTICS_SEARCH_PARAMS: KEYS } = AnalyticsCommonConstants;

// The card of an agent, a skill or a tool in Settings > Analytics, for a name on the page of a run
export const runCardHref = (tab, id) =>
  `${NavigationHelpers.buildRoute(RouteDefinitions.SettingsWithTab, { tab: 'analytics' })}?${new URLSearchParams(
    {
      [KEYS.tab]: tab,
      [KEYS.entityId]: id,
    },
  )}`;
