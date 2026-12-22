import {
  DEFAULT_TAB,
  PROJECT_QUALITY_TABS,
  TABS,
  TAB_SEARCH_PARAM,
} from '../constants/projectQuality.constants';

// A tab other than Overview shows when its permission is held and its feature is on: the rule of the three Settings
// items it replaces. Overview shows when at least one of them does.
const isTabEnabled = (tabId, { complexityEnabled, discoveryAvailable }) => {
  if (tabId === PROJECT_QUALITY_TABS.complexity) return Boolean(complexityEnabled);
  if (tabId === PROJECT_QUALITY_TABS.discoverability) return Boolean(discoveryAvailable);
  return true;
};

export const getVisibleTabs = ({ checkPermission, complexityEnabled, discoveryAvailable }) => {
  const own = TABS.filter(
    tab =>
      tab.id !== PROJECT_QUALITY_TABS.overview &&
      (!tab.permission || checkPermission(tab.permission)) &&
      isTabEnabled(tab.id, { complexityEnabled, discoveryAvailable }),
  );
  return own.length ? [TABS[0], ...own] : [];
};

// The open tab from the address; an unknown or hidden one falls back to Overview
export const resolveTab = (asked, visibleTabs) =>
  visibleTabs.some(tab => tab.id === asked) ? asked : DEFAULT_TAB;

// The search of a tab's address: the default tab is left out so a plain link stays clean
export const buildTabSearch = (tabId, extra = {}) => {
  const params = new URLSearchParams();
  if (tabId && tabId !== DEFAULT_TAB) params.set(TAB_SEARCH_PARAM, tabId);
  Object.entries(extra).forEach(([key, value]) => {
    if (value != null && value !== '') params.set(key, String(value));
  });
  return params;
};
