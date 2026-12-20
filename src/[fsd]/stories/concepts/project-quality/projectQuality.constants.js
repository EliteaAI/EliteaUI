// Project Quality: one Settings page with the tabs Overview · Monitoring · Complexity · Discoverability in place of the
// three items Complexity, Monitoring and Discoverability.

export const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'monitoring', label: 'Monitoring' },
  { id: 'complexity', label: 'Complexity' },
  { id: 'discoverability', label: 'Discoverability' },
];

export const DEFAULT_TAB = 'overview';

// The room between a table's bar (search, filters) and its column headers: 24 px to the header text, as on every
// Analytics list (stories-style toolbar-gap)
export const TABLE_BAR_SPACE = '1rem';

// The search over a tab's table, as Analytics' (ConceptGrid › search): 12rem, 1.5rem high, 0.5rem corners, the switch's
// ground, 12 px text — one look on the three tabs
export const SEARCH_SX = ({ palette }) => ({
  width: '12rem',
  maxWidth: '100%',
  height: '1.5rem',
  borderBottom: 'none',
  borderRadius: '0.5rem',
  backgroundColor: palette.components.tabGroupButton.background.default,
  '& .MuiInput-root, & .MuiInput-input': { width: '100%', fontSize: '0.75rem' },
});

// The page's address keys: the tab, and the «What needs you» chip picked on Monitoring or Discoverability
export const PAGE_PARAMS = { tab: 'tab', need: 'need' };

// Monitoring's «What needs you»: each chip is the table's one status or reason filter (filter_rows of eval_monitoring)
export const MONITORING_NEEDS = [
  { id: 'failed', label: 'Score below 50', filters: { status: 'failed' } },
  { id: 'oauth', label: 'Needs an OAuth sign-in', filters: { reason: 'OAUTH_REQUIRED' } },
  { id: 'history', label: 'Not enough chat history', filters: { reason: 'NO_TRAFFIC' } },
  { id: 'coverage', label: 'Coverage below 80%', filters: { status: 'warning' } },
];

// Discoverability's «What needs you»: the descriptions to rework, by kind
export const DISCOVERY_NEEDS = [
  { id: 'pipeline', label: 'Rework pipeline descriptions', kinds: ['pipeline'] },
  { id: 'agent', label: 'Rework agent descriptions', kinds: ['agent'] },
  {
    id: 'tms',
    label: 'Rework toolkit, MCP server and skill descriptions',
    kinds: ['toolkit', 'mcp', 'skill'],
  },
];

// The status colours of dev's cells (MonitoringStatusCell, DiscoveryCheckChip, ComplexityLabelChip), as palette paths
export const MONITORING_PARTS = [
  { id: 'passed', label: 'Passed', color: 'success.main' },
  { id: 'warning', label: 'Warning', color: 'warning.main' },
  { id: 'failed', label: 'Failed', color: 'error.main' },
  { id: 'not_evaluated', label: 'Not Evaluated', color: 'text.disabled' },
];

export const DISCOVERY_PARTS = [
  { id: 'ok', label: 'Passed', color: 'success.main' },
  { id: 'needs_rework', label: 'Needs rework', color: 'warning.main' },
  { id: 'pending', label: 'Being checked', color: 'info.main' },
  { id: 'not_checked', label: 'Not checked yet', color: 'text.disabled' },
];

export const COMPLEXITY_PARTS = [
  { id: 'L', label: 'Low', color: 'success.main' },
  { id: 'M', label: 'Medium', color: 'info.main' },
  { id: 'H', label: 'High', color: 'warning.main' },
  { id: 'X', label: 'Extreme', color: 'error.main' },
  { id: 'pending', label: 'Not enough runs', color: 'text.disabled' },
];

// The Overview tile of Complexity always counts the last 30 days, whatever the tab shows
export const OVERVIEW_COMPLEXITY_DAYS = '30';

export const EXPORT_PAGE_SIZE = 100;

// ⓘ of the header, per tab; Complexity's words are the team's (ComplexityInfo, complexity.constants.js)
export const ABOUT = {
  overview: {
    title: 'What this page shows',
    lines: [
      ['Monitoring', 'the latest weekly evaluation of each monitored agent.'],
      ['Complexity', 'how much context, reasoning and tool work runs use.'],
      ['Discoverability', 'whether chats can find each entity on their own by its name and description.'],
    ],
  },
  monitoring: {
    title: 'What this tab shows',
    lines: [['Monitoring', 'the latest weekly evaluation of each monitored agent.']],
  },
  discoverability: {
    title: 'How the check works',
    lines: [
      [
        null,
        'Chats find and use these on their own only when their name and description pass the check. Fix one by opening it and reworking its description, or ask its author.',
      ],
    ],
  },
};

export const MONITORING_LOAD_ERROR = 'Failed to load monitoring.';
