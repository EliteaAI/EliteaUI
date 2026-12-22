import { MONITORING_COVERAGE_BELOW, MONITORING_NEEDS } from '../constants/projectQuality.constants';

const mean = list => list.reduce((sum, value) => sum + value, 0) / list.length;

// The mean of the latest scores and of each agent's change since its previous run of the same mode; null with none
export const averages = rows => {
  const scored = rows.filter(row => Number.isFinite(row.headline_score));
  const changed = scored.filter(row => Number.isFinite(row.trend?.delta));
  return {
    score: scored.length ? mean(scored.map(row => row.headline_score)) : null,
    delta: changed.length ? mean(changed.map(row => row.trend.delta)) : null,
    scored: scored.length,
    lower: changed.filter(row => row.trend.delta < 0).length,
    changed: changed.length,
  };
};

// A warning with enough coverage: the suite was scored, but a weighted target was missed (its reason_detail says how many)
export const hasMissedTargets = row => row.status === 'warning' && row.coverage >= MONITORING_COVERAGE_BELOW;

// What the opened row says to do, by what stopped the agent
export const nextStep = row => {
  if (row.status === 'not_evaluated') {
    if (row.reason_code === 'OAUTH_REQUIRED') return 'Sign in to the toolkit, then run the agent again.';
    if (row.reason_code === 'NO_TRAFFIC')
      return 'Widen the window in its monitoring settings, or switch to live mode.';
    if (row.reason_code === 'NEVER_RUN')
      return 'The agent has not been evaluated yet; its first result shows here when a run ends.';
    return 'Open the agent and fix what stops the run, then run it again.';
  }
  if (hasMissedTargets(row)) return 'The scores did not reach every target; the run shows which ones.';
  if (row.status === 'warning') return 'Part of the agent suite gave no score; the run shows which cases.';
  return 'The analysis finds the turns that pull the score down; nothing changes without your review.';
};

// The «What needs you» chip the filters stand for: one chip when the filters are exactly its own (the search aside)
export const findActiveNeed = filters =>
  Object.values(MONITORING_NEEDS).find(
    item =>
      Object.entries(item.filters).every(([key, value]) => filters[key] === value) &&
      Object.keys(filters).every(key => !filters[key] || key in item.filters || key === 'search'),
  )?.id;

// The chips to show: one only when some agent has what it filters by, so a chip never leads to an empty table. A
// status is counted by the tiles; a reason only by the rows, which must be the unfiltered ones. The chip in use stays,
// so it can be taken off.
export const getVisibleNeeds = ({ tiles, rows = [], activeId }) =>
  Object.values(MONITORING_NEEDS).filter(item => {
    if (item.id === activeId) return true;
    const { status, reason } = item.filters;
    if (status) return tiles?.[status] > 0;
    return rows.some(row => row.reason_code === reason);
  });

// The filters a chip stands for, the others cleared
export const filtersForNeed = (needId, current) => ({
  ...current,
  status: '',
  reason: '',
  mode: '',
  ...(MONITORING_NEEDS[needId]?.filters ?? {}),
});
