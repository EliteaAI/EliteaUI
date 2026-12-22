export const AGENT_COMPARE_STEPS = [
  { key: 'instructions', label: 'Instructions' },
  { key: 'user-interaction', label: 'User Interaction' },
  { key: 'tools-skills', label: 'Tools & Skills' },
  // Shown only when either version has sub-agents: the agents and pipelines attached as tools, and theirs in turn
  { key: 'sub-agents', label: 'Sub-agents' },
];

export const PUBLIC_AGENT_COMPARE_STEPS = [
  { key: 'instructions', label: 'Instructions' },
  { key: 'user-interaction', label: 'User Interaction' },
  { key: 'tools-skills', label: 'Tools & Skills' },
  // Shown only when either agent has sub-agents: the agents and pipelines attached as tools, and theirs in turn
  { key: 'sub-agents', label: 'Sub-agents' },
];

export const SKILL_COMPARE_STEPS = [
  { key: 'instructions', label: 'Instructions' },
  { key: 'files', label: 'Files' },
  { key: 'run-settings', label: 'Run settings' },
];

export const PIPELINE_COMPARE_STEPS = [
  { key: 'pipeline-yaml', label: 'Pipeline YAML' },
  { key: 'user-interaction', label: 'User Interaction' },
  { key: 'tools', label: 'Tools' },
  { key: 'run-settings-schedules', label: 'Run settings & Schedules' },
];

export const COMPARE_ENTITY_TYPES = {
  agent: 'agent',
  pipeline: 'pipeline',
  skill: 'skill',
};

// "versions" compares two versions of this agent. "public" compares a version of this agent with a published version
// of the public agent it was forked from: the public side is read only.
export const COMPARE_MODES = {
  versions: 'versions',
  public: 'public',
};

export const COMPARE_STEPS_BY_ENTITY = {
  [COMPARE_ENTITY_TYPES.agent]: AGENT_COMPARE_STEPS,
  [COMPARE_ENTITY_TYPES.pipeline]: PIPELINE_COMPARE_STEPS,
  [COMPARE_ENTITY_TYPES.skill]: SKILL_COMPARE_STEPS,
};

export const YAML_DIFF = {
  // Lines kept visible next to a change when an unchanged block collapses
  COLLAPSE_MARGIN: 3,
  // An unchanged block of 6 lines or fewer never collapses
  MAX_UNCOLLAPSED_LINES: 6,
  // The counters, node summary and validation follow the text this long after the last key press
  DEBOUNCE_MS: 500,
  // Above this, either side is shown as plain text without a diff
  MAX_LINES: 10000,
};

export const COMPARE_MESSAGES = {
  noDifferences: 'No differences in this section.',
  editorDirty: 'You have unsaved changes in the editor. Compare uses the saved versions.',
  editorDirtySave: 'Save or discard your changes in the editor first.',
  sharedSkillEdits: 'Save or discard the shared skill edits before creating a version.',
  blankInstructions: 'Instructions cannot be empty.',
  invalidPipelineYaml: 'Fix the errors in the Pipeline YAML to save.',
  yamlTooLarge: 'This YAML is too large to compare side by side. Showing the text without highlights.',
  noPipelineTools: 'No toolkits, MCPs, agents or pipelines attached',
  noAgentTools: 'No tools, agents, pipelines or skills attached',
  toolNotAvailable: 'Not available',
  skillAttach: 'Attach',
  skillDetach: 'Delete',
  skillUndo: 'Undo',
  skillEditContent: 'Edit instructions',
  skillEditTitle: 'Edit skill',
  skillAgentVersion: 'Agent version',
  skillVersion: 'Skill version',
  skillEditDone: 'Done',
  skillDetachedHere: 'Detached. Saving removes it from this version.',
  skillOnlyOtherSide: 'Not attached to this version.',
  skillVersionsDiffer: 'Attached at a different skill version.',
  skillDetailsUnknown: "This skill version's content could not be read, so it cannot be edited.",
  skillsLockedVersion: 'A published version cannot be changed. Skills are read only.',
  skillStatus: {
    same: 'No differences',
    changed: 'Changed',
  },
  skillShowDifferences: 'Show differences',
  skillHideDifferences: 'Hide differences',
  skillRunSettingsTitle: 'Run settings',
  skillModelSettingsTitle: 'Model settings',
  skillRunSettingsProjectContext: 'Include project context',
  skillRunSettingsReasoning: 'Reasoning effort',
  skillRunSettingsMaxTokens: 'Max Tokens',
  skillRunSettingsTemperature: 'Temperature',
  skillRunSettingsDefault: 'Default',
  noSchedules: 'No schedules run this version.',
  onlyYourSchedules: 'Only your schedules are shown.',
  schedulesFailed: 'Failed to load schedules.',
  legacySchedule: 'Legacy schedule (cron)',
  legacyScheduleNote: 'Not editable. Create a new schedule in the Schedules section.',
  publicTitle: 'Compare with public version',
  publicYourVersion: 'Your version',
  publicVersion: 'Public version',
  publicVersionSuffix: 'public',
  publicLoading: 'Loading the public versions...',
  publicNoVersions: 'The public agent has no published version.',
  publicLoadFailed: 'Failed to load the public versions. Please try again.',
  publicSkillNoLocalCopy: name =>
    `This project has no skill named "${name}". Fork or import the public skill first, then attach it.`,
  publicSkillResolveFailed: 'Failed to look for the skill in this project. Please try again.',
  nestedIntro:
    'Sub-agents are compared by name. The public copies of sub-agents are not listed in the catalog, so they are loaded here.',
  nestedIntroVersions: 'Sub-agents are compared by name, each at the version the compared versions link to.',
  nestedNone: 'Neither version has sub-agents.',
  nestedUnavailable: 'Could not be loaded.',
  nestedNotPresent: 'Not present on this side.',
  nestedInstructions: 'Instructions',
  nestedWelcome: 'Welcome message',
  nestedStarters: 'Chat starters',
  nestedTools: 'Tools',
  nestedNoTools: 'No tools attached.',
  nestedSkills: 'Skills',
  nestedOnlyHere: 'Only on this side',
  nestedStatus: {
    same: 'No differences',
    changed: 'Changed',
    'only-left': 'Only in your version',
    'only-right': 'Only in the public version',
  },
  // Comparing two versions of the same agent
  nestedStatusVersions: {
    same: 'No differences',
    changed: 'Changed',
    'only-left': 'Only in the open version',
    'only-right': 'Only in the compared version',
  },
};
