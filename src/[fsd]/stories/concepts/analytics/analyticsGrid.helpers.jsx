import { Box } from '@mui/material';

import { int, percent, share } from './analytics.helpers';
import { compact, duration, inside, onDay, spend } from './analyticsLists.helpers';

const column = (key, label, width, getValue, format = int, extra = {}) => ({
  key,
  label,
  width,
  getValue,
  render: row => format(getValue(row), row),
  ...extra,
});
const number = (key, label, width = 84) => column(key, label, width, row => row[key]);
const failed = denominator =>
  column(
    'err',
    'Failed',
    98,
    row => (row[denominator] ? row.err : -1),
    (value, row) =>
      value < 0 ? (
        '—'
      ) : (
        <Box
          component="span"
          sx={[
            gridCellStyles.failure,
            value > 0 && share(value, row[denominator]) >= 10 && gridCellStyles.errorRow,
          ]}
        >
          <Box component="span">{int(value)}</Box>
          <Box
            component="small"
            sx={gridCellStyles.percent}
          >
            {value ? percent(share(value, row[denominator])) : ''}
          </Box>
        </Box>
      ),
  );
const time = column('ms', 'Avg time', 90, row => row.ms, duration);
const last = label => column('last', label, 100, row => row.last || '', onDay);
const ownOnly = columns =>
  columns.map(c => ({
    ...c,
    getValue: row => (row.own ? c.getValue(row) : -1),
    render: row => (row.own ? c.render(row) : '—'),
  }));
const costColumns = () => [
  column('cost', 'Spent', 84, row => row.cost, spend),
  ...['Input', 'Output', 'Cache read', 'Cache write'].map((label, i) =>
    column(['in', 'out', 'cr', 'cw'][i], label, i > 1 ? 110 : 84, row => row.cp[i], spend),
  ),
];
const tokenColumns = () => [
  column('tok', 'Total', 84, row => row.tp[4], compact),
  ...['Input', 'Output', 'Cache read', 'Cache write'].map((label, i) =>
    column(['in', 'out', 'cr', 'cw'][i], label, i > 1 ? 110 : 84, row => row.tp[i], compact),
  ),
];

export const listColumns = (tab, set, tools) => {
  const cost = costColumns();
  if (set !== 'usage') {
    const columns =
      set === 'tok'
        ? tokenColumns()
        : tab === 'chats'
          ? [
              cost[0],
              column('avg', 'Per response', 118, row => (row.runs ? row.cost / row.runs : 0), spend),
              ...cost.slice(1),
            ]
          : cost;
    return tab === 'skills' ? ownOnly(columns) : columns;
  }
  switch (tab) {
    case 'agents':
      return [
        number('runs', 'Runs', 72),
        column('ins', 'In agents & chats', 150, row => inside(row, tools)),
        failed('runs'),
        cost[0],
        time,
        number('ppl', 'Users', 72),
      ];
    case 'skills':
      return [
        number('own', 'Runs', 76),
        number('ins', 'In agents & chats', 150),
        failed('own'),
        ...ownOnly([cost[0], time]),
        number('ppl', 'Users', 68),
        last('Last used'),
      ];
    case 'tools':
      return [
        number('runs', 'Calls', 80),
        failed('runs'),
        {
          ...time,
          render: row => (
            <Box
              component="span"
              sx={row.ms > 20000 ? gridCellStyles.slow : undefined}
            >
              {duration(row.ms)}
            </Box>
          ),
        },
        number('ppl', 'Users', 76),
      ];
    case 'chats':
      return [
        column(
          'owner',
          'Owner',
          138,
          row => row.own || '',
          value => value || '—',
          { isText: true },
        ),
        number('runs', 'Responses', 98),
        failed('runs'),
        cost[0],
        time,
        number('ppl', 'Users', 62),
        last('Last active'),
      ];
    case 'people':
      return [
        number('llm', 'Model calls', 112),
        number('days', 'Active days', 102),
        number('tool', 'Tool calls', 98),
        number('agent', 'Agent runs', 102),
        number('skill', 'Skill runs', 96),
        failed('ev'),
      ];
    case 'worst':
      return [
        column(
          'ty',
          'Type',
          96,
          row => row.ty,
          value => value,
          { isText: true },
        ),
        failed('runs'),
        number('runs', 'Runs / calls', 106),
      ];
    default:
      return [];
  }
};

/** @type {MuiSx} */
const gridCellStyles = {
  // count and share on one line, as the prototype's failCol
  failure: { display: 'inline-flex', alignItems: 'baseline', gap: '0.5rem' },
  percent: ({ palette }) => ({
    minWidth: '2.25rem',
    fontSize: '0.6875rem',
    color: palette.text.metrics || palette.text.disabled,
  }),
  error: ({ palette }) => ({ color: palette.text.errorStrong }),
  // a share of 10% and more: the count and the share in the error colour
  errorRow: ({ palette }) => ({
    color: palette.text.errorStrong,
    '& small': { color: 'inherit' },
  }),
  slow: ({ palette }) => ({ color: palette.warning.main }),
};
