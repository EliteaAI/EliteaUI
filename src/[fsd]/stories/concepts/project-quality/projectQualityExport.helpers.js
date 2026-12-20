// One workbook for the whole Project Quality page, a sheet per tab the user can open: Overview (the tiles' numbers),
// Monitoring (every monitored agent), Complexity (the team's own sheet, buildExportSheet), Discoverability (every
// entity). Each sheet is the whole list, not the tab's filters. Built in the browser by exportToExcel, as Analytics.
import {
  MONITORING_STATUS_LABELS,
  toModeLabel,
  toReasonLabel,
  toSampleLabel,
  toTriggerLabel,
  toVersionLabel,
} from '@/[fsd]/features/agent-monitoring/lib';
import { ComplexityHelpers } from '@/[fsd]/features/settings/lib/helpers';

const CHECK_WORDS = {
  needs_rework: 'Needs rework',
  pending: 'Being checked',
  ok: 'Passed',
  not_checked: 'Not checked yet',
};
const KIND_WORDS = {
  agent: 'Agent',
  pipeline: 'Pipeline',
  toolkit: 'Toolkit',
  mcp: 'MCP server',
  skill: 'Skill',
};

const safeName = name =>
  String(name || 'Project')
    .trim()
    .replace(/[^\w.-]+/g, '_') || 'Project';

const overviewSheet = ({ projectName, monitoring, complexity, discovery }) => {
  const tiles = monitoring?.tiles ?? {};
  const counts = discovery?.counts ?? {};
  const labels = (complexity?.rows ?? []).reduce((all, row) => {
    const key = row.label_pending || !row.label ? 'pending' : row.label;
    return { ...all, [key]: (all[key] ?? 0) + 1 };
  }, {});
  const rows = [
    ...(monitoring
      ? [
          { area: 'Monitoring', measure: 'Monitored agents', value: tiles.monitored ?? 0 },
          { area: 'Monitoring', measure: 'Passed', value: tiles.passed ?? 0 },
          { area: 'Monitoring', measure: 'Warning', value: tiles.warning ?? 0 },
          { area: 'Monitoring', measure: 'Failed', value: tiles.failed ?? 0 },
          { area: 'Monitoring', measure: 'Not Evaluated', value: tiles.not_evaluated ?? 0 },
        ]
      : []),
    ...(complexity
      ? [
          { area: 'Complexity', measure: 'Agents and pipelines that ran', value: complexity.rows.length },
          { area: 'Complexity', measure: 'High', value: labels.H ?? 0 },
          { area: 'Complexity', measure: 'Extreme', value: labels.X ?? 0 },
          { area: 'Complexity', measure: 'Medium', value: labels.M ?? 0 },
          { area: 'Complexity', measure: 'Low', value: labels.L ?? 0 },
          { area: 'Complexity', measure: 'Not enough runs', value: labels.pending ?? 0 },
        ]
      : []),
    ...(discovery
      ? Object.entries(CHECK_WORDS).map(([key, measure]) => ({
          area: 'Discoverability',
          measure,
          value: counts[key] ?? 0,
        }))
      : []),
  ];
  return {
    sheetName: 'Overview',
    metadata: [['Project', projectName]],
    columns: [
      { header: 'Area', key: 'area' },
      { header: 'Measure', key: 'measure' },
      { header: 'Value', key: 'value', numFmt: '#,##0' },
    ],
    rows,
  };
};

const monitoringSheet = monitoring => ({
  sheetName: 'Monitoring',
  columns: [
    { header: 'Agent', key: 'agent_name' },
    { header: 'Status', key: 'status', transform: status => MONITORING_STATUS_LABELS[status] ?? status },
    { header: 'Reason', key: 'reason_code', transform: code => (code ? toReasonLabel(code) : '') },
    { header: 'Reason detail', key: 'reason_detail', wrap: true },
    { header: 'Score', key: 'headline_score', numFmt: '0.0', transform: value => value ?? '' },
    { header: 'Change', key: 'trend', numFmt: '+0.0;-0.0;0.0', transform: trend => trend?.delta ?? '' },
    { header: 'Coverage %', key: 'coverage', numFmt: '0', transform: value => value ?? '' },
    { header: 'Mode', key: 'mode', transform: (_, row) => toModeLabel(row) },
    { header: 'Dataset / Sample', key: 'dataset_tier', transform: (_, row) => toSampleLabel(row) },
    { header: 'Version', key: 'version_name', transform: (_, row) => toVersionLabel(row) },
    { header: 'Owner', key: 'owner_name', transform: (name, row) => name ?? `User ${row.owner_id}` },
    { header: 'Trigger', key: 'trigger', transform: toTriggerLabel },
    { header: 'Finished', key: 'finished_at', transform: value => value ?? '' },
    { header: 'Run', key: 'eval_run_id', transform: value => (value ? `#${value}` : '') },
  ],
  rows: monitoring.items ?? [],
});

const discoverySheet = discovery => ({
  sheetName: 'Discoverability',
  columns: [
    { header: 'Name', key: 'name' },
    { header: 'Kind', key: 'kind', transform: kind => KIND_WORDS[kind] ?? kind },
    { header: 'Check', key: 'check', transform: check => CHECK_WORDS[check] ?? check },
    { header: 'Last checked', key: 'checked_at', transform: value => value ?? '' },
    {
      header: 'Auto-discovery',
      key: 'discovery_off',
      transform: off => (typeof off === 'boolean' ? (off ? 'Off' : 'On') : ''),
    },
  ],
  rows: discovery.rows ?? [],
});

export const buildWorkbook = ({ projectName, monitoring, complexity, range, discovery }) => ({
  fileName: `project_quality_${safeName(projectName)}.xlsx`,
  sheets: [
    overviewSheet({ projectName, monitoring, complexity, discovery }),
    ...(monitoring ? [monitoringSheet(monitoring)] : []),
    ...(complexity
      ? [
          ComplexityHelpers.buildExportSheet({
            rows: complexity.rows,
            meta: complexity.meta,
            projectName,
            range,
            search: '',
            searchTruncated: false,
          }),
        ]
      : []),
    ...(discovery ? [discoverySheet(discovery)] : []),
  ],
});
