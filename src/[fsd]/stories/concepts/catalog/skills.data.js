// Sample data of the catalog concept's skill stories: the skills, folders, tags and authors of the personal project
// (Yours) and of the team project (Team) of the agent stories (data.js), whose agents use them. used_by (the agents
// that use a skill) is story data: no request of dev lists an own skill's agents yet. Lists answer as the back end does:
// search, tags (all of them), folder (ids), author, not_in_agents; pinned first, then the newest.
import { ROUTES } from '@/[fsd]/stories/lib/sampleApp.data';

import { PEOPLE, TEAM_PROJECT, YOURS_PROJECT, routes as agentRoutes, agentsOf } from './data';
import { SKILLS as CATALOG } from './discover.skills';

const { ME, ANNA, MARCO, PRIYA, TOM, SOFIA, KEN, LENA } = PEOPLE;

let tagId = 900;
const tagIds = new Map();
const tag = name => {
  if (!tagIds.has(name)) tagIds.set(name, tagId++);
  return { id: tagIds.get(name), name, data: {} };
};

const skill = (projectId, [id, name, description, tags, folder, created, agentIds, extra = {}]) => {
  const authors = extra.authors || [ME];
  const agents = agentsOf(projectId);
  return {
    id,
    name,
    description,
    tags: tags.map(tag),
    folder,
    authors,
    author: authors[0],
    owner_id: authors[0].id,
    icon_meta: {},
    meta: {},
    is_pinned: false,
    is_forked: false,
    has_published_version: false,
    project_id: projectId,
    created_at: `${created}T10:00:00Z`,
    used_by: agentIds
      .map(agentId => agents.find(agent => agent.id === agentId))
      .map(({ id: agentId, name: agentName }) => ({ id: agentId, name: agentName })),
    ...extra,
  };
};

// Yours: used by 7, 3, 3, 1, 1 and no agent; one published, one forked, one without a description
const YOURS = [
  [
    312,
    'design-review',
    'Checks a screen against the design system: spacing, the type scale, colour tokens and component use. Lists every mismatch with the token or component it should use instead.',
    ['design', 'review'],
    'Design reviews',
    '2026-11-24',
    [11, 8, 7, 4, 1, 5, 3],
    { is_pinned: true },
  ],
  [
    311,
    'wcag-contrast',
    'Measures text and icon contrast on a screenshot against WCAG 2.2 AA and names the colour pair that fails.',
    ['accessibility', 'review'],
    'Design reviews',
    '2026-11-23',
    [7, 8, 1],
    { has_published_version: true },
  ],
  [
    310,
    'ux-copy-tone',
    'Rewrites interface text in the product voice: short, plain, no jargon. Keeps the product terms from the glossary.',
    ['copy', 'writing'],
    '',
    '2026-11-22',
    [5, 3, 9],
  ],
  [
    309,
    'interview-quotes',
    'Pulls quotes from an interview transcript and tags each with the pain or need it shows.',
    ['research'],
    'Research',
    '2026-11-21',
    [6],
  ],
  [
    308,
    'release-notes',
    'Groups merged pull requests by what changed for the user and writes one line per change.',
    ['writing'],
    '',
    '2026-11-20',
    [10],
    { is_forked: true, meta: { parent_entity_id: 412, parent_project_id: 1 } },
  ],
  [
    307,
    'figma-tokens',
    'Reads a Figma frame and lists the tokens it uses.',
    ['design', 'specs'],
    'Design reviews',
    '2026-11-19',
    [],
  ],
  [
    306,
    'csv-cleaner',
    'Finds empty, duplicated and odd values in a CSV and writes what to fix first.',
    ['data'],
    '',
    '2026-11-18',
    [],
  ],
  [
    305,
    'user-story-split',
    'Splits a large user story into small ones that each deliver something a user can try.',
    ['specs'],
    '',
    '2026-11-17',
    [],
  ],
  [304, 'research-notes', '', [], 'Research', '2026-11-16', []],
].map(row => skill(YOURS_PROJECT, row));

// Team: skills by several people; used by 7, 3 and 1 agents, and by none; two published
const TEAM = [
  [
    412,
    'ticket-triage',
    'Reads a new ticket, finds duplicates, and suggests the product area, an owner and a priority.',
    ['jira', 'qa'],
    'QA kit',
    '2026-11-24',
    [202, 203, 206, 214, 205, 201, 210],
    { authors: [MARCO, PRIYA], has_published_version: true, is_pinned: true },
  ],
  [
    411,
    'refund-policy',
    'Answers refund questions from the current policy and quotes the clause it relies on.',
    ['support'],
    'Writing',
    '2026-11-23',
    [201, 208, 211],
    { authors: [ANNA] },
  ],
  [
    410,
    'regression-picker',
    'Picks the regression cases a release needs from the list of changed files.',
    ['qa', 'regression'],
    'QA kit',
    '2026-11-22',
    [214],
    { authors: [PRIYA] },
  ],
  [
    409,
    'status-report',
    'Drafts the Friday status report from the week’s Jira progress, risks first.',
    ['reporting', 'jira'],
    '',
    '2026-11-21',
    [210],
    { authors: [ME, LENA] },
  ],
  [
    408,
    'contract-clauses',
    'Points out risky clauses in a vendor contract and suggests safer wording.',
    ['legal'],
    '',
    '2026-11-20',
    [],
    { authors: [SOFIA], has_published_version: true },
  ],
  [
    407,
    'cv-scoring',
    'Scores a CV against the vacancy and lists the questions to ask in the interview.',
    ['hiring'],
    '',
    '2026-11-19',
    [213],
    { authors: [TOM] },
  ],
  [406, 'data-checks', '', ['data', 'reporting'], '', '2026-11-18', [], { authors: [KEN] }],
].map(row => skill(TEAM_PROJECT, row));

const SKILLS = { [YOURS_PROJECT]: YOURS, [TEAM_PROJECT]: TEAM };
const FOLDER_ORDER = {
  [YOURS_PROJECT]: [
    { id: 521, name: 'Design reviews' },
    { id: 522, name: 'Research' },
  ],
  [TEAM_PROJECT]: [
    { id: 621, name: 'QA kit', meta: { is_pinned: true } },
    { id: 622, name: 'Writing' },
  ],
};
// Authors of the team project's skills, most skills first
const AUTHORS = [ANNA, MARCO, PRIYA, TOM, SOFIA, KEN, LENA, ME]
  .map(author => ({ author, count: TEAM.filter(row => row.authors.some(a => a.id === author.id)).length }))
  .sort((a, b) => b.count - a.count || a.author.name.localeCompare(b.author.name))
  .map(({ author }) => author);

const lastId = url => Number(new URL(url, 'http://story').pathname.split('/').filter(Boolean).pop());

// /skills/prompt_lib/<project>, /skill/prompt_lib/<project>/<skill>[/<version>]: the project is the number after prompt_lib
const projectIdOf = url => {
  const parts = new URL(url, 'http://story').pathname.split('/').filter(Boolean);
  const id = Number(parts[parts.indexOf('prompt_lib') + 1]);
  return SKILLS[id] ? id : TEAM_PROJECT;
};

const folderOf = (projectId, name) => FOLDER_ORDER[projectId].find(f => f.name === name);

const rowOf = row => {
  const folder = row.folder && folderOf(row.project_id, row.folder);
  const rest = { ...row };
  delete rest.folder;
  return folder ? { ...rest, folder_id: folder.id, folder_name: folder.name } : rest;
};

const matches = (row, params) => {
  const query = (params.get('query') || '').toLowerCase();
  const tagsWanted = (params.get('tags') || '').split(',').filter(Boolean).map(Number);
  const ids = (params.get('ids') || '').split(',').filter(Boolean).map(Number);
  const authorId = Number(params.get('author_id')) || null;
  return (
    (!query || `${row.name} ${row.description}`.toLowerCase().includes(query)) &&
    tagsWanted.every(id => row.tags.some(t => t.id === id)) &&
    (!params.get('ids') || ids.includes(row.id)) &&
    (!authorId || row.authors.some(a => a.id === authorId)) &&
    (params.get('not_in_agents') !== 'true' || !row.used_by.length)
  );
};

const skillsList = url => {
  const params = new URL(url, 'http://story').searchParams;
  const rows = SKILLS[projectIdOf(url)]
    .filter(row => matches(row, params))
    .sort((a, b) => b.is_pinned - a.is_pinned || b.created_at.localeCompare(a.created_at))
    .map(rowOf);
  const limit = Number(params.get('limit')) || rows.length;
  return { rows: rows.slice(0, limit), total: rows.length };
};

// The project's tags with the number of skills per tag (skill_count), most used first
const tagsList = url => {
  const params = new URL(url, 'http://story').searchParams;
  const counts = new Map();
  (SKILLS[lastId(url)] || SKILLS[TEAM_PROJECT])
    .filter(row =>
      matches(
        row,
        new URLSearchParams({ query: params.get('query') || '', author_id: params.get('author_id') || '' }),
      ),
    )
    .forEach(row => row.tags.forEach(t => counts.set(t.name, (counts.get(t.name) || 0) + 1)));
  const rows = [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, skill_count]) => ({ ...tag(name), skill_count }));
  return { rows, total: rows.length };
};

const foldersList = url => {
  const projectId = SKILLS[lastId(url)] ? lastId(url) : TEAM_PROJECT;
  const folders = FOLDER_ORDER[projectId].map(f => ({
    meta: { is_pinned: false },
    ...f,
    entity_type: 'skill',
    owner_id: ME.id,
    entities_count: SKILLS[projectId].filter(row => row.folder === f.name).length,
  }));
  return { folders, total: folders.length };
};

const folderItems = url => {
  const id = lastId(url);
  const projectId = Object.keys(FOLDER_ORDER).find(p => FOLDER_ORDER[p].some(f => f.id === id));
  const folder = projectId && FOLDER_ORDER[projectId].find(f => f.id === id);
  const items = folder
    ? SKILLS[projectId].filter(row => row.folder === folder.name).map(row => ({ entity_id: row.id }))
    : [];
  return { items, total: items.length };
};

// The skill page: one draft version, so the skill can be deleted (the server refuses a skill with a published version)
const skillDetails = url => {
  const parts = new URL(url, 'http://story').pathname.split('/').filter(Boolean);
  const at = parts.indexOf('prompt_lib');
  const projectId = Number(parts[at + 1]);
  const row = (SKILLS[projectId] || []).find(r => r.id === Number(parts[at + 2]));
  if (!row) return {};
  const version = {
    id: row.id * 10,
    name: 'latest',
    status: 'draft',
    created_at: row.created_at,
    author_id: row.author.id,
    author: row.author,
    author_name: row.author.name,
    tags: row.tags,
    instructions: `# ${row.name}\n\n${row.description}`,
    meta: {},
    run_settings: null,
  };
  return {
    ...rowOf(row),
    versions: [version],
    version_details: version,
    version_id: version.id,
    default_version_id: version.id,
    meta: { default_version_id: version.id },
  };
};

// Before the team's routes: the first route whose part is in the path answers
export const skillRoutes = [
  ['/public_skills/', { rows: [], total: 0 }],
  ['/skills/prompt_lib/', skillsList],
  ['/skill/prompt_lib/', skillDetails],
  ['/tags/prompt_lib/', tagsList],
  ['/social/folders/prompt_lib/', foldersList],
  ['/social/folder_items/prompt_lib/', folderItems],
  ['/social/authors/', AUTHORS],
  ...ROUTES,
];

export const SKILL_IDS = {
  usedBySeven: 312,
  usedByThree: 310,
  usedByOne: 309,
  unused: 306,
};

// Skills · Discover: the public catalog (/public_skills/, /public_skill/<id>) on the approved prototype's six skills
// (discover.skills.js), in the shapes dev returns: the list row of public_skills (authors, tags, likes, is_liked,
// is_pinned) and the details of public_skill (versions, version_details). Fields dev does not return yet ride on the
// same row, named as the issue's «backend» list asks for them: rating {average, count}, tasks, in_your_agents.
const at = date => `${date}T10:00:00Z`;

const catalogRow = s => ({
  id: s.id,
  name: s.name,
  description: s.description,
  owner_id: s.authors[0].id,
  created_at: at(s.created),
  authors: s.authors,
  author: s.authors[0],
  tags: [tag(s.category)],
  status: 'published',
  is_forked: false,
  is_pinned: false,
  icon_meta: {},
  meta: {},
  likes: s.likes,
  is_liked: s.is_liked,
  // not on dev yet: the issue's «backend» list
  rating: s.rating,
  tasks: s.tasks,
  in_your_agents: s.in_your_agents,
});

const CATALOG_ROWS = CATALOG.map(catalogRow);
const catalogById = new Map(CATALOG.map(s => [s.id, s]));

// The list answers as dev does: the search by name and description, my_liked, limit and offset
const catalogList = url => {
  const params = new URL(url, 'http://story').searchParams;
  const query = (params.get('query') || '').toLowerCase();
  const rows = CATALOG_ROWS.filter(
    s =>
      (params.get('my_liked') !== 'true' || s.is_liked) &&
      (!query || `${s.name} ${s.description}`.toLowerCase().includes(query)),
  );
  return { rows, total: rows.length };
};

// Published versions newest first; version_details is the default one (the prototype's vdef)
const catalogDetails = url => {
  const s = catalogById.get(lastId(url));
  if (!s) return {};
  const versions = s.versions.map((name, index) => ({
    id: s.id * 10 + index + 1,
    name,
    status: 'published',
    created_at: at(s.created),
  }));
  const current = versions.find(v => v.name === s.default_version) || versions[versions.length - 1];
  return {
    ...catalogRow(s),
    versions: [...versions].reverse(),
    version_details: {
      ...current,
      author: s.authors[0],
      author_id: s.authors[0].id,
      tags: [tag(s.category)],
      instructions: s.instructions,
      meta: {},
      icon_meta: {},
    },
  };
};

// The personal project's agents for «Add to Agent» (AttachToAgentDialog): its version id on meta, as the list row has it
const agentsAnswer = agentRoutes.find(([part]) => part === '/applications/prompt_lib/')[1];
const agentVersionId = id => id * 10;
const agentsForAttach = url => {
  const answer = agentsAnswer(url);
  return {
    ...answer,
    rows: answer.rows.map(row => ({
      ...row,
      meta: { ...row.meta, default_version_id: agentVersionId(row.id) },
    })),
  };
};

// agents_with_skill/<project>/<skill>: the agents of yours that have it, the dialog marks them «Already added»
const agentsWithSkill = url => {
  const s = catalogById.get(lastId(url));
  const rows = (s?.in_your_agents || []).map(agent => ({ entity_version_id: agentVersionId(agent.id) }));
  return { rows, total: rows.length };
};

// Before the team's routes: the first route whose part is in the path answers
export const skillDiscoverRoutes = [
  ['/public_skills/prompt_lib/', catalogList],
  ['/public_skill/prompt_lib/', catalogDetails],
  ['/skill_categories/', { categories: [...new Set(CATALOG.map(s => s.category))].map(name => ({ name })) }],
  ['/social/like/prompt_lib/', {}],
  ['/platform_settings/', { skill_catalog_new_item_days: 14 }],
  ['/agents_with_skill/prompt_lib/', agentsWithSkill],
  ['/applications/prompt_lib/', agentsForAttach],
  ...skillRoutes,
];

export const CATALOG_SKILL_IDS = {
  // two published versions, in one agent of yours (Copy Reviewer)
  bugReport: 100003,
  // bookmarked, the best rated
  brander: 100001,
  // no ratings yet
  performanceReview: 100002,
};
