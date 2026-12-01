// Rules of the Discover concept list. All of them run in the browser
// on the one list request the page already makes (useAgentHubData › fetchAllAndCategorize).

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

const comparators = myRatings => ({
  [SORT_KEYS.used]: byUse,
  [SORT_KEYS.favorites]: (a, b) => Number(b.is_liked) - Number(a.is_liked) || byUse(a, b),
  [SORT_KEYS.rated]: (a, b) => {
    const ra = ratingOf(a, myRatings[a.id]);
    const rb = ratingOf(b, myRatings[b.id]);
    return (
      Number(rb.count >= MIN_RATINGS) - Number(ra.count >= MIN_RATINGS) ||
      rb.average - ra.average ||
      rb.count - ra.count ||
      byUse(a, b)
    );
  },
  [SORT_KEYS.updated]: (a, b) =>
    (b.latest_version?.published_at || '').localeCompare(a.latest_version?.published_at || ''),
  [SORT_KEYS.newest]: (a, b) => (b.created_at || '').localeCompare(a.created_at || ''),
});

// Pinned agents stay first in every order, without a label (is_pinned, as the server orders them today)
export const sortAgents = (agents, sortKey, myRatings = {}) => {
  const compare = comparators(myRatings)[sortKey] || byUse;
  return [...agents].sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || compare(a, b));
};

// Every condition but the categories, so the category counts say how many each would add
export const filterAgents = (
  agents,
  { task, works = [], categories = [] },
  { skipCategories = false } = {},
) =>
  agents.filter(
    agent =>
      (!task || agent.tasks?.includes(task)) &&
      works.every(name => agent.works_with?.includes(name)) &&
      (skipCategories || !categories.length || categories.includes(agent.category)),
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

// Similar agents: the same category first, then the closest by the words of their descriptions
export const similarAgents = (agent, agents, limit = 3) => {
  const own = words(`${agent.name} ${agent.description}`);
  const overlap = other =>
    [...words(`${other.name} ${other.description}`)].filter(word => own.has(word)).length;
  return agents
    .filter(other => other.id !== agent.id)
    .map(other => ({ other, same: other.category === agent.category, score: overlap(other) }))
    .sort((a, b) => Number(b.same) - Number(a.same) || b.score - a.score || runsOf(b.other) - runsOf(a.other))
    .slice(0, limit)
    .map(({ other }) => other);
};

export const formatDate = value =>
  value
    ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
