// Sample answers of the Discover concept stories, in the shapes dev returns: the list row of
// public_applications (meta.adoption = runs and projects, likes, is_liked, is_pinned, authors, tags) and the details of
// public_application/<id> (version_details: model, welcome message, starters, instructions, tools; versions).
// Fields dev does not return yet ride on the same row, named as the issue's «backend» list asks for them:
// rating {average, count, mine}, latest_version {name, published_at}, works_with, tasks.
// Everything else on the screen (menu, chats, permissions) is the team's sample workspace (sampleApp.data.js).
import { ROUTES, STATE } from '@/[fsd]/stories/lib/sampleApp.data';

import { AGENTS } from './discover.agents';

let tagId = 500;
const tagIds = new Map();
const tag = name => {
  if (!tagIds.has(name)) tagIds.set(name, tagId++);
  return { id: tagIds.get(name), name, data: {} };
};

const at = date => `${date}T10:00:00Z`;

const latestOf = agent =>
  agent.versions[agent.versions.length - 1] || { name: 'latest', date: agent.created };

const row = agent => {
  const latest = latestOf(agent);
  return {
    id: agent.id,
    name: agent.name,
    description: agent.description,
    owner_id: agent.authors[0].id,
    created_at: at(agent.created),
    authors: agent.authors,
    author: agent.authors[0],
    tags: [tag(agent.category)],
    status: 'published',
    is_forked: false,
    icon_meta: {},
    meta: {
      adoption: { conversation_count: agent.runs, project_count: agent.projects, project_ids: [] },
      default_version_id: agent.id * 100 + agent.versions.length,
    },
    agent_type: 'classic',
    is_pinned: agent.is_pinned,
    likes: agent.likes,
    is_liked: agent.is_liked,
    // not on dev yet: the issue's «backend» list
    rating: { average: agent.rating.average, count: agent.rating.count },
    latest_version: { name: latest.name, published_at: at(latest.date) },
    works_with: agent.works,
    tasks: agent.tasks,
  };
};

const ROWS = AGENTS.map(row);

const byId = new Map(AGENTS.map(agent => [agent.id, agent]));

// A tool of type application: an agent this agent calls (as version_details.tools on dev)
const subagentTool = (name, index) => ({
  id: 9000 + index,
  type: 'application',
  name,
  settings: {},
});

const details = agent => {
  const versions = agent.versions.map((version, index) => ({
    id: agent.id * 100 + index + 1,
    name: version.name,
    created_at: at(version.date),
    status: 'published',
  }));
  const latest = versions[versions.length - 1];
  return {
    ...row(agent),
    versions: [...versions].reverse(),
    version_details: {
      id: latest.id,
      name: latest.name,
      author: agent.authors[0],
      author_id: agent.authors[0].id,
      tags: [tag(agent.category)],
      instructions: agent.instructions,
      application_id: agent.id,
      llm_settings: { model_name: agent.model, temperature: 0.7 },
      variables: [],
      tools: agent.subagents.map(subagentTool),
      conversation_starters: agent.starters,
      agent_type: 'classic',
      welcome_message: agent.welcome,
      status: 'published',
      created_at: latest.created_at,
      meta: {},
      is_forked: false,
      icon_meta: {},
    },
  };
};

const detailsAnswer = url => {
  const id = Number(new URL(url, 'http://story').pathname.split('/').filter(Boolean).pop());
  const agent = byId.get(id);
  return agent ? details(agent) : {};
};

// The list answers as dev does: published classic agents, the search by name and description, pinned first
const listAnswer = url => {
  const params = new URL(url, 'http://story').searchParams;
  if (params.get('my_liked') === 'true') {
    const rows = ROWS.filter(agent => agent.is_liked);
    return { rows, total: rows.length };
  }
  const query = (params.get('query') || '').toLowerCase();
  const rows = ROWS.filter(
    agent => !query || `${agent.name} ${agent.description}`.toLowerCase().includes(query),
  );
  return { rows, total: rows.length };
};

const CATEGORIES = [...new Set(AGENTS.map(agent => agent.category))].map(name => ({ name }));

// Before the team's routes: the first route whose part is in the path answers
export const routes = [
  ['/public_application/prompt_lib/', detailsAnswer],
  ['/public_applications/prompt_lib', listAnswer],
  ['/agent_categories/', { categories: CATEGORIES }],
  ['/social/like/prompt_lib/', {}],
  ['/platform_settings/', { agent_catalog_new_item_days: 14 }],
  ...ROUTES,
];

export const state = {
  ...STATE,
  settings: { ...STATE.settings, project: { id: STATE.settings?.project?.id ?? 42, name: 'Product Team' } },
};

export const AGENT_IDS = {
  // the most used agent, pinned: a greeting, two starters, no sub-agents
  presentation: 673,
  // calls another agent and works with five services; four starters
  architect: 715,
  // no greeting: the side card shows the description; works with GitHub
  codeReview: 668,
  // three versions
  testCasesCreator: 721,
};
