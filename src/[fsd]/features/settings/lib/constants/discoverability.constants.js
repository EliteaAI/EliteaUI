export const CHECK_STATES = {
  needsRework: 'needs_rework',
  pending: 'pending',
  ok: 'ok',
  notChecked: 'not_checked',
};

export const CHECK_LABELS = {
  [CHECK_STATES.needsRework]: 'Needs rework',
  [CHECK_STATES.pending]: 'Being checked',
  [CHECK_STATES.ok]: 'Passed',
  [CHECK_STATES.notChecked]: 'Not checked yet',
};

export const KIND_LABELS = {
  agent: 'Agent',
  pipeline: 'Pipeline',
  toolkit: 'Toolkit',
  mcp: 'MCP server',
  skill: 'Skill',
};

export const KIND_WORDS = {
  agent: { one: 'agent', many: 'agents' },
  pipeline: { one: 'pipeline', many: 'pipelines' },
  toolkit: { one: 'toolkit', many: 'toolkits' },
  mcp: { one: 'MCP server', many: 'MCP servers' },
  skill: { one: 'skill', many: 'skills' },
};

export const ALL_FILTER_VALUE = 'all';

export const KIND_OPTIONS = [
  { value: ALL_FILTER_VALUE, label: 'All kinds' },
  ...Object.entries(KIND_LABELS).map(([value, label]) => ({ value, label })),
];

export const CHECK_OPTIONS = [
  { value: ALL_FILTER_VALUE, label: 'All checks' },
  ...Object.entries(CHECK_LABELS).map(([value, label]) => ({ value, label })),
];

export const SUMMARY_CHECKS = [CHECK_STATES.needsRework, CHECK_STATES.pending, CHECK_STATES.ok];

export const ROWS_PER_PAGE_OPTIONS = [10, 20, 50, 100];

export const LIST_SEARCH_PARAMS = {
  kind: 'kind',
  check: 'check',
  search: 'search',
  sortBy: 'sort_by',
  sortOrder: 'sort_order',
  page: 'page',
  rowsPerPage: 'rows',
};

export const SORT_KEYS = ['check', 'name', 'kind', 'checked_at'];

export const DEFAULT_SORT = { sortBy: 'check', sortOrder: 'asc' };

export const INTRO =
  'Chats find and use these on their own only when their name and description pass the check. Fix one by opening it and reworking its description, or ask its author.';

export const DISCOVERY_OFF_NOTE = 'Capability discovery is turned off for this project.';

export const NOT_FILLED_NOTE = "Nothing is left out until this project's first check completes.";

export const RULES_ONLY_NOTE = 'Only the basic rules apply: no model is available for the check.';

export const STALLED_NOTE = "The check couldn't run just now and will be checked again shortly.";

export const REWORK_TITLE = 'Not auto-discoverable';

export const PENDING_TITLE = 'Being checked for auto-discovery';

export const REWORK_REQUIREMENTS = [
  'say what it does, in plain words',
  'say when to use it: the kind of request it is for',
  'tell it apart from similar ones in this project',
];

export const DISCOVERY_SWITCH_LABEL = 'Auto-discovery';

export const DISCOVERY_SWITCH_TOOLKIT_TOOLTIP =
  'When on, chats can find and use this toolkit on their own. Turning it off does not affect the chats and agents it is added to.';

export const DISCOVERY_SWITCH_VERSION_TOOLTIP =
  'When on, chats can find and run this on their own while this version is the default. Turning it off does not affect the chats and agents it is added to.';

export const DISCOVERY_SWITCH_FROZEN_TOOLTIP =
  'A published version cannot be changed. Unpublish it, or save a new version and change auto-discovery there.';

export const DISCOVERY_SWITCH_ERROR = 'Unable to change auto-discovery';

export const KEY_WORDS_SENTENCE = 'Put the key words in the first 160 characters of the description.';

export const DUPLICATES_ADVICE = "Describe this one differently, or delete copies you don't need.";

export const MAX_LISTED_DUPLICATES = 5;

// Waits between re-reads of a pending check: about 3, 6 and 12 seconds after it was first seen, then every 6
// seconds for as long as the notice says a check usually takes
export const PENDING_REREAD_DELAYS_MS = [3000, 3000, 6000];

export const PENDING_REREAD_WINDOW_MS = 60000;
