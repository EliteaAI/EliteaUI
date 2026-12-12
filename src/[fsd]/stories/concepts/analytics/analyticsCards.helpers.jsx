// What the card behind a row of the six tabs shows (level 2), as the prototype's CARD in tabs.js: tiles, the chart per day,
// the Breakdown tables and the runs. Every number comes from tabs.sample.json; the frame is ConceptEntityCard.
import { EVENT_TYPE_COLORS } from '@/[fsd]/shared/config/theme';

import { COLORS } from './analytics.constants';
import { int } from './analytics.helpers';
import { CHAT_MEASURES, DEV, TYPE_LABELS, USER_MEASURES } from './analyticsCards.constants';
import { FAILURE_COLOR, HINT } from './analyticsLists.constants';
// money and tokens in the format of the six tabs: two decimals, K from a thousand, M from a million
import { duration, spend as money, normalize, onDay, compact as short } from './analyticsLists.helpers';
import data from './tabs.sample.json';

const DIRECT = 'Direct model';
const INSIDE_COLOR = EVENT_TYPE_COLORS.llm;

const TRIGGERS = {
  chat: 'Chat',
  api: 'API',
  mcp: 'MCP',
  webhook: 'Webhook',
  scheduled: 'Scheduled',
  schedule_manual: 'Schedule run now',
  index: 'Index runs',
  manual: 'Manual (legacy)',
};
const WITHOUT_CALLER = 'Called as a tool, caller not recorded';
const PERIODS = ['d1', 'd7', 'd30', 'd90'];

// A name from any period: a card opened from another card may have no row in the chosen one
export const findEntity = (tab, id) => {
  for (const key of PERIODS) {
    const row = data[key].cur[tab]?.find(item => item.id === id);
    if (row) return row;
  }
  return null;
};

export const cardData = (tab, id, days) => {
  const period = data[`d${days}`];
  return {
    row: period.cur[tab]?.find(item => item.id === id) || null,
    card: period.cards[tab]?.[id] || {},
    before: period.prev[tab]?.find(item => item.id === id) || null,
    cards: period.cards,
  };
};

export const whenText = value => (value ? `${onDay(value)}, ${value.slice(11, 16)}` : '—');

// A column of a Breakdown table: rows are the arrays of tabs.json, `link` makes the name open its own card
const column = (key, label, width, getValue, format = int, extra = {}) => ({
  key,
  label,
  width,
  getValue,
  format,
  ...extra,
});
const cell = (key, label, width, index, format = int) => column(key, label, width, row => row[index], format);
const first = (label, index, extra = {}) =>
  column(
    'n',
    label,
    0,
    row => row[index],
    value => value,
    { isText: true, ...extra },
  );
const user = (label = 'User') => first(label, 1, { link: row => ({ tab: 'people', id: row[0] }) });
const toolName = () => first('Tool', 1, { link: row => ({ tab: 'tools', id: row[0] }) });
const agentKind = row => findEntity('agents', row[0])?.kind || '';
const agentName = (index = 1, kind) =>
  first('Agent / pipeline', index, {
    getText: row => findEntity('agents', row[0])?.n || row[index],
    link: row => ({ tab: 'agents', id: row[0] }),
    kind: kind ? row => kind(row) || 'agent' : undefined,
  });
const failed = (errors, total) =>
  column('err', 'Failed', 98, row => (total(row) ? errors(row) : -1), null, { failed: { errors, total } });
const money2 = (index, label = 'Spent', width = 84) => cell('cost', label, width, index, money);
const tokens = (index, width = 84) => cell('tok', 'Tokens', width, index, short);

// An agent called as a tool: the agents that called it, from the tool's card; the rest has no calling agent on record
const callersOf = (row, current, cards) => {
  const tool = current.tools.find(item => normalize(item.n) === normalize(row.n));
  if (!tool) return [];
  const list = cards.tools[tool.id]?.agents || [];
  const rest = tool.runs - list.reduce((total, item) => total + item[2], 0);
  return rest > 0 ? [...list, ['', WITHOUT_CALLER, rest]] : list;
};
// Activation of an agent: how each use began — its own runs by source (by_trigger_source: Chat, Scheduled, Webhook…), then
// the agents that called it as a tool. One table for what were Triggers and Activation, so the rows add up to All on the Uses
// tile. A row: [agent id, name, uses, tokens, spent, 'source' | 'agent' | 'rest'];
// a call by another agent has no tokens or spent of its own here: they are counted in the calling agent.
const activationOf = (row, card, current, cards) => [
  ...(card.triggers || []).map(item => [
    '',
    TRIGGERS[item[0]] || item[0],
    item[1],
    item[2],
    item[3],
    'source',
  ]),
  ...callersOf(row, current, cards).map(item => [
    item[0],
    item[1],
    item[2],
    null,
    null,
    item[0] ? 'agent' : 'rest',
  ]),
];
const insideOf = (row, tools) =>
  row ? tools.find(tool => normalize(tool.n) === normalize(row.n))?.runs || 0 : 0;
export const agentUses = (row, tools, mode) =>
  !row
    ? 0
    : mode === 'own'
      ? row.runs
      : mode === 'ins'
        ? insideOf(row, tools)
        : row.runs + insideOf(row, tools);
export const skillUses = (row, mode) =>
  !row ? 0 : mode === 'own' ? row.own : mode === 'ins' ? row.ins : row.own + row.ins;

const okFailed = day => [Math.max(0, day[0] - day[1]), Math.min(day[0], day[1])];

// The Breakdown of each card: [key, switch label, rows, columns, hint]; a cut with no rows is not offered
export const cutsOf = (tab, { row, card, current, cards }) => {
  switch (tab) {
    case 'agents':
      return [
        [
          'models',
          'Models',
          card.models,
          [
            first('Model', 0),
            cell('runs', 'Runs', 70, 1),
            cell('calls', 'Model calls', 112, 2),
            tokens(3),
            money2(4),
          ],
        ],
        ['tools', 'Tools', card.tools, [toolName(), cell('calls', 'Calls', 90, 2)]],
        [
          'skills',
          'Skills',
          card.skills,
          [
            first('Skill', 1, { link: item => ({ tab: 'skills', id: item[0] }) }),
            cell('uses', 'Uses', 90, 2),
          ],
        ],
        [
          'people',
          'Users',
          card.people,
          [
            user(),
            cell('runs', 'Runs', 80, 2),
            failed(
              item => item[4],
              item => item[2],
            ),
            cell('ms', 'Avg time', 90, 3, duration),
          ],
        ],
        [
          'versions',
          'Versions',
          card.versions,
          [first('Version', 0), cell('runs', 'Runs', 80, 1), tokens(2, 90), money2(3, 'Spent', 90)],
        ],
        [
          'how',
          'Activation',
          activationOf(row, card, current, cards),
          [
            first('Started by', 1, {
              getText: item => (item[5] === 'agent' ? findEntity('agents', item[0])?.n || item[1] : item[1]),
              link: item => (item[5] === 'agent' ? { tab: 'agents', id: item[0] } : null),
              kind: item => (item[5] === 'agent' ? agentKind(item) || 'agent' : null),
            }),
            cell('uses', 'Uses', 80, 2),
            column(
              'tok',
              'Tokens',
              90,
              item => item[3] ?? -1,
              value => (value < 0 ? '—' : short(value)),
            ),
            column(
              'cost',
              'Spent',
              90,
              item => item[4] ?? -1,
              value => (value < 0 ? '—' : money(value)),
            ),
          ],
          HINT.aHow,
        ],
      ];
    case 'chats':
      return [
        [
          'parts',
          'Participants',
          card.parts,
          [
            first('Answered by', 2, {
              getText: item => (item[1] === 'model' ? DIRECT : item[2]),
              link: item => (/agent|pipeline/.test(item[1]) ? { tab: 'agents', id: item[0] } : null),
              kind: item => item[1],
            }),
            cell('r', 'Responses', 102, 3),
            tokens(4),
            money2(5),
          ],
        ],
        [
          'models',
          'Models',
          card.models,
          [
            first('Model', 0),
            cell('r', 'Responses', 102, 1),
            cell('calls', 'Model calls', 112, 2),
            tokens(3),
            money2(4),
          ],
        ],
        ['people', 'Users', card.people, [user(), cell('r', 'Responses', 102, 2), tokens(3), money2(4)]],
        [
          'tools',
          'Tools',
          card.tools,
          [
            toolName(),
            cell('calls', 'Calls', 90, 2),
            failed(
              item => item[3],
              item => item[2],
            ),
          ],
        ],
      ];
    case 'skills': {
      const two = [cell('own', 'Runs', 76, 2), cell('ins', 'In agents & chats', 150, 3)];
      const paid = (i, j) => [tokens(i, 80), money2(j, 'Spent', 80)];
      return [
        [
          'models',
          'Models',
          card.models,
          [
            first('Model', 0),
            cell('runs', 'Runs', 76, 1),
            cell('calls', 'Model calls', 112, 2),
            ...paid(3, 4),
          ],
        ],
        ['people', 'Users', card.people, [user(), ...two, ...paid(4, 5)]],
        [
          'agents',
          'Agents',
          card.agents,
          [
            agentName(1, item => item[2]),
            cell('uses', 'Uses', 70, 3),
            cell('runs', 'Agent runs', 104, 4),
            column('last', 'Last used', 98, item => item[5] || '', onDay),
          ],
        ],
        [
          'versions',
          'Versions',
          card.versions,
          [
            first('Version', 0),
            cell('own', 'Runs', 76, 1),
            cell('ins', 'In agents & chats', 150, 2),
            ...paid(3, 4),
          ],
        ],
        [
          'triggers',
          'Triggers',
          card.triggers,
          [
            first('Started by', 0, { getText: item => TRIGGERS[item[0]] || item[0] }),
            cell('own', 'Runs', 76, 1),
            cell('ins', 'In agents & chats', 150, 2),
            ...paid(3, 4),
          ],
        ],
        [
          'how',
          'Activation',
          card.how,
          [first('How it got into the agent or chat', 0), cell('uses', 'Uses', 90, 1)],
          card.body
            ? `About ${int(card.body)} tokens of the skill's instructions are added on each use.`
            : '',
        ],
      ];
    }
    case 'tools':
      return [
        [
          'people',
          'Users',
          card.people,
          [
            user(),
            cell('calls', 'Calls', 84, 2),
            failed(
              item => item[4],
              item => item[2],
            ),
            cell('ms', 'Avg time', 90, 3, duration),
          ],
        ],
        ['agents', 'Agents', card.agents, [agentName(1, agentKind), cell('calls', 'Calls', 90, 2)]],
      ];
    case 'people':
      return [
        ['agents', 'Agents', card.agents, [agentName(1, agentKind), cell('runs', 'Runs', 90, 2)]],
        ['models', 'Models', card.models, [first('Model', 0), cell('calls', 'Calls', 90, 1)]],
        ['tools', 'Tools', card.tools, [toolName(), cell('calls', 'Calls', 90, 2)]],
      ];
    default:
      return [];
  }
};

const previousOf = (card, compare, pick) =>
  compare && card.pd?.some(day => pick(day) > 0) ? card.pd.map(pick) : null;
const total = day => day.reduce((a, b) => a + b, 0);
const daysWith = (card, pick) =>
  (card.d || []).filter(day => [].concat(pick(day)).some(value => value > 0)).length;

export const chartOf = (tab, { card, compare, measure }) => {
  const stacked = (title, names, colors, pick) =>
    daysWith(card, pick) > 1
      ? { title, names, colors, values: card.d.map(pick), previous: previousOf(card, compare, total) }
      : null;
  switch (tab) {
    case 'agents':
      return stacked('Runs per day', ['Success', 'Failed'], [COLORS.chart, FAILURE_COLOR], okFailed);
    case 'skills':
      return stacked('Uses per day', ['Runs', 'In agents & chats'], [COLORS.chart, INSIDE_COLOR], day => day);
    case 'tools':
      return stacked('Calls per day', ['Success', 'Failed'], [COLORS.chart, FAILURE_COLOR], okFailed);
    case 'chats': {
      const index = { resp: 0, tok: 1, cost: 2 }[measure];
      const label = CHAT_MEASURES.find(item => item.value === measure).label;
      return daysWith(card, day => day[0]) > 1
        ? {
            title: `${label} per day`,
            names: [label],
            values: card.d.map(day => day[index]),
            previous: previousOf(card, compare, day => day[index]),
            money: measure === 'cost',
          }
        : null;
    }
    case 'people': {
      const index = Number(measure);
      const label = USER_MEASURES[index].label;
      if (!card.d?.some(day => day.some(value => value > 0))) return null;
      return {
        title: `${label} per day`,
        names: [label],
        values: card.d.map(day => day[index]),
        previous: previousOf(card, compare, day => day[index]),
        empty: !card.d.some(day => day[index] > 0),
      };
    }
    default:
      return null;
  }
};

// The runs of an agent or skill, the responses of a chat: [uuid, started, user id, user, version, models, tokens, spent,
// failed, history run id, answered by, answered by type]
export const runsOf = (tab, { row, card }) => {
  if (tab === 'chats') {
    if (card.runs?.length) return card.runs;
    // a chat with one answer and no list of answers of its own: its row is that answer
    return row.runs === 1
      ? [['', row.last, '', '', '', row.mod || [], row.tp[4], row.cost, row.err > 0, null, '', '']]
      : [];
  }
  return tab === 'agents' || tab === 'skills' ? card.runs || [] : [];
};

export const runColumns = tab => [
  column('at', 'Started', 142, run => run[1] || '', whenText, { isText: true }),
  column(
    'who',
    'User',
    142,
    run => run[3] || '',
    value => value || '—',
    { isText: true },
  ),
  ...(tab === 'chats'
    ? [
        column(
          'by',
          'Answered by',
          142,
          run => (run[11] === 'model' ? DIRECT : run[10] || TYPE_LABELS[run[11]] || ''),
          value => value || '—',
          {
            isText: true,
          },
        ),
      ]
    : []),
  column(
    'mod',
    'Model',
    0,
    run => run[5][0] || '',
    (value, run) => (value ? `${value}${run[5].length > 1 ? ` +${run[5].length - 1}` : ''}` : '—'),
    {
      isText: true,
    },
  ),
  column('tok', 'Tokens', 84, run => run[6], short),
  column('cost', 'Spent', 84, run => run[7], money),
  column('st', 'Status', 76, run => (run[8] ? 1 : 0), null, { status: true }),
];

// The run on dev when the prototype has no run page for it (a skill run without a usage run id)
export const runUrl = (tab, id, run, row) => {
  if (tab === 'agents')
    return `${DEV}/${row?.kind === 'pipeline' ? 'pipelines' : 'agents'}/all/${id}/history/analytics?usage_run_id=${run[0]}${run[9] ? `&history_run_id=${run[9]}` : ''}`;
  if (tab === 'skills' && run[9])
    return `${DEV}/skills/${id.startsWith('406-') ? 'all' : 'catalog'}/${id.split('-')[1]}/history/analytics?history_run_id=${run[9]}`;
  return '';
};

export const runDetails = uuid => (uuid ? data.runs[uuid] || null : null);

// A name links to its card only when that card has activity in the chosen period, as the prototype's lnk()
export const hasCard = (tab, id, days) =>
  Boolean(id && data[`d${days}`].cur[tab]?.some(item => item.id === id));
