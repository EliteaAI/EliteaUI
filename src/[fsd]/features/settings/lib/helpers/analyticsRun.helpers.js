import { format } from 'date-fns';

import { CALL_TYPE_LABELS, PARTS } from '../constants/analyticsV2.constants.js';
import { number, text } from './analyticsChatCard.helpers.js';
import { duration, int, share } from './analyticsFormat.helpers.js';
import { column } from './analyticsLists.helpers.js';

// What the page of one run shows: its header line and the columns of its two tables.
// The page comes from AnalyticsRunSerialize.toRunPage.

// «2 min 48 s»: a run of a minute or more says its seconds too
export const durationLong = ms => {
  if (!ms || ms < 60000) return duration(ms);
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
};

// «Nov 18, 23:01:05», in the viewer's time
export const timeLong = value => (value ? format(new Date(value), 'MMM d, HH:mm:ss') : '—');

// «Started Nov 18, 23:01 · 2 min 48 s · Version base · Anna Lee»
export const runInfoLine = ({ started, durationMs, version, user }) =>
  [
    started && `Started ${started}`,
    durationMs ? durationLong(durationMs) : '',
    version && `Version ${version}`,
    user,
  ]
    .filter(Boolean)
    .join(' · ');

// A tool that is an agent or a pipeline opens that agent's card, any other tool its own
export const RUN_TOOL_COLUMNS = [
  text('name', 'Tool', 0, row => row.name, {
    kind: row => row.kind,
    link: row => ({ tab: row.kind === 'tool' ? 'tools' : 'agents', id: row.id }),
  }),
  number('calls', 'Calls', 80, row => row.calls),
  column('failed', 'Failed', 98, row => (row.calls ? row.failed : -1), int, { cell: 'failed', of: 'calls' }),
  column('ms', 'Avg time', 90, row => row.ms, duration),
];

export const RUN_FAIL_COLUMNS = [
  column('ts', 'Time', 150, row => row.ts || '', timeLong, { isText: true }),
  text('type', 'Event type', 110, row => CALL_TYPE_LABELS[row.type]),
  text('name', 'Model / Tool', 0, row => row.name),
  column('ms', 'Latency', 90, row => row.ms, duration),
];

// The run unfolded under its row in a card: each fact with its name, the failed calls marked
export const runBoxFacts = (page, version) =>
  [
    page.durationMs ? ['Duration', durationLong(page.durationMs)] : null,
    ['Model calls', int(page.modelCalls)],
    page.toolCalls ? ['Tool calls', int(page.toolCalls)] : null,
    page.errors > 0 ? ['Failed calls', int(page.errors), true] : null,
    version ? ['Version', version] : null,
  ].filter(Boolean);

// What the run spent by part, the largest first, with each part's share of the spent
export const runBoxParts = costParts => {
  const total = costParts.reduce((sum, value) => sum + value, 0);
  return PARTS.map(({ label }, index) => ({ label, value: costParts[index] || 0 }))
    .filter(({ value }) => value > 0)
    .sort((a, b) => b.value - a.value)
    .map(part => ({ ...part, share: share(part.value, total) }));
};
