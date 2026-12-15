import { useCallback, useEffect, useMemo } from 'react';

import { useSearchParams } from 'react-router-dom';

import { AnalyticsTabConstants } from '@/[fsd]/shared/lib/constants';

import { AnalyticsCommonConstants } from '../constants';
import {
  clearAnalyticsEntity,
  readAnalyticsTab,
  readAnalyticsUnit,
  redirectLegacyAnalyticsTab,
  switchAnalyticsTab,
  updateAnalyticsSearchParams,
  writeAnalyticsUnit,
} from '../helpers/analyticsUrlState.helpers.js';

const { ANALYTICS_TAB_IDS: TAB } = AnalyticsTabConstants;
const { ANALYTICS_SEARCH_PARAMS: KEYS } = AnalyticsCommonConstants;

// The open tab, the cost / tokens unit and the open card, all in the address.
// An old link (tab=tokens, activity, guide) is rewritten once to the tab that replaced it, without a history entry.
export const useAnalyticsAddressState = ({ visibleTabIds }) => {
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const redirected = redirectLegacyAnalyticsTab(searchParams);
    if (redirected !== searchParams) setSearchParams(redirected, { replace: true });
  }, [searchParams, setSearchParams]);

  const selectedTab = readAnalyticsTab(searchParams, TAB.overview);
  const activeTab = visibleTabIds.includes(selectedTab) ? selectedTab : TAB.overview;
  const unit = readAnalyticsUnit(searchParams);
  const entityId = searchParams.get(KEYS.entityId);

  const openTab = useCallback(
    tab => setSearchParams(previous => switchAnalyticsTab(previous, tab)),
    [setSearchParams],
  );

  // A row of «Who drives the work» opens that user's card
  const openEntity = useCallback(
    (tab, id) =>
      setSearchParams(previous =>
        updateAnalyticsSearchParams(switchAnalyticsTab(previous, tab), { [KEYS.entityId]: id }),
      ),
    [setSearchParams],
  );

  // The address of a card, for a row's link (middle click opens it in a new tab)
  const entityHref = useCallback(
    (tab, id) =>
      `?${updateAnalyticsSearchParams(switchAnalyticsTab(searchParams, tab), { [KEYS.entityId]: id })}`,
    [searchParams],
  );

  // The address of the list a card came from, for the card's «back» link
  const closeHref = useMemo(() => `?${clearAnalyticsEntity(searchParams)}`, [searchParams]);

  const setUnit = useCallback(
    next => setSearchParams(previous => writeAnalyticsUnit(previous, next), { replace: true }),
    [setSearchParams],
  );

  return {
    searchParams,
    setSearchParams,
    activeTab,
    selectedTab,
    unit,
    entityId,
    openTab,
    openEntity,
    entityHref,
    closeHref,
    setUnit,
  };
};
