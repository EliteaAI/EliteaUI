// The sample answers of every catalog story, one set: any story can be walked from Agents to Skills and between Yours or
// Team and Discover, and each page answers with its full data. Agents and skills ask for tags, folders and authors at
// the same addresses; the parameters of the request tell which of the two asks.
import { ROUTES } from '@/[fsd]/stories/lib/sampleApp.data';

import { agentRoutes } from './data';
import { agentDiscoverRoutes } from './discover.data';
import { skillDiscoverRoutes, skillRoutes } from './skills.data';

const answerOf = (routes, part, url) => {
  const [, answer] = routes.find(([routePart]) => routePart === part);
  return typeof answer === 'function' ? answer(url) : answer;
};

const paramOf = (url, name) => new URL(url, 'http://story').searchParams.get(name);

const byKind = (part, isSkills) => [
  part,
  url => answerOf(isSkills(url) ? skillRoutes : agentRoutes, part, url),
];

// A folder's id belongs to one of the two kinds, the other answers with no items
const folderItems = url => {
  const part = '/social/folder_items/prompt_lib/';
  const items = [agentRoutes, skillRoutes].flatMap(routes => answerOf(routes, part, url).items);
  return { items, total: items.length };
};

// The first route whose part is in the path answers, so the team's sample routes come last
export const catalogRoutes = [
  ['/platform_settings/', { agent_catalog_new_item_days: 14, skill_catalog_new_item_days: 14 }],
  ['/social/like/prompt_lib/', {}],
  byKind('/tags/prompt_lib/', url => paramOf(url, 'entity_coverage') === 'skill'),
  byKind('/social/folders/prompt_lib/', url => paramOf(url, 'entity_type') === 'skill'),
  ['/social/folder_items/prompt_lib/', folderItems],
  // the agents' author list asks for its order (ConceptCreatedBy), the skills' does not
  byKind('/social/authors/', url => paramOf(url, 'sort_by') !== 'application'),
  ...agentDiscoverRoutes,
  ...skillDiscoverRoutes,
  ...skillRoutes,
  ...agentRoutes,
  ...ROUTES,
];
