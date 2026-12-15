import { PARTS, TIPS } from '../constants/analyticsV2.constants.js';
import { delta, int, money, share, short } from './analyticsFormat.helpers.js';

// The full tables behind «Show all»: title, note, rows, columns.
// A column: value(row) sorts, format(row) shows; a special cell kind is drawn by AnalyticsTableCell.
const column = (key, label, value, format) => ({ key, label, value, format: row => format(value(row)) });

const NAME_FLEX = 3;

const nameColumn = label => ({
  key: 'name',
  label,
  flex: NAME_FLEX,
  isText: true,
  value: row => row.name,
  format: row =>
    [
      row.name,
      row.tag && !row.name.toLowerCase().includes(row.tag) && `(${row.tag})`,
      row.deleted && '(deleted)',
    ]
      .filter(Boolean)
      .join(' '),
});

const kindColumn = label => ({
  key: 'kind',
  label,
  isText: true,
  cell: 'kind',
  value: row => row.kind ?? '',
  format: row => row.kind ?? '',
});

const agentColumn = label => ({ ...nameColumn(label), cell: 'agent' });

const textColumn = (key, label) => ({
  key,
  label,
  isText: true,
  value: row => row[key] ?? '',
  format: row => row[key] || '—',
});

const percentOf = value => `${value.toFixed(1)}%`;

const changeColumn = (label, get, previousRows) => {
  const before = new Map(previousRows.map(row => [row.key, get(row)]));
  const then = row => before.get(row.key) ?? 0;
  return {
    key: 'change',
    label,
    cell: 'change',
    // A row with nothing before it goes above every grown one
    value: row => (then(row) ? get(row) / then(row) : get(row) ? Infinity : 0),
    delta: row => delta(get(row), then(row), 'cost'),
  };
};

const spendColumns = isTokens => {
  const get = isTokens ? row => row.tokens : row => row.cost;
  const getParts = isTokens ? row => row.tokenParts : row => row.costParts;
  const format = isTokens ? short : money;
  return [
    column('total', isTokens ? 'Total tokens' : 'Spent', get, format),
    ...PARTS.map(({ label }, i) => column(label, label, row => getParts(row)[i], format)),
  ];
};

const costTable =
  (noun, nameLabel, id, extra = []) =>
  ({ current, previous, isTokens }) => {
    const spend = spendColumns(isTokens);
    const get = spend[0].value;
    const total = isTokens ? current.kpi.tokens : current.kpi.cost;
    return {
      title: `${isTokens ? 'Tokens' : 'Spent'} by ${noun}`,
      note: id === 'people' ? TIPS.costPeople : null,
      rows: current[id],
      columns: [
        id === 'agents' ? agentColumn(nameLabel) : nameColumn(nameLabel),
        ...extra,
        ...spend,
        column('share', 'Share', row => share(get(row), total), percentOf),
        ...(previous ? [changeColumn('Change', get, previous[id])] : []),
      ],
      sortBy: 'total',
    };
  };

const modelsTable =
  sortBy =>
  ({ current, previous, isPersonalProject }) => ({
    title: 'Models',
    note: null,
    rows: current.models,
    columns: [
      nameColumn('Model'),
      column('calls', 'Calls', row => row.calls, int),
      ...(isPersonalProject
        ? []
        : [
            column(
              'users',
              'Users',
              row => row.users ?? 0,
              v => (v ? int(v) : '—'),
            ),
          ]),
      column('share', 'Share of calls', row => share(row.calls, current.kpi.calls), percentOf),
      column('cost', 'Spent', row => row.cost, money),
      ...(previous ? [changeColumn('Spent change', row => row.cost, previous.models)] : []),
    ],
    sortBy,
  });

const TABLES = {
  automations: ({ current }) => ({
    title: 'Automations',
    note: TIPS.automations,
    rows: current.automations,
    columns: [
      { ...nameColumn('Trigger source'), flex: 2 },
      kindColumn('Entity type'),
      column('runs', 'Runs', row => row.runs, int),
      column('calls', 'Model calls', row => row.calls, int),
      column('toolRuns', 'Tool runs', row => row.toolRuns, int),
      column('cost', 'Spent', row => row.cost, money),
    ],
    sortBy: 'runs',
    hasTotal: true,
  }),
  models: modelsTable('cost'),
  modelCalls: modelsTable('calls'),
  'costs-models': costTable('model', 'Model', 'models'),
  'costs-people': costTable('user', 'User', 'people'),
  'costs-agents': costTable('agent & pipeline', 'Agent / pipeline', 'agents'),
  'costs-skills': costTable('skill', 'Skill', 'skills'),
  'costs-evaluations': ({ current }) => ({
    title: 'Spent on evaluations',
    note: TIPS.evaluations,
    rows: current.evaluations,
    columns: [
      nameColumn('Agent / pipeline'),
      kindColumn('Type'),
      textColumn('version', 'Version'),
      column('runs', 'Runs', row => row.runs, int),
      ...spendColumns(false),
    ],
    sortBy: 'total',
  }),
  'costs-paidTools': ({ current }) => ({
    title: 'Spent on paid tools',
    note: TIPS.paidTools,
    rows: current.paidTools,
    columns: [
      { ...nameColumn('Tool'), format: row => row.name },
      textColumn('tag', 'Provider'),
      column('calls', 'Calls', row => row.calls, int),
      column('failed', 'Failed', row => row.failed ?? 0, int),
      column('cost', 'Spent', row => row.cost, money),
    ],
    sortBy: 'cost',
  }),
};

export const buildTable = (id, context) => TABLES[id]?.(context) ?? null;
