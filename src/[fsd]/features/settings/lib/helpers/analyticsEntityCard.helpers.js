import { format } from 'date-fns';

import { sanitizeFileNamePart } from '@/[fsd]/shared/lib/utils';

import {
  ACTIVATION_TIP,
  COLORS,
  TRIGGER_NAMES,
  USER_MEASURES,
  WITHOUT_CALLER,
} from '../constants/analyticsV2.constants.js';
import { sheetSection, whenText } from './analyticsChatCard.helpers.js';
import { duration, int, money, short } from './analyticsFormat.helpers.js';
import { column, onDay } from './analyticsLists.helpers.js';
import { datesOf, previousRange } from './analyticsPeriod.helpers.js';

// What the card behind a row of Agents & Pipelines, Skills, Tools and Users shows: the Breakdown tables, the chart per
// day, the runs and the Excel sheet. The cards come from AnalyticsListsSerialize (toAgentCard, toSkillCard, toToolCard,
// toUserCard).

// «406-119» is the project of the skill and its id
export const parseSkillId = id => {
  const [project, ...rest] = String(id).split('-');
  return { skillProjectId: project, skillId: rest.join('-') };
};

const count = (key, label, width, value, formatValue = int) => column(key, label, width, value, formatValue);
const label = (key, name, width, value, extra = {}) =>
  column(key, name, width, value, item => item || '—', { isText: true, ...extra });
const tokens = value => count('tokens', 'Tokens', 84, value, short);
const spent = value => count('cost', 'Spent', 84, value, money);
// A value the row does not have is -1: shown as a dash, sorted last
const optional = (key, name, width, value, formatValue) =>
  column(
    key,
    name,
    width,
    row => value(row) ?? -1,
    item => (item < 0 ? '—' : formatValue(item)),
  );

const name = (title, tab, extra = {}) =>
  label('name', title, 0, row => row.name, { link: row => (row.id ? { tab, id: row.id } : null), ...extra });
const agentName = (title = 'Agent / pipeline') => name(title, 'agents', { kind: row => row.kind || 'agent' });
const failedOf = (of, key = 'failed') =>
  column('failed', 'Failed', 98, row => (row[of] ? row[key] : -1), int, { cell: 'failed', of });
const avgTime = () => column('ms', 'Avg time', 90, row => row.ms, duration);

// Where the uses of an agent came from: its own runs by source, then the agents that called it as a tool, and the
// calls whose caller was not recorded
export const activationRows = ({ sources, callers, inside }) => {
  const known = callers.filter(agent => agent.id);
  const rest = inside - known.reduce((total, agent) => total + agent.calls, 0);
  return [
    ...sources.map(item => ({
      key: `source:${item.key}`,
      id: null,
      kind: null,
      name: TRIGGER_NAMES[item.name] || item.name,
      uses: item.runs,
      tokens: item.tokens,
      cost: item.cost,
    })),
    ...known.map(agent => ({
      key: `agent:${agent.id}`,
      id: agent.id,
      kind: agent.kind || 'agent',
      name: agent.name,
      uses: agent.calls,
      tokens: null,
      cost: null,
    })),
    ...(rest > 0
      ? [{ key: 'rest', id: null, kind: null, name: WITHOUT_CALLER, uses: rest, tokens: null, cost: null }]
      : []),
  ];
};

// The Breakdown of a card: [key, switch label, rows, columns, hint]; a cut with no rows is not offered
export const entityCuts = (tab, { card, callers = [], inside = 0 }) => {
  const cuts = (() => {
    switch (tab) {
      case 'agents':
        return [
          [
            'models',
            'Models',
            card.models,
            [
              label('name', 'Model', 0, row => row.name),
              count('runs', 'Runs', 70, row => row.runs),
              count('calls', 'Model calls', 112, row => row.calls),
              tokens(row => row.tokens),
              spent(row => row.cost),
            ],
          ],
          [
            'tools',
            'Tools',
            card.tools,
            [name('Tool', 'tools'), count('calls', 'Calls', 90, row => row.calls)],
          ],
          [
            'skills',
            'Skills',
            card.skills,
            [name('Skill', 'skills'), count('uses', 'Uses', 90, row => row.uses)],
          ],
          [
            'people',
            'Users',
            card.people,
            [name('User', 'users'), count('runs', 'Runs', 80, row => row.runs), failedOf('runs'), avgTime()],
          ],
          [
            'versions',
            'Versions',
            card.versions,
            [
              label('name', 'Version', 0, row => row.name),
              count('runs', 'Runs', 80, row => row.runs),
              count('tokens', 'Tokens', 90, row => row.tokens, short),
              count('cost', 'Spent', 90, row => row.cost, money),
            ],
          ],
          [
            'how',
            'Activation',
            activationRows({ sources: card.sources, callers, inside }),
            [
              label('name', 'Started by', 0, row => row.name, {
                link: row => (row.id ? { tab: 'agents', id: row.id } : null),
                kind: row => (row.id ? row.kind || 'agent' : null),
              }),
              count('uses', 'Uses', 80, row => row.uses),
              optional('tokens', 'Tokens', 90, row => row.tokens, short),
              optional('cost', 'Spent', 90, row => row.cost, money),
            ],
            ACTIVATION_TIP,
          ],
        ];
      case 'skills': {
        const paid = [tokens(row => row.tokens), spent(row => row.cost)];
        return [
          [
            'models',
            'Models',
            card.models,
            [
              label('name', 'Model', 0, row => row.name),
              count('runs', 'Runs', 76, row => row.runs),
              count('calls', 'Model calls', 112, row => row.calls),
              ...paid,
            ],
          ],
          [
            'people',
            'Users',
            card.people,
            [
              name('User', 'users'),
              count('runs', 'Runs', 76, row => row.runs),
              count('inAgents', 'In agents & chats', 150, row => row.inAgents),
              ...paid,
            ],
          ],
          [
            'agents',
            'Agents',
            card.agents,
            [
              agentName(),
              count('uses', 'Uses', 70, row => row.uses),
              count('runs', 'Agent runs', 104, row => row.runs),
              column('last', 'Last used', 98, row => row.last || '', onDay),
            ],
          ],
          [
            'versions',
            'Versions',
            card.versions,
            [
              label('name', 'Version', 0, row => row.name),
              count('runs', 'Runs', 76, row => row.runs),
              count('inAgents', 'In agents & chats', 150, row => row.inAgents),
              ...paid,
            ],
          ],
          [
            'triggers',
            'Triggers',
            card.triggers.map(item => ({ ...item, name: TRIGGER_NAMES[item.name] || item.name })),
            [
              label('name', 'Started by', 0, row => row.name),
              count('runs', 'Runs', 76, row => row.runs),
              count('inAgents', 'In agents & chats', 150, row => row.inAgents),
              ...paid,
            ],
          ],
          [
            'how',
            'Activation',
            card.how,
            [
              label('name', 'How it got into the agent or chat', 0, row => row.name),
              count('uses', 'Uses', 90, row => row.uses),
            ],
            card.body
              ? `About ${int(card.body)} tokens of the skill's instructions are added on each use.`
              : undefined,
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
              name('User', 'users'),
              count('calls', 'Calls', 84, row => row.calls),
              failedOf('calls'),
              avgTime(),
            ],
          ],
          ['agents', 'Agents', card.agents, [agentName(), count('calls', 'Calls', 90, row => row.calls)]],
        ];
      case 'users':
        return [
          ['agents', 'Agents', card.agents, [agentName(), count('runs', 'Runs', 90, row => row.runs)]],
          [
            'models',
            'Models',
            card.models,
            [label('name', 'Model', 0, row => row.name), count('calls', 'Calls', 90, row => row.calls)],
          ],
          [
            'tools',
            'Tools',
            card.tools,
            [name('Tool', 'tools'), count('calls', 'Calls', 90, row => row.calls)],
          ],
        ];
      default:
        return [];
    }
  })();
  return cuts.filter(cut => cut[2].length);
};

// ----- chart -----------------------------------------------------------------------------------------------------

const fill = (dates, daily, pick) => {
  const byDate = new Map(daily.map(day => [day.date, pick(day)]));
  return dates.map(date => byDate.get(date) ?? pick({}));
};
const sumOf = value => [].concat(value).reduce((total, item) => total + item, 0);
const okFailed = day => [
  Math.max(0, (day.runs || 0) - (day.failed || 0)),
  Math.min(day.runs || 0, day.failed || 0),
];

const STACKS = {
  agents: {
    title: 'Runs per day',
    names: ['Success', 'Failed'],
    colors: [COLORS.chart, COLORS.failure],
    pick: okFailed,
  },
  tools: {
    title: 'Calls per day',
    names: ['Success', 'Failed'],
    colors: [COLORS.chart, COLORS.failure],
    pick: okFailed,
  },
  skills: {
    title: 'Uses per day',
    names: ['Runs', 'In agents & chats'],
    colors: [COLORS.chart, COLORS.inside],
    pick: day => [day.runs || 0, day.inAgents || 0],
  },
};

// The chart of a card for every day of the range (the answers list only days with activity); the days before it for the
// comparison. A card with activity on one day has no chart; a user with no call of the chosen kind says so.
export const entityChart = ({ tab, card, before, range, measure }) => {
  const dates = datesOf(range);
  const datesBefore = datesOf(previousRange(range));
  if (tab === 'users') {
    const item = USER_MEASURES.find(({ value }) => value === measure) ?? USER_MEASURES[0];
    const pick = day => day[item.value] || 0;
    const hasAny = card.daily.some(day => USER_MEASURES.some(({ value }) => (day[value] || 0) > 0));
    if (!hasAny) return null;
    return {
      title: `${item.label} per day`,
      names: [item.label],
      dates,
      values: fill(dates, card.daily, pick),
      previous: before ? fill(datesBefore, before.daily, pick) : null,
      isEmpty: !card.daily.some(day => pick(day) > 0),
    };
  }
  const stack = STACKS[tab];
  if (!stack || card.daily.filter(day => sumOf(stack.pick(day)) > 0).length < 2) return null;
  return {
    title: stack.title,
    names: stack.names,
    colors: stack.colors,
    dates,
    values: fill(dates, card.daily, stack.pick),
    previous: before ? fill(datesBefore, before.daily, day => sumOf(stack.pick(day))) : null,
  };
};

// ----- runs ------------------------------------------------------------------------------------------------------

export const entityRunColumns = () => [
  label('started', 'Started', 142, run => run.started, { format: run => whenText(run.started) }),
  label('user', 'User', 142, run => run.user),
  label('model', 'Model', 0, run => run.models[0] || '', {
    format: run =>
      run.models[0] ? `${run.models[0]}${run.models.length > 1 ? ` +${run.models.length - 1}` : ''}` : '—',
  }),
  tokens(run => run.tokens),
  spent(run => run.cost),
  column('failed', 'Status', 76, run => (run.failed ? 1 : 0), int, { cell: 'status' }),
];

// ----- Excel -----------------------------------------------------------------------------------------------------

const metadataOf = (tab, card) => {
  switch (tab) {
    case 'agents':
      return [
        ['Runs', card.runs],
        ['Failed runs', card.failed],
        ['Users', card.users],
        ['Spent (USD)', card.cost],
        ['Tokens', card.tokens],
      ];
    case 'skills':
      return [
        ['Runs', card.runs],
        ['In agents & chats', card.inAgents],
        ['Failed runs', card.failed],
        ['Spent (USD)', card.cost],
        ['Tokens', card.tokens],
      ];
    case 'tools':
      return [
        ['Calls', card.runs],
        ['Failed calls', card.failed],
        ['Average time (ms)', card.ms],
      ];
    default:
      return [
        ['Model calls', card.llm],
        ['Tool calls', card.toolCalls],
        ['Agent runs', card.agentRuns],
        ['Failed calls', card.failed],
        ['Spent (USD)', card.cost],
        ['Tokens', card.tokens],
      ];
  }
};

const SHEET_NAMES = { agents: 'Agent', skills: 'Skill', tools: 'Tool', users: 'User' };
const ENTITY_LABELS = { agents: 'Agent', skills: 'Skill', tools: 'Tool', users: 'User' };

// The Excel sheet of a card: the numbers on top, then the tables as the card shows them
export const entitySheet = ({ tab, card, cuts, runs, projectName, range }) => ({
  sheetName: SHEET_NAMES[tab],
  metadata: [
    ['Project', projectName],
    [card.kind === 'pipeline' ? 'Pipeline' : ENTITY_LABELS[tab], card.name],
    ['From', format(range.from, 'yyyy-MM-dd HH:mm')],
    ['To', format(range.to, 'yyyy-MM-dd HH:mm')],
    ...metadataOf(tab, card),
  ],
  sections: [
    ...cuts.map(([, title, rows, columns]) => sheetSection(title, columns, rows)),
    ...(runs.length ? [sheetSection('Runs', entityRunColumns(), runs)] : []),
  ],
});

export const entityExportFileName = ({ tab, projectName, card, range }) => {
  const kind =
    tab === 'agents' ? (card.kind === 'pipeline' ? 'pipeline' : 'agent') : ENTITY_LABELS[tab].toLowerCase();
  return `${sanitizeFileNamePart(projectName)}_${kind}_${sanitizeFileNamePart(card.name, 'unknown')}_${format(range.from, 'yyyy-MM-dd')}-${format(range.to, 'yyyy-MM-dd')}.xlsx`;
};
