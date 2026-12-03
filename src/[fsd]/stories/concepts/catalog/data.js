// Sample data of the catalog concept's stories: the agents, folders, tags and authors of a personal project (Yours)
// and of a team project (Team), answered over the team's sample workspace (sampleApp.data.js) so the rest of the
// screen (menu, chats, permissions) is the team's. Lists answer as the back end does: search, tags (all of them, one
// condition per tag), folder (ids) and author (a version by that author), pinned first, then the newest.
import { ROUTES, STATE } from '@/[fsd]/stories/lib/sampleApp.data';

const PERSONAL_ID = 7;
const TEAM_ID = 42;

const person = (id, name) => ({ id, name, avatar: '' });
// The viewer (sampleApp.data.js › USER): author id 1
const ME = person(1, 'George Smith');
const ANNA = person(21, 'Anna Lee');
const MARCO = person(22, 'Marco Rossi');
const PRIYA = person(23, 'Priya Nair');
const TOM = person(24, 'Tom Becker');
const SOFIA = person(25, 'Sofia Garcia');
const KEN = person(26, 'Ken Ito');
const LENA = person(27, 'Lena Novak');

let tagId = 100;
const tagIds = new Map();
const tag = name => {
  if (!tagIds.has(name)) tagIds.set(name, tagId++);
  return { id: tagIds.get(name), name, data: {} };
};

const agent = (projectId, [id, name, description, tags, folder, created, extra = {}]) => {
  const authors = extra.authors || [ME];
  return {
    id,
    name,
    description,
    tags: tags.map(tag),
    folder,
    authors,
    author: authors[0],
    icon_meta: {},
    is_pinned: false,
    is_forked: false,
    status: 'draft',
    project_id: projectId,
    created_at: `${created}T10:00:00Z`,
    ...extra,
  };
};

// Yours: the agents of the approved prototype's personal project
const YOURS = [
  [
    11,
    'Competitor Teardown',
    'Walks through a competitor product flow from screenshots and lists what it does better, worse and differently.',
    ['research'],
    'Research',
    '2026-11-19',
  ],
  [
    10,
    'Workshop Planner',
    'Plans a design workshop: agenda by the minute, exercises, the board outline and the follow-up email.',
    ['facilitation'],
    '',
    '2026-11-18',
  ],
  [
    9,
    'Release Notes Drafter',
    'Writes user-facing release notes from merged pull requests and Jira tickets, grouped by what changed for the user.',
    ['writing'],
    '',
    '2026-11-17',
    { is_pinned: true },
  ],
  [
    8,
    'Design Review Buddy',
    'A second look at a screen before the design review: hierarchy, consistency with the design system, missing states.',
    ['design', 'review'],
    'Design reviews',
    '2026-11-16',
  ],
  [
    7,
    'Accessibility Checker',
    'Reviews a screen or a piece of HTML against WCAG 2.2 AA: contrast, focus order, labels and target sizes.',
    ['accessibility', 'review'],
    'Design reviews',
    '2026-11-15',
  ],
  [
    6,
    'Interview Synthesizer',
    'Reads user interview transcripts and pulls out pains, needs and quotes, each with the line it comes from.',
    ['research'],
    'Research',
    '2026-11-14',
  ],
  [
    5,
    'UX Copy Editor',
    'Rewrites interface text so it is short and plain: buttons, empty states, errors and tooltips. Keeps the product terms as they are.',
    ['copy'],
    '',
    '2026-11-13',
  ],
  [
    4,
    'Figma Spec Writer',
    'Turns a Figma frame link and a short task into a spec developers can build from: states, sizes, tokens and acceptance lines.',
    ['design', 'specs'],
    'Design reviews',
    '2026-11-12',
  ],
  [
    3,
    'Copy Reviewer',
    'Reviews product copy before a release: checks terms against the glossary, tone and length limits, and lists every change it suggests.',
    [],
    '',
    '2026-11-02',
  ],
  [2, 'Research Notes', '', [], 'Research', '2026-11-02'],
  [
    1,
    'UX Design Analyst',
    'Analyses a user flow from screenshots: counts steps and clicks, finds dead ends and the states nobody drew.',
    [],
    'Design reviews',
    '2026-11-01',
  ],
].map(row => agent(PERSONAL_ID, row));

// Team: a team project's agents by several people; two published, one forked, one without a description
const TEAM = [
  [
    201,
    'Refund Desk',
    'Answers refund requests from the help center: checks the order, the policy and drafts the reply for the agent to send.',
    ['support', 'writing'],
    'Support desk',
    '2026-11-22',
    { authors: [ANNA, ME], is_pinned: true },
  ],
  [
    202,
    'Jira Triage',
    'Sorts new bugs by product area, finds duplicates and suggests an owner and a priority.',
    ['jira', 'qa', 'engineering'],
    '',
    '2026-11-21',
    { authors: [MARCO], status: 'published' },
  ],
  [
    203,
    'Test Architect',
    'Plans the test work of a feature: risks, the cases worth automating and the order to run them in.',
    ['qa', 'regression'],
    'Release flow',
    '2026-11-20',
    { authors: [PRIYA] },
  ],
  [
    204,
    'Release Notes Writer',
    'Turns merged tickets into release notes for customers, grouped by what changed for them.',
    ['writing', 'jira'],
    'Release flow',
    '2026-11-19',
    { authors: [ME] },
  ],
  [
    205,
    'Code Reviewer',
    'Reviews a pull request against the team rules: naming, tests, risky changes and what to ask the author.',
    ['engineering', 'code', 'regression'],
    '',
    '2026-11-18',
    { authors: [TOM, MARCO] },
  ],
  [
    206,
    'Smoke Test Runner',
    'Runs the smoke suite on a stand and reports what failed, with the steps to reproduce it.',
    ['qa', 'regression'],
    'Smoke tests',
    '2026-11-17',
    { authors: [PRIYA], is_forked: true },
  ],
  [
    207,
    'Sales Call Prep',
    'Collects what we know about a client before the call: past deals, open tickets and the people on their side.',
    ['sales'],
    '',
    '2026-11-16',
    { authors: [SOFIA], status: 'published' },
  ],
  [208, 'Support Reply Drafter', '', ['support'], 'Support desk', '2026-11-15', { authors: [ANNA] }],
  [
    209,
    'Data Quality Check',
    'Reads a table, finds empty, duplicated and odd values and writes what to fix first.',
    ['data', 'reporting'],
    '',
    '2026-11-14',
    { authors: [KEN] },
  ],
  [
    210,
    'Weekly Status Report',
    'Collects the week’s Jira progress and drafts the Friday report for the delivery manager.',
    ['reporting', 'jira'],
    '',
    '2026-11-13',
    { authors: [ME, LENA] },
  ],
  [
    211,
    'Onboarding Buddy',
    'Answers a newcomer’s questions from the team space and points to the person who knows more.',
    ['onboarding', 'support'],
    '',
    '2026-11-12',
    { authors: [LENA] },
  ],
  [
    212,
    'Contract Reviewer',
    'Points out risky clauses in a vendor contract and suggests safer wording.',
    ['legal'],
    '',
    '2026-11-11',
    { authors: [SOFIA] },
  ],
  [
    213,
    'Candidate Screening',
    'Reads a CV, scores it against the vacancy and drafts the interview questions.',
    ['hiring'],
    '',
    '2026-11-10',
    { authors: [TOM] },
  ],
  [
    214,
    'Regression Planner',
    'Picks the regression cases a release needs from what changed in it.',
    ['qa', 'regression', 'code'],
    'Smoke tests',
    '2026-11-09',
    { authors: [MARCO, PRIYA] },
  ],
].map(row => agent(TEAM_ID, row));

const AGENTS = { [PERSONAL_ID]: YOURS, [TEAM_ID]: TEAM };
// Folders in the product's order: pinned first (FolderSection lists them as the request answers)
const FOLDER_ORDER = {
  [PERSONAL_ID]: [
    { id: 502, name: 'Design reviews' },
    { id: 501, name: 'Research' },
  ],
  [TEAM_ID]: [
    { id: 601, name: 'Support desk', meta: { is_pinned: true } },
    { id: 602, name: 'Release flow' },
    { id: 603, name: 'Smoke tests' },
  ],
};
// Authors of a team project, most agents first (/social/authors/<project>?sort_by=application)
const AUTHORS = [ANNA, MARCO, PRIYA, TOM, SOFIA, KEN, LENA, ME]
  .map(author => ({ author, count: TEAM.filter(row => row.authors.some(a => a.id === author.id)).length }))
  .sort((a, b) => b.count - a.count || a.author.name.localeCompare(b.author.name))
  .map(({ author }) => author);

const projectIdOf = url => {
  const id = Number(new URL(url, 'http://story').pathname.split('/').filter(Boolean).pop());
  return AGENTS[id] ? id : TEAM_ID;
};

const folderOf = (projectId, name) => FOLDER_ORDER[projectId].find(f => f.name === name);

const rowOf = row => {
  const folder = row.folder && folderOf(row.project_id, row.folder);
  const rest = { ...row };
  delete rest.folder;
  return folder ? { ...rest, folder_id: folder.id, folder_name: folder.name } : rest;
};

const agentsList = url => {
  const params = new URL(url, 'http://story').searchParams;
  const query = (params.get('query') || '').toLowerCase();
  const tagsWanted = (params.get('tags') || '').split(',').filter(Boolean).map(Number);
  const ids = (params.get('ids') || '').split(',').filter(Boolean).map(Number);
  const authorId = Number(params.get('author_id')) || null;
  const rows = AGENTS[projectIdOf(url)]
    .filter(
      row =>
        (!query || `${row.name} ${row.description}`.toLowerCase().includes(query)) &&
        tagsWanted.every(id => row.tags.some(t => t.id === id)) &&
        (!params.get('ids') || ids.includes(row.id)) &&
        (!authorId || row.authors.some(a => a.id === authorId)),
    )
    .sort((a, b) => b.is_pinned - a.is_pinned || b.created_at.localeCompare(a.created_at))
    .map(rowOf);
  return { rows, total: rows.length };
};

// The project's tags with the number of agents per tag (application_count), most used first; the search narrows them
const tagsList = url => {
  const params = new URL(url, 'http://story').searchParams;
  const query = (params.get('query') || '').toLowerCase();
  const authorId = Number(params.get('author_id')) || null;
  const counts = new Map();
  AGENTS[projectIdOf(url)]
    .filter(
      row =>
        (!query || `${row.name} ${row.description}`.toLowerCase().includes(query)) &&
        (!authorId || row.authors.some(a => a.id === authorId)),
    )
    .forEach(row => row.tags.forEach(t => counts.set(t.name, (counts.get(t.name) || 0) + 1)));
  const rows = [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, application_count]) => ({ ...tag(name), application_count }));
  return { rows, total: rows.length };
};

const foldersList = url => {
  const projectId = projectIdOf(url);
  const folders = FOLDER_ORDER[projectId].map(f => ({
    meta: { is_pinned: false },
    ...f,
    entity_type: 'agent',
    owner_id: ME.id,
    entities_count: AGENTS[projectId].filter(row => row.folder === f.name).length,
  }));
  return { folders, total: folders.length };
};

const folderItems = url => {
  const id = Number(new URL(url, 'http://story').pathname.split('/').filter(Boolean).pop());
  const projectId = Object.keys(FOLDER_ORDER).find(p => FOLDER_ORDER[p].some(f => f.id === id));
  const folder = projectId && FOLDER_ORDER[projectId].find(f => f.id === id);
  const items = folder
    ? AGENTS[projectId].filter(row => row.folder === folder.name).map(row => ({ entity_id: row.id }))
    : [];
  return { items, total: items.length };
};

// Before the team's routes: the first route whose part is in the path answers
export const routes = [
  ['/public_applications/', { rows: [], total: 0 }],
  ['/applications/prompt_lib/', agentsList],
  ['/tags/prompt_lib/', tagsList],
  ['/social/folders/prompt_lib/', foldersList],
  ['/social/folder_items/prompt_lib/', folderItems],
  ['/social/authors/', AUTHORS],
  ...ROUTES,
];

const project = projectId =>
  projectId === PERSONAL_ID ? { id: PERSONAL_ID, name: 'Personal' } : { id: TEAM_ID, name: 'Product Team' };

export const state = projectId => ({
  ...STATE,
  settings: { ...STATE.settings, project: project(projectId) },
  user: { ...STATE.user, author_id: ME.id },
});

export const YOURS_PROJECT = PERSONAL_ID;
export const TEAM_PROJECT = TEAM_ID;
export const ANNA_ID = ANNA.id;
// For the skill stories (skills.data.js): the same people, and the agents that use a project's skills
export const PEOPLE = { ME, ANNA, MARCO, PRIYA, TOM, SOFIA, KEN, LENA };
export const agentsOf = projectId => AGENTS[projectId] || [];
