// Rules of the Discover concept list, for agents and skills alike. All of them run in the browser
// on the one list request the page already makes (useAgentHubData, useSkillHubData › fetchAllAndCategorize).

// Keep each item once, using its first category bucket and excluding special lists.
export const oneListOf = (byTag, specialBuckets) => {
  const seen = new Map();
  Object.entries(byTag || {}).forEach(([bucket, rows]) => {
    if (specialBuckets.includes(bucket)) return;
    (rows || []).forEach(row => {
      if (!seen.has(row.id)) seen.set(row.id, { ...row, category: bucket });
    });
  });
  return [...seen.values()];
};

export const SORT_KEYS = {
  used: 'used',
  favorites: 'favorites',
  rated: 'rated',
  updated: 'updated',
  newest: 'newest',
};

export const SORT_OPTIONS = [
  { value: SORT_KEYS.used, label: 'Most used' },
  { value: SORT_KEYS.favorites, label: 'Favorites first' },
  { value: SORT_KEYS.rated, label: 'Top rated' },
  { value: SORT_KEYS.updated, label: 'Recently updated' },
  { value: SORT_KEYS.newest, label: 'Newest' },
];

// Skills have no runs on dev (the list row carries no adoption): three orders, Top rated first (prototype SSORTS)
export const SKILL_SORT_OPTIONS = [
  { value: SORT_KEYS.rated, label: 'Top rated' },
  { value: SORT_KEYS.favorites, label: 'Favorites first' },
  { value: SORT_KEYS.newest, label: 'Newest' },
];

// Fewer ratings than this go after the rated ones in «Top rated»
const MIN_RATINGS = 3;

export const CATEGORY_ORDER = [
  'Quality Assurance',
  'Epam',
  'Business Analyst',
  'Project Management',
  'Knowledge & Documentation',
  'Development',
  'Elitea',
  'DevOps',
  'Other',
];

export const WORKS_WITH = ['Jira', 'Confluence', 'GitHub', 'GitLab', 'TestRail', 'SharePoint'];

export const runsOf = agent => agent?.meta?.adoption?.conversation_count || 0;

const projectsOf = agent => agent?.meta?.adoption?.project_count || 0;

// The average with the viewer's own vote counted in
export const ratingOf = (agent, mine) => {
  const { average = 0, count = 0 } = agent?.rating || {};
  if (!mine) return { average, count };
  return { average: (average * count + mine) / (count + 1), count: count + 1 };
};

const byUse = (a, b) => runsOf(b) - runsOf(a) || projectsOf(b) - projectsOf(a);

const byNewest = (a, b) => (b.created_at || '').localeCompare(a.created_at || '');

const byRating = (myRatings, tieBreak) => (a, b) => {
  const ra = ratingOf(a, myRatings[a.id]);
  const rb = ratingOf(b, myRatings[b.id]);
  return (
    Number(rb.count >= MIN_RATINGS) - Number(ra.count >= MIN_RATINGS) ||
    rb.average - ra.average ||
    rb.count - ra.count ||
    tieBreak(a, b)
  );
};

// Agents break ties by use (runs, then projects); skills have no runs, so by rating, then the newest (prototype byRated)
const comparators = (myRatings, kind) => {
  const rated = byRating(myRatings, kind === 'skill' ? byNewest : byUse);
  const tieBreak = kind === 'skill' ? rated : byUse;
  return {
    [SORT_KEYS.used]: byUse,
    [SORT_KEYS.favorites]: (a, b) => Number(b.is_liked) - Number(a.is_liked) || tieBreak(a, b),
    [SORT_KEYS.rated]: rated,
    [SORT_KEYS.updated]: (a, b) =>
      (b.latest_version?.published_at || '').localeCompare(a.latest_version?.published_at || ''),
    [SORT_KEYS.newest]: byNewest,
  };
};

// Pinned items stay first in every order, without a label (is_pinned, as the server orders them today)
export const sortItems = (items, sortKey, myRatings = {}, kind = 'agent') => {
  const compare = comparators(myRatings, kind)[sortKey] || byUse;
  return [...items].sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || compare(a, b));
};

// Every condition but the categories, so the category counts say how many each would add
export const filterItems = (items, { task, works = [], categories = [] }, { skipCategories = false } = {}) =>
  items.filter(
    item =>
      (!task || item.tasks?.includes(task)) &&
      works.every(name => item.works_with?.includes(name)) &&
      (skipCategories || !categories.length || categories.includes(item.category)),
  );

export const conditionCount = ({ query, task, works = [], categories = [] }) =>
  Number(Boolean(query?.trim())) + Number(Boolean(task)) + works.length + categories.length;

const words = text =>
  new Set(
    String(text || '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(word => word.length > 3),
  );

// Similar agents or skills: the same category first, then the closest by the words of their descriptions
export const similarItems = (item, items, limit = 3) => {
  const own = words(`${item.name} ${item.description}`);
  const overlap = other =>
    [...words(`${other.name} ${other.description}`)].filter(word => own.has(word)).length;
  return items
    .filter(other => other.id !== item.id)
    .map(other => ({ other, same: other.category === item.category, score: overlap(other) }))
    .sort((a, b) => Number(b.same) - Number(a.same) || b.score - a.score || runsOf(b.other) - runsOf(a.other))
    .slice(0, limit)
    .map(({ other }) => other);
};

export const formatDate = value =>
  value
    ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
