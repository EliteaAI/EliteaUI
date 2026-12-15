import { formatUserName } from '../helpers/analyticsCommon.helpers.js';
import { toNumber as number } from '../helpers/analyticsFormat.helpers.js';

// Rows of the six list tabs in one shape, whatever the endpoint calls its fields:
// runs, failed, users, ms (average time), cost + costParts, tokens + tokenParts, last.
// costParts and tokenParts are [input, output, cache read, cache write].

const costParts = row => [
  number(row.input_cost),
  number(row.output_cost),
  number(row.cache_read_cost),
  number(row.cache_creation_cost),
];

const tokenParts = row => [
  number(row.input_tokens),
  number(row.output_tokens),
  number(row.cache_read_tokens),
  number(row.cache_creation_tokens),
];

const spend = (row, cost) => ({
  cost: number(cost),
  costParts: costParts(row),
  tokens: number(row.total_tokens),
  tokenParts: tokenParts(row),
});

// Agent rows carry no type; the costs answer does, by id (it lists the biggest spenders, so the rest stay untyped)
export const toKindById = costsAnswer =>
  new Map(
    (costsAnswer?.by_agent ?? [])
      .filter(agent => agent.entity_id != null && agent.entity_kind)
      .map(agent => [String(agent.entity_id), agent.entity_kind]),
  );

// The type of an agent listed in a card: the answer's own, else the one the costs answer gives by id
const kindOf = (agent, kindById) => agent.kind ?? kindById.get(String(agent.entity_id)) ?? null;

export const toAgentRows = (answer, kindById = new Map()) =>
  (answer?.rows ?? []).map(row => ({
    key: String(row.entity_id),
    id: String(row.entity_id),
    name: row.entity_name || `Agent #${row.entity_id}`,
    kind: kindById.get(String(row.entity_id)) ?? null,
    runs: number(row.events),
    failed: number(row.errors),
    users: number(row.users),
    ms: number(row.avg_duration_ms),
    ...spend(row, row.llm_cost),
  }));

export const toSkillRows = answer =>
  (answer?.rows ?? []).map(row => ({
    key: `${row.skill_project_id}-${row.skill_id}`,
    id: `${row.skill_project_id}-${row.skill_id}`,
    name: row.skill_name || 'Unnamed skill',
    deleted: Boolean(row.deleted),
    runs: number(row.runs),
    inAgents: number(row.in_agent_uses),
    failed: number(row.errors),
    users: number(row.users),
    agentsUsing: number(row.agents_using),
    ms: number(row.avg_duration_ms),
    last: row.last_used ?? null,
    ...spend(row, row.cost),
  }));

export const toToolRows = answer =>
  (answer?.rows ?? []).map(row => ({
    key: row.tool_name,
    id: row.tool_name,
    name: row.tool_name,
    runs: number(row.calls),
    failed: number(row.errors),
    users: number(row.users),
    ms: number(row.avg_duration_ms),
  }));

export const toChatRows = answer =>
  (answer?.rows ?? []).map(row => ({
    key: row.conversation_uuid,
    id: row.conversation_uuid,
    name: row.chat_name || `Chat ${String(row.conversation_uuid).slice(0, 8)}`,
    isPrivate: Boolean(row.is_private),
    deleted: Boolean(row.is_deleted),
    chatId: row.can_open ? row.conversation_id : null,
    owner: row.owner_email || '',
    runs: number(row.responses),
    failed: number(row.errors),
    users: number(row.users),
    ms: number(row.avg_duration_ms),
    last: row.last_activity ?? null,
    perResponse: number(row.avg_cost_per_response),
    ...spend(row, row.llm_cost),
  }));

export const toUserRows = answer =>
  (answer?.rows ?? []).map(row => ({
    key: String(row.user_id),
    id: String(row.user_id),
    name: formatUserName(row),
    deleted: Boolean(row.user_deleted),
    days: number(row.active_days),
    llm: number(row.llm_events),
    tool: number(row.tool_events),
    agent: number(row.agent_events),
    skill: number(row.skill_events),
    // «Failed» is out of every tracked call of the user
    failed: number(row.errors),
    events: number(row.total_events),
    ...spend(row, row.llm_cost),
  }));

// The chats tab's tiles and charts: totals, who answers, one point per day
export const toChatSummary = answer => {
  const kpis = answer?.kpis ?? {};
  return {
    chats: number(kpis.active_chats),
    responses: number(kpis.responses),
    users: number(kpis.users),
    failed: number(kpis.errors),
    cost: number(kpis.llm_cost),
    tokens: number(kpis.total_tokens),
    perChat: number(kpis.avg_cost_per_chat),
    perResponse: number(kpis.avg_cost_per_response),
    projectShare: number(kpis.share_of_project_cost),
    answers: (answer?.by_participant_type ?? []).map(part => ({
      type: part.type,
      responses: number(part.responses),
      tokens: number(part.total_tokens),
      cost: number(part.llm_cost),
    })),
    daily: (answer?.daily ?? []).map(day => ({
      date: day.date,
      responses: number(day.responses),
      tokens: number(day.total_tokens),
      cost: number(day.llm_cost),
    })),
  };
};

// Active users per bucket: [start, end, active, used AI] with dates as yyyy-MM-dd
export const toActivityRows = answer =>
  (answer?.buckets ?? []).map(bucket => [
    String(bucket.bucket_start).slice(0, 10),
    // the bucket's end is the start of the next one
    bucket.bucket_end
      ? new Date(new Date(bucket.bucket_end).getTime() - 86400000).toISOString().slice(0, 10)
      : String(bucket.bucket_start).slice(0, 10),
    number(bucket.active_users),
    number(bucket.ai_active_users),
  ]);

// The card behind a chat: its numbers, the day by day series and the tables of the Breakdown
export const toChatCard = answer => {
  if (!answer) return null;
  const kpis = answer.kpis ?? {};
  return {
    id: answer.conversation_uuid,
    name: answer.chat_name || `Chat ${String(answer.conversation_uuid).slice(0, 8)}`,
    isPrivate: Boolean(answer.is_private),
    deleted: Boolean(answer.is_deleted),
    chatId: answer.can_open ? answer.conversation_id : null,
    ownerId: answer.owner?.id ?? null,
    responses: number(kpis.responses),
    failed: number(kpis.errors),
    users: number(kpis.users),
    ms: number(kpis.avg_duration_ms),
    first: kpis.first_activity ?? null,
    last: kpis.last_activity ?? null,
    ...spend(kpis, kpis.llm_cost),
    daily: (answer.daily ?? []).map(day => ({
      date: day.date,
      responses: number(day.responses),
      tokens: number(day.total_tokens),
      cost: number(day.llm_cost),
    })),
    participants: (answer.by_participant ?? []).map(part => ({
      key: `${part.participant_type}:${part.participant_id ?? ''}`,
      id: part.participant_id == null ? null : String(part.participant_id),
      type: part.participant_type,
      name: part.participant_name || '',
      responses: number(part.responses),
      tokens: number(part.total_tokens),
      cost: number(part.llm_cost),
    })),
    models: (answer.by_model ?? []).map(model => ({
      key: model.model_name,
      name: model.display_name || model.model_name,
      responses: number(model.runs),
      calls: number(model.calls),
      tokens: number(model.total_tokens),
      cost: number(model.llm_cost),
    })),
    people: (answer.by_user ?? []).map(person => ({
      key: String(person.user_id),
      id: String(person.user_id),
      name: formatUserName(person),
      responses: number(person.responses),
      tokens: number(person.total_tokens),
      cost: number(person.llm_cost),
    })),
    tools: (answer.tools ?? []).map(tool => ({
      key: tool.tool_name,
      id: tool.tool_name,
      name: tool.tool_name,
      calls: number(tool.calls),
      failed: number(tool.errors),
    })),
  };
};

// A response of a chat: who answered, with what, and how it ended
export const toChatResponses = answer =>
  (answer?.rows ?? []).map(run => ({
    key: run.run_id,
    id: run.run_id,
    started: run.started_at ?? '',
    user: formatUserName(run),
    answeredBy: run.participant_name || '',
    answerType: run.participant_type,
    models: (run.models ?? []).map(model => model.display_name || model.model_name).filter(Boolean),
    tokens: number(run.total_tokens),
    cost: number(run.llm_cost),
    failed: Boolean(run.is_error),
  }));

// ----- the cards behind a row of the other tabs ------------------------------------------------------------------

const toModels = (rows = []) =>
  rows.map(model => ({
    key: `${model.model_scope ?? ''}:${model.model_name}`,
    name: model.display_name || model.model_name,
    runs: number(model.runs),
    calls: number(model.calls),
    tokens: number(model.total_tokens),
    cost: number(model.cost),
  }));

const toPeople = (rows = [], count) =>
  rows.map(person => ({
    key: String(person.user_id),
    id: person.user_id == null ? null : String(person.user_id),
    name: formatUserName(person),
    deleted: Boolean(person.user_deleted),
    ...count(person),
  }));

const toUses = (rows = []) =>
  rows.map(item => ({
    key: item.trigger_source,
    name: item.trigger_source,
    runs: number(item.runs),
    tokens: number(item.total_tokens),
    cost: number(item.cost),
  }));

// A run of an agent, a pipeline or a skill: who started it, with what, and how it ended
const toRun = run => ({
  key: run.run_id,
  id: run.run_id,
  started: run.started_at ?? '',
  user: formatUserName(run),
  version: run.version_name || '',
  models: (run.models ?? (run.model_name ? [{ display_name: run.model_name }] : []))
    .map(model => model.display_name || model.model_name)
    .filter(Boolean),
  tokens: number(run.total_tokens),
  cost: number(run.cost),
  failed: Boolean(run.is_error),
  conversationId: run.conversation_id ?? null,
  conversationUuid: run.conversation_uuid ?? null,
  rootProjectId: run.root_project_id ?? null,
  trigger: run.trigger_source || '',
});

// The card behind an agent or a pipeline
export const toAgentCard = answer => {
  if (!answer) return null;
  const kpis = answer.kpis ?? {};
  return {
    id: String(answer.entity_id),
    name: answer.entity_name || `Agent #${answer.entity_id}`,
    kind: answer.kind ?? null,
    runs: number(kpis.total_events),
    failed: number(kpis.errors),
    users: number(kpis.unique_users),
    ms: number(kpis.avg_duration_ms),
    ...spend(kpis, kpis.llm_cost),
    evaluation: {
      runs: number(answer.evaluation?.runs),
      tokens: number(answer.evaluation?.tokens),
    },
    daily: (answer.daily_usage ?? []).map(day => ({
      date: day.date,
      runs: number(day.events),
      failed: number(day.errors),
    })),
    models: toModels(answer.by_model),
    tools: (answer.tools ?? []).map(tool => ({
      key: tool.tool_name,
      id: tool.tool_name,
      name: tool.tool_name,
      calls: number(tool.calls),
    })),
    skills: (answer.skills ?? []).map(skill => ({
      key: `${skill.skill_project_id}-${skill.skill_id}`,
      id: `${skill.skill_project_id}-${skill.skill_id}`,
      name: skill.skill_name,
      deleted: Boolean(skill.deleted),
      uses: number(skill.uses),
    })),
    people: toPeople(answer.users, person => ({
      runs: number(person.events),
      failed: number(person.errors),
      ms: number(person.avg_duration_ms),
    })),
    versions: (answer.by_version ?? []).map(version => ({
      key: String(version.version_id),
      name: version.version_name || `Version ${version.version_id}`,
      runs: number(version.runs),
      tokens: number(version.total_tokens),
      cost: number(version.cost),
    })),
    sources: toUses(answer.by_trigger_source),
  };
};

export const toAgentRuns = answer => (answer?.rows ?? []).map(toRun);

// The card behind a skill
export const toSkillCard = (answer, kindById = new Map()) => {
  if (!answer) return null;
  const kpis = answer.kpis ?? {};
  return {
    id: `${answer.skill_project_id}-${answer.skill_id}`,
    name: answer.skill_name || `Skill #${answer.skill_id}`,
    deleted: Boolean(answer.deleted),
    runs: number(kpis.runs),
    inAgents: number(kpis.in_agent_uses),
    failed: number(kpis.errors),
    users: number(kpis.users),
    ms: number(kpis.avg_duration_ms),
    body: number(kpis.avg_est_body_tokens),
    ...spend(kpis, kpis.cost),
    daily: (answer.daily ?? []).map(day => ({
      date: day.date,
      runs: number(day.runs),
      inAgents: number(day.in_agent_uses),
    })),
    models: toModels(answer.by_model),
    people: toPeople(answer.by_user, person => ({
      runs: number(person.runs),
      inAgents: number(person.in_agent_uses),
      tokens: number(person.total_tokens),
      cost: number(person.cost),
    })),
    agents: (answer.agents ?? []).map(agent => ({
      key: String(agent.entity_id),
      id: String(agent.entity_id),
      name: agent.entity_name,
      kind: kindOf(agent, kindById),
      deleted: Boolean(agent.deleted),
      uses: number(agent.uses),
      runs: number(agent.runs),
      last: agent.last_used ?? null,
    })),
    versions: (answer.by_version ?? []).map(version => ({
      key: String(version.version_id),
      name: version.version_name || `Version ${version.version_id}`,
      runs: number(version.runs),
      inAgents: number(version.in_agent_uses),
      tokens: number(version.total_tokens),
      cost: number(version.cost),
    })),
    triggers: (answer.by_trigger_source ?? []).map(item => ({
      key: item.trigger_source,
      name: item.trigger_source,
      runs: number(item.runs),
      inAgents: number(item.in_agent_uses),
      tokens: number(item.total_tokens),
      cost: number(item.cost),
    })),
    how: (answer.by_source ?? []).map(item => ({
      key: item.source,
      name: item.source,
      uses: number(item.uses),
    })),
    recent: (answer.recent_runs ?? []).map(toRun),
  };
};

// The card behind a tool
export const toToolCard = (answer, kindById = new Map()) => {
  if (!answer) return null;
  const kpis = answer.kpis ?? {};
  return {
    id: answer.tool_name,
    name: answer.tool_name,
    runs: number(kpis.total_calls),
    failed: number(kpis.errors),
    users: number(kpis.unique_users),
    ms: number(kpis.avg_duration_ms),
    daily: (answer.daily_usage ?? []).map(day => ({
      date: day.date,
      runs: number(day.calls),
      failed: number(day.errors),
    })),
    people: toPeople(answer.users, person => ({
      calls: number(person.calls),
      failed: number(person.errors),
      ms: number(person.avg_duration_ms),
    })),
    agents: (answer.agents ?? []).map(agent => ({
      key: String(agent.entity_id),
      id: agent.entity_id == null ? null : String(agent.entity_id),
      name: agent.entity_name,
      kind: kindOf(agent, kindById),
      calls: number(agent.calls),
    })),
  };
};

// The card behind a user
export const toUserCard = (answer, kindById = new Map()) => {
  if (!answer) return null;
  const kpis = answer.kpis ?? {};
  return {
    id: String(answer.user_id),
    name: formatUserName(answer),
    deleted: Boolean(answer.user_deleted),
    llm: number(kpis.llm_events),
    toolCalls: number(kpis.tool_events),
    agentRuns: number(kpis.agent_events),
    events: number(kpis.total_events),
    days: number(kpis.active_days),
    failed: number(kpis.errors),
    ...spend(kpis, kpis.llm_cost),
    daily: (answer.daily_activity ?? []).map(day => ({
      date: day.date,
      llm: number(day.llm),
      toolCalls: number(day.tool),
      agentRuns: number(day.agent),
    })),
    agents: (answer.agents ?? []).map(agent => ({
      key: String(agent.entity_id),
      id: String(agent.entity_id),
      name: agent.entity_name,
      kind: kindOf(agent, kindById),
      runs: number(agent.runs),
    })),
    models: (answer.models ?? []).map(model => ({
      key: model.model_name,
      name: model.display_name || model.model_name,
      calls: number(model.calls),
    })),
    tools: (answer.tools ?? []).map(tool => ({
      key: tool.tool_name,
      id: tool.tool_name,
      name: tool.tool_name,
      calls: number(tool.calls),
    })),
  };
};
