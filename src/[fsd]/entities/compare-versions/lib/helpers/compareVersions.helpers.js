import { buildVersionOption, formatVersionMeta } from '@/[fsd]/entities/version';

import { dependencyKey, sameSkillLists } from './compareSkills.helpers';

export { formatVersionMeta };

const PREFER_CACHED_RESULT = true;

const resolveToolEntityType = tool => {
  if (tool.type !== 'application') return tool.entity_type ?? 'toolkit';
  if (tool.agent_type === 'pipeline') return 'pipeline';
  return 'agent';
};

const resolveToolId = tool => {
  if (tool.type === 'application') return tool.settings?.application_id ?? tool.id;
  return tool.id;
};

// A linked agent or pipeline is gone, or not visible, when the version API found no version for it:
// it then sends no agent_type. A toolkit or MCP is gone when the version carries no tool id.
const isToolAvailable = tool =>
  tool.type === 'application' ? Boolean(tool.settings?.application_id && tool.agent_type) : tool.id != null;

const toCompareTool = tool => ({
  ...tool,
  id: resolveToolId(tool),
  entityType: resolveToolEntityType(tool),
  isAvailable: isToolAvailable(tool),
});

/** An attached skill as the compare lists it: skills pair by `skill_id`. */
export const toCompareSkill = skill => ({ ...skill, id: skill.skill_id, entityType: 'skill' });

export const extractAgentCompareData = versionDetail => {
  const vd = versionDetail ?? {};
  return {
    instructions: vd.instructions ?? '',
    welcome_message: vd.welcome_message ?? '',
    conversation_starters: vd.conversation_starters ?? [],
    tools: [
      ...(vd.tools ?? []).map(t => ({ ...t, id: resolveToolId(t), entityType: resolveToolEntityType(t) })),
      ...(vd.skills ?? []).map(toCompareSkill),
    ],
  };
};

/** Pipeline version fields the compare wizard shows; `instructions` holds the pipeline YAML. */
export const extractPipelineCompareData = versionDetail => {
  const vd = versionDetail ?? {};
  return {
    instructions: vd.instructions ?? '',
    welcome_message: vd.welcome_message ?? '',
    conversation_starters: vd.conversation_starters ?? [],
    tools: (vd.tools ?? []).map(toCompareTool),
    run_settings: {
      step_limit: vd.meta?.step_limit ?? null,
      ignore_project_context: Boolean(vd.meta?.ignore_project_context),
    },
    // A cron trigger kept on the version until the schedule migration; read only
    legacy_trigger: vd.pipeline_settings?.trigger?.cron ? vd.pipeline_settings.trigger : null,
  };
};

/**
 * A public version and a fork never share a tool id: the public version links its sub-agents to copies that live in
 * the public project, and keeps its toolkits as definitions. So tools are matched by what the user sees: an agent or
 * a pipeline by its name, a toolkit by its type and name.
 */
export const buildPublicCompareKey = tool => {
  if (tool.entityType === 'skill') return `skill:${tool.name}`;
  return tool.type === 'application'
    ? `${resolveToolEntityType(tool)}:${tool.name}`
    : `toolkit:${tool.type}:${tool.name}`;
};

/**
 * A version of this agent, shaped to be compared with a public version. Its skills pair with the public ones by
 * name: the ids of a skill and of its public original never agree.
 */
export const extractAgentCompareDataForPublic = versionDetail => {
  const data = extractAgentCompareData(versionDetail);
  return {
    ...data,
    tools: data.tools.map(tool => ({
      ...tool,
      // A skill keeps the key it was given (see `pairSkillsByOrigin`)
      matchKey: tool.entityType === 'skill' && tool.matchKey ? tool.matchKey : buildPublicCompareKey(tool),
    })),
  };
};

/** The skill a forked skill version came from, read from its meta; `null` for a skill that is not a fork. */
const readSkillOrigin = meta =>
  meta?.parent_entity_id && meta?.parent_project_id
    ? { projectId: Number(meta.parent_project_id), skillId: Number(meta.parent_entity_id) }
    : null;

/**
 * The skill a published copy of a skill was made from: a skill published with an agent is a twin in the public project,
 * and a new twin is made when the author changes the skill and publishes again. All the twins, and the forks of them,
 * record the same source skill, so it tells that two skills are the same one when their own ids differ.
 */
export const readSkillSource = meta =>
  meta?.agent_publish_parent_entity_id && meta?.agent_publish_parent_project_id
    ? {
        projectId: Number(meta.agent_publish_parent_project_id),
        skillId: Number(meta.agent_publish_parent_entity_id),
      }
    : null;

const isSameSkillRef = (left, right) =>
  Boolean(left) && Boolean(right) && left.projectId === right.projectId && left.skillId === right.skillId;

/**
 * A fork of a public skill is the same skill as its original, also after it was renamed. So each skill of this project
 * that records its original among the public skills takes the key of that public skill, and the two pair. The other
 * skills keep pairing by name.
 */
export const pairSkillsByOrigin = (localSkills = [], publicSkills = []) => {
  const taken = new Set(localSkills.map(skill => skill.matchKey));
  return localSkills.map(skill => {
    const { origin } = skill;
    if (!origin) return skill;
    // The skill it was forked from; else a twin of the same source, when the author published the skill again
    const original =
      publicSkills.find(
        candidate =>
          Number(candidate.skill_id) === origin.skillId &&
          Number(candidate.skill_project_id ?? origin.projectId) === origin.projectId,
      ) ?? publicSkills.find(candidate => isSameSkillRef(skill.source, candidate.source));
    if (!original) return skill;
    // The public skill is paired by name (see `toPublicCompareSkill`), so the fork takes that key
    const matchKey = buildPublicCompareKey({ entityType: 'skill', name: original.name });
    // Another skill of this project that already has that key keeps it: two skills never share a row
    if (taken.has(matchKey)) return skill;
    taken.add(matchKey);
    return { ...skill, matchKey };
  });
};

/**
 * The run settings as stored. A caller that shows a skill with defaults (a skill that saved no model is shown with the
 * default one) passes its own function, so a skill is judged changed by what is shown, not by what is stored.
 */
const keepRunSettings = runSettings => runSettings;

/**
 * A public skill with the content the compare reads that its runtime payload does not carry: the run settings and the
 * files of the skill version it links to. `details` and `files` come from the skill of the public project. A read that
 * failed (`null`) leaves the content unknown, so the skill is never shown as equal to the other side.
 */
export const enrichPublicSkill = (skill, details, files, withRunSettingsDefaults = keepRunSettings) => ({
  ...skill,
  source: readSkillSource(details?.version_details?.meta) ?? skill.source ?? null,
  run_settings: withRunSettingsDefaults(details?.version_details?.run_settings ?? skill.run_settings ?? null),
  files: files ?? skill.files ?? [],
  contentUnknown: details === null || files === null || skill.contentUnknown === true,
});

/** A skill of the public version: read only, known by name and by the version the public agent links to. */
export const toPublicCompareSkill = skill => ({
  skill_id: skill.skill_id,
  skill_project_id: skill.skill_project_id,
  id: skill.skill_id,
  name: skill.name,
  description: skill.description,
  icon_meta: skill.icon_meta,
  version_id: skill.skill_version_id,
  version_name: skill.version_name,
  // The runtime payload carries the instructions and the files of the skill version; its run settings are read
  // from the skill details (see `enrichPublicSkill`)
  instructions: skill.instructions ?? '',
  run_settings: skill.run_settings ?? null,
  files: skill.files ?? [],
  source: skill.source ?? null,
  contentUnknown: skill.contentUnknown === true,
  entityType: 'skill',
  isPublic: true,
  matchKey: buildPublicCompareKey({ entityType: 'skill', name: skill.name }),
});

const toPublicCompareTool = tool => ({
  name: tool.name,
  type: tool.type,
  description: tool.description,
  agent_type: tool.agent_type,
  // A toolkit definition kept in the version meta carries no entity type of its own, so it is a plain toolkit
  entityType: resolveToolEntityType(tool),
  // A sub-agent of a public version is a copy in the public project: no id of this project, so it cannot be opened
  settings: {},
  matchKey: buildPublicCompareKey(tool),
});

// The pipelines attached to a published agent, read from the snapshot in `meta.fork_pipelines`: the pipeline itself is
// not a tool of the public version, so each attached one is shaped like the sub-agent tool it is on the private side
const readSnapshotNodes = forkPipelines => (Array.isArray(forkPipelines?.nodes) ? forkPipelines.nodes : []);

const readAttachedNodes = forkPipelines => {
  const nodes = readSnapshotNodes(forkPipelines);
  const attached = Array.isArray(forkPipelines?.attached) ? forkPipelines.attached : [];
  return attached.map(({ key }) => nodes.find(node => node.key === key)).filter(Boolean);
};

// A node of the snapshot (a pipeline, or an agent a pipeline calls) as the tool that links to it
const toSnapshotNodeTool = node => ({
  type: 'application',
  name: node.name,
  description: node.description,
  agent_type: node.agent_type ?? 'pipeline',
});

const readAttachedPipelines = forkPipelines => readAttachedNodes(forkPipelines).map(toSnapshotNodeTool);

/**
 * A published version of a public agent. Publishing keeps its toolkits as definitions in `meta.fork_toolkits` (without
 * credentials) and its attached pipelines in `meta.fork_pipelines`, not in `tools`; only the agents are in `tools`.
 */
export const extractPublicAgentCompareData = (versionDetail, publicSkills = []) => {
  const vd = versionDetail ?? {};
  const toolkits = Array.isArray(vd.meta?.fork_toolkits) ? vd.meta.fork_toolkits : [];
  const pipelines = readAttachedPipelines(vd.meta?.fork_pipelines);
  return {
    instructions: vd.instructions ?? '',
    welcome_message: vd.welcome_message ?? '',
    conversation_starters: vd.conversation_starters ?? [],
    tools: [
      ...[...(vd.tools ?? []), ...toolkits, ...pipelines].map(toPublicCompareTool),
      ...publicSkills.map(toPublicCompareSkill),
    ],
  };
};

const sameList = (left = [], right = []) =>
  left.length === right.length && left.every((value, index) => value === right[index]);

const sortedToolKeys = tools => (tools ?? []).map(tool => tool.matchKey).sort();

// The skills of a version, read from its tools (where the compare data keeps them)
const skillsOf = data => (data?.tools ?? []).filter(tool => tool.entityType === 'skill');
const nonSkillTools = data => (data?.tools ?? []).filter(tool => tool.entityType !== 'skill');

/** One sub-agent (an agent or pipeline attached as a tool) in the nested comparison. */
export const NESTED_STATUS = {
  same: 'same',
  changed: 'changed',
  onlyLeft: 'only-left',
  onlyRight: 'only-right',
};

// A same-agent comparison is one where both sides are versions of the same agent. The fork side of the public compare
// is flagged too, but its public twin is not, so a version id never counts there (the two ids never agree).
const isSameAgentComparison = (left, right) =>
  Boolean(left?.comparePinnedVersion && right?.comparePinnedVersion);

/**
 * A sub-agent is the same when its own text, its tools and its attached skills are. A change inside an attached skill
 * (its instructions, run settings or files) makes the sub-agent changed too. `comparePinnedVersion` is set on the data
 * of a same-agent comparison, where a skill attached at another version is a change.
 */
export const getNestedAgentStatus = (left, right) => {
  if (!left) return NESTED_STATUS.onlyRight;
  if (!right) return NESTED_STATUS.onlyLeft;
  const same =
    left.instructions === right.instructions &&
    left.welcome_message === right.welcome_message &&
    sameList(left.conversation_starters, right.conversation_starters) &&
    sameList(sortedToolKeys(nonSkillTools(left)), sortedToolKeys(nonSkillTools(right))) &&
    sameSkillLists(skillsOf(left), skillsOf(right), {
      comparePinnedVersion: isSameAgentComparison(left, right),
    });
  return same ? NESTED_STATUS.same : NESTED_STATUS.changed;
};

/**
 * Pairs the sub-agents of both sides by their key, and their own sub-agents the same way. An entry looks like
 * `{ key, name, entityType, data, unavailable, children }`; `data` is what the compare steps read and is null when the
 * sub-agent could not be loaded. A row is "changed" when its own content differs or any sub-agent below it does.
 */
export const matchNestedAgents = (leftEntries = [], rightEntries = []) => {
  const keys = [...new Set([...leftEntries.map(e => e.key), ...rightEntries.map(e => e.key)])];
  return keys.map(key => {
    const left = leftEntries.find(e => e.key === key) ?? null;
    const right = rightEntries.find(e => e.key === key) ?? null;
    const children = matchNestedAgents(left?.children ?? [], right?.children ?? []);
    let ownStatus;
    if (!left) ownStatus = NESTED_STATUS.onlyRight;
    else if (!right) ownStatus = NESTED_STATUS.onlyLeft;
    // A sub-agent that could not be read cannot be shown as equal
    else if (left.unavailable || right.unavailable) ownStatus = NESTED_STATUS.changed;
    else ownStatus = getNestedAgentStatus(left.data, right.data);
    const status =
      ownStatus === NESTED_STATUS.same && children.some(child => child.status !== NESTED_STATUS.same)
        ? NESTED_STATUS.changed
        : ownStatus;
    return {
      key,
      name: left?.name ?? right?.name,
      entityType: left?.entityType ?? right?.entityType,
      left,
      right,
      children,
      // What this sub-agent itself differs in, and what it differs in together with everything below it
      ownStatus,
      status,
    };
  });
};

/**
 * `pairSkillsByOrigin` for the skills of the sub-agents (and theirs): each sub-agent of the left side is paired with the
 * one of the right side that has the same key, and the skills of the two are paired by origin.
 */
export const pairNestedSkillsByOrigin = (leftEntries = [], rightEntries = []) =>
  leftEntries.map(left => {
    const right = rightEntries.find(entry => entry.key === left.key);
    if (!right) return left;
    const children = pairNestedSkillsByOrigin(left.children ?? [], right.children ?? []);
    if (!left.data || !right.data) return { ...left, children };
    const paired = pairSkillsByOrigin(skillsOf(left.data), skillsOf(right.data));
    let next = 0;
    const tools = (left.data.tools ?? []).map(tool => (tool.entityType === 'skill' ? paired[next++] : tool));
    return { ...left, data: { ...left.data, tools }, children };
  });

// Agents nest at most this deep (the platform's tier limit); a branch stops there
export const MAX_NESTED_DEPTH = 3;

const toSnapshotNodeEntry = ({ node, nodesByKey, depth, path }) => {
  const tool = toSnapshotNodeTool(node);
  const entry = {
    key: buildPublicCompareKey(tool),
    name: node.name,
    entityType: resolveToolEntityType(tool),
    data: null,
    unavailable: true,
    children: [],
  };
  if (path.includes(node.key)) return entry;
  const linked = (Array.isArray(node.links) ? node.links : [])
    .map(link => nodesByKey.get(link.key))
    .filter(Boolean);
  const content = node.version ?? {};
  return {
    ...entry,
    data: {
      instructions: content.instructions ?? '',
      welcome_message: content.welcome_message ?? '',
      conversation_starters: content.conversation_starters ?? [],
      tools: [...(node.toolkits ?? []), ...linked.map(toSnapshotNodeTool)].map(toPublicCompareTool),
    },
    unavailable: false,
    children:
      depth < MAX_NESTED_DEPTH
        ? linked.map(child =>
            toSnapshotNodeEntry({ node: child, nodesByKey, depth: depth + 1, path: [...path, node.key] }),
          )
        : [],
  };
};

/**
 * The pipelines attached to a published version, as the entries `loadNestedAgents` makes for the sub-agents. Publishing
 * keeps them in `meta.fork_pipelines`, not in the tools, with their content, toolkits and the agents they call, so
 * they are read from there and need no fetch of their own.
 */
export const buildPublicPipelineEntries = (forkPipelines, depth = 1) => {
  if (depth > MAX_NESTED_DEPTH) return [];
  const nodesByKey = new Map(readSnapshotNodes(forkPipelines).map(node => [node.key, node]));
  return readAttachedNodes(forkPipelines).map(node =>
    toSnapshotNodeEntry({ node, nodesByKey, depth, path: [] }),
  );
};

/**
 * Loads the sub-agents of a version, and theirs in turn. `fetchChild(tool)` resolves to `{ data, tools, forkPipelines }`:
 * what the compare steps read, the raw tools to go on with, and the pipelines the published version keeps outside its
 * tools (see `buildPublicPipelineEntries`). A sub-agent that cannot be read, or that links back to one of its own
 * parents, is kept as `unavailable` so it is never shown as equal.
 */
export const loadNestedAgents = async ({ tools, fetchChild, forkPipelines, depth = 1, path = [] }) => {
  if (depth > MAX_NESTED_DEPTH) return [];
  const entries = await Promise.all(
    getNestedAgentTools(tools).map(async tool => {
      const entry = {
        key: buildPublicCompareKey(tool),
        name: tool.name,
        entityType: resolveToolEntityType(tool),
        data: null,
        unavailable: true,
        children: [],
      };
      const link = `${tool.settings.application_id}:${tool.settings.application_version_id ?? ''}`;
      if (path.includes(link)) return entry;
      try {
        const { data, tools: childTools, forkPipelines: childForkPipelines } = await fetchChild(tool);
        const children = await loadNestedAgents({
          tools: childTools,
          forkPipelines: childForkPipelines,
          fetchChild,
          depth: depth + 1,
          path: [...path, link],
        });
        return { ...entry, data, unavailable: false, children };
      } catch {
        return entry;
      }
    }),
  );
  return [...entries, ...buildPublicPipelineEntries(forkPipelines, depth)];
};

/** How many sub-agents differ in themselves, counting every level (a parent is not counted for its children). */
export const countChangedNestedAgents = rows =>
  (rows ?? []).reduce(
    (total, row) =>
      total + (row.ownStatus === NESTED_STATUS.same ? 0 : 1) + countChangedNestedAgents(row.children),
    0,
  );

/**
 * The name of the version of a public sub-agent copy that a public version links to, or null when the endpoint's
 * default answer is already that version, or the link names no version the response knows about.
 *
 * The public endpoint serves a version by its name and answers with its newest one when asked without a name, so the
 * linked version has to be found in the version list of that first answer.
 *
 * @param {object} response the answer of the public application endpoint
 * @param {number|string|undefined} linkedVersionId `settings.application_version_id` of the linking tool
 */
export const resolveLinkedPublicVersionName = (response, linkedVersionId) => {
  if (linkedVersionId === undefined || linkedVersionId === null || linkedVersionId === '') return null;
  const linked = (response?.versions ?? []).find(version => String(version.id) === String(linkedVersionId));
  if (!linked?.name) return null;
  const served = response?.version_details;
  return String(served?.id) === String(linked.id) ? null : linked.name;
};

/**
 * The attached skills of one version, each with the content the compare reads: its instructions, run settings and
 * files. Each one is read by its skill and version id, so a skill read by another list is served from the cache.
 *
 * @param {object} api `{ fetchSkills, fetchSkillDetails, fetchSkillFiles }`: the lazy RTK Query triggers
 * @param {number|string} projectId the project the skills are read in
 * @param {number|string} appVersionId the agent version the skills are attached to
 * @param {Function} [withRunSettingsDefaults] gives the run settings a skill is shown with; the stored ones by default
 */
export const loadAttachedSkills = async ({
  api,
  projectId,
  appVersionId,
  withRunSettingsDefaults = keepRunSettings,
}) => {
  const { skills = [] } = await api.fetchSkills({ projectId, appVersionId }, PREFER_CACHED_RESULT).unwrap();
  return Promise.all(
    skills.map(async skill => {
      const key = { projectId, skillId: skill.skill_id, versionId: skill.version_id };
      // Each read stands on its own: a skill that cannot be read keeps what it has, and is never shown as equal
      const [details, files] = await Promise.all([
        api
          .fetchSkillDetails(key, PREFER_CACHED_RESULT)
          .unwrap()
          .catch(() => null),
        api
          .fetchSkillFiles(key, PREFER_CACHED_RESULT)
          .unwrap()
          .catch(() => null),
      ]);
      return {
        ...skill,
        entityType: 'skill',
        matchKey: buildPublicCompareKey({ entityType: 'skill', name: skill.name }),
        instructions: details?.version_details?.instructions ?? '',
        origin: readSkillOrigin(details?.version_details?.meta),
        source: readSkillSource(details?.version_details?.meta),
        run_settings: withRunSettingsDefaults(details?.version_details?.run_settings ?? null),
        // A read that failed leaves the content unknown: an empty list must not look like "no files" and compare equal
        files: files ?? [],
        contentUnknown: details === null || files === null,
      };
    }),
  );
};

/** The name a skill the list of which could not be read is shown with: it is not any skill of the other side. */
const UNKNOWN_SKILL_NAME = '?';

/** The placeholder for skills that are unknown to exist: their list could not be read. */
export const unknownSkillPlaceholder = () => ({
  name: UNKNOWN_SKILL_NAME,
  entityType: 'skill',
  matchKey: buildPublicCompareKey({ entityType: 'skill', name: UNKNOWN_SKILL_NAME }),
  instructions: '',
  run_settings: null,
  files: [],
  contentUnknown: true,
});

/**
 * The attached skills of a sub-agent. When the list cannot be read, one placeholder stands for the skills it is unknown
 * to have, so the sub-agent is shown as changed while the rest of its row still compares.
 */
export const loadSkillsOrUnknown = async ({ api, projectId, appVersionId, withRunSettingsDefaults }) => {
  try {
    return await loadAttachedSkills({ api, projectId, appVersionId, withRunSettingsDefaults });
  } catch {
    return [unknownSkillPlaceholder()];
  }
};

/**
 * The `fetchChild` of `loadNestedAgents` for the sub-agents of this project: each one is read at the version the
 * linking tool names, with the skills attached to that version. A sub-agent is only read, so a result already in the
 * cache is used instead of asking again.
 *
 * @param {Function} fetchVersion the lazy `getApplicationVersionDetail` trigger
 * @param {number|string} projectId the project the sub-agents live in
 * @param {object} [skillApi] the skill lazy triggers, see `loadAttachedSkills`; without it no skill is compared
 * @param {Function} [withRunSettingsDefaults] see `loadAttachedSkills`
 */
export const buildLocalNestedFetcher =
  (fetchVersion, projectId, skillApi, withRunSettingsDefaults) => async tool => {
    const versionId = tool.settings.application_version_id;
    const detail = await fetchVersion(
      { projectId, applicationId: tool.settings.application_id, versionId },
      PREFER_CACHED_RESULT,
    ).unwrap();
    const skills = skillApi
      ? await loadSkillsOrUnknown({
          api: skillApi,
          projectId,
          appVersionId: versionId,
          withRunSettingsDefaults,
        })
      : [];
    const data = extractAgentCompareDataForPublic({ ...detail, skills });
    return {
      data: { ...data, comparePinnedVersion: true },
      tools: detail.tools,
    };
  };

/** The tools of a version that are sub-agents or pipelines, with the ids needed to load them. */
export const getNestedAgentTools = tools =>
  (tools ?? []).filter(tool => tool.type === 'application' && tool.settings?.application_id);

/**
 * The public agent a fork came from: the newest version of the agent that records a parent in the public project.
 * The open version is looked at first, as the other versions of a fork usually carry the same parent.
 */
export const findPublicParentApplicationId = ({ versionMeta, versions = [], publicProjectId }) => {
  const parentOf = meta =>
    meta?.parent_entity_id && Number(meta?.parent_project_id) === Number(publicProjectId)
      ? Number(meta.parent_entity_id)
      : null;
  const fromOpenVersion = parentOf(versionMeta);
  if (fromOpenVersion) return fromOpenVersion;
  const newestFirst = [...versions].sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
  for (const version of newestFirst) {
    const parent = parentOf(version.meta);
    if (parent) return parent;
  }
  return null;
};

export const extractSkillCompareData = versionDetail => ({
  instructions: versionDetail?.version_details?.instructions ?? '',
  run_settings: versionDetail?.version_details?.run_settings ?? null,
});

const describeSetting = value => (value === null || value === undefined ? 'Default' : String(value));

const describeProjectContext = ignoreProjectContext => (ignoreProjectContext ? 'Excluded' : 'Included');

export const buildRunSettingsRows = runSettings => [
  {
    key: 'project_context',
    label: 'Project context',
    value: describeProjectContext(runSettings?.ignore_project_context),
  },
];

export const buildPipelineRunSettingsRows = runSettings => [
  {
    key: 'step_limit',
    label: 'Step limit',
    value: runSettings?.step_limit === '' ? 'Default' : describeSetting(runSettings?.step_limit),
  },
];

/** Keys of the rows whose value differs between the two sides (rows are in the same order). */
export const getChangedRowKeys = (leftRows, rightRows) =>
  new Set(leftRows.filter((row, index) => row.value !== rightRows[index]?.value).map(row => row.key));

export const matchDependencies = (leftTools, rightTools, key = dependencyKey) => {
  const allKeys = [...new Set([...leftTools.map(key), ...rightTools.map(key)])];
  return allKeys.map(k => ({
    key: k,
    left: leftTools.find(d => key(d) === k) ?? null,
    right: rightTools.find(d => key(d) === k) ?? null,
  }));
};

export const buildCompareVersionOption = version => {
  const base = buildVersionOption({ enableVersionListAvatar: true })(version);
  const description = formatVersionMeta(version);
  return { ...base, description: description ?? '' };
};
