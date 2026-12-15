import { format } from 'date-fns';

import { ExcelFormats } from '@/[fsd]/shared/lib/utils';

import { CHAT_PARTICIPANT_NAMES } from '../constants/analyticsV2.constants.js';
import { int, money, short } from './analyticsFormat.helpers.js';
import { column } from './analyticsLists.helpers.js';
import { datesOf, previousRange } from './analyticsPeriod.helpers.js';

const AGENT_TYPES = new Set(['agent', 'pipeline']);

// What the card behind a chat shows. The card comes from AnalyticsListsSerialize.toChatCard and toChatResponses.

export const number = (key, label, width, value, formatValue = int) =>
  column(key, label, width, value, formatValue);
export const text = (key, label, width, value, extra = {}) =>
  column(key, label, width, value, item => item || '—', { isText: true, ...extra });
export const tokens = value => number('tokens', 'Tokens', 84, value, short);
export const spent = value => number('cost', 'Spent', 84, value, money);

export const CHAT_MEASURES = [
  { value: 'responses', label: 'Responses' },
  { value: 'cost', label: 'Spent' },
  { value: 'tokens', label: 'Tokens' },
];

// «Nov 18, 14:30», in the viewer's time
export const whenText = value => (value ? format(new Date(value), 'MMM d, HH:mm') : '—');

export const answeredByName = part =>
  part.type === 'model' ? CHAT_PARTICIPANT_NAMES.model : part.name || CHAT_PARTICIPANT_NAMES[part.type] || '';

// The owner is named in the chat's own users, when the owner wrote in it
export const chatOwnerName = card =>
  card.people.find(person => person.id === String(card.ownerId))?.name ?? '';

// The Breakdown of a chat: [key, switch label, rows, columns]; a cut with no rows is not offered
export const chatCuts = card =>
  [
    [
      'participants',
      'Participants',
      card.participants,
      [
        text('name', 'Answered by', 0, answeredByName, {
          kind: part => part.type,
          link: part => (part.id && AGENT_TYPES.has(part.type) ? { tab: 'agents', id: part.id } : null),
        }),
        number('responses', 'Responses', 102, part => part.responses),
        tokens(part => part.tokens),
        spent(part => part.cost),
      ],
    ],
    [
      'models',
      'Models',
      card.models,
      [
        text('name', 'Model', 0, model => model.name),
        number('responses', 'Responses', 102, model => model.responses),
        number('calls', 'Model calls', 112, model => model.calls),
        tokens(model => model.tokens),
        spent(model => model.cost),
      ],
    ],
    [
      'people',
      'Users',
      card.people,
      [
        text('name', 'User', 0, person => person.name),
        number('responses', 'Responses', 102, person => person.responses),
        tokens(person => person.tokens),
        spent(person => person.cost),
      ],
    ],
    [
      'tools',
      'Tools',
      card.tools,
      [
        text('name', 'Tool', 0, tool => tool.name),
        number('calls', 'Calls', 90, tool => tool.calls),
        column('failed', 'Failed', 98, tool => (tool.calls ? tool.failed : -1), int, {
          cell: 'failed',
          of: 'calls',
        }),
      ],
    ],
  ].filter(cut => cut[2].length);

export const responseColumns = () => [
  text('started', 'Started', 142, run => run.started, { format: run => whenText(run.started) }),
  text('user', 'User', 142, run => run.user),
  text(
    'answeredBy',
    'Answered by',
    142,
    run => answeredByName({ type: run.answerType, name: run.answeredBy }),
    {
      kind: run => run.answerType,
    },
  ),
  text('model', 'Model', 0, run => run.models[0] || '', {
    format: run =>
      run.models[0] ? `${run.models[0]}${run.models.length > 1 ? ` +${run.models.length - 1}` : ''}` : '—',
  }),
  tokens(run => run.tokens),
  spent(run => run.cost),
  column('failed', 'Status', 76, run => (run.failed ? 1 : 0), int, { cell: 'status' }),
];

const filled = (dates, daily, measure) => {
  const byDate = new Map(daily.map(day => [day.date, day[measure]]));
  return dates.map(date => byDate.get(date) ?? 0);
};

// The chart of the card: one measure for every day of the range (the answer lists only days with responses),
// the days before it for the comparison. A chat that answered on one day has no chart.
export const chatChart = ({ card, before, range, measure }) => {
  if (card.daily.filter(day => day.responses > 0).length < 2) return null;
  const dates = datesOf(range);
  const label = CHAT_MEASURES.find(item => item.value === measure).label;
  return {
    label,
    dates,
    values: filled(dates, card.daily, measure),
    previous: before ? filled(datesOf(previousRange(range)), before.daily, measure) : null,
  };
};

// A table of the card as a section of the Excel sheet: numbers stay numbers, a name is its text
export const sheetSection = (title, columns, rows) => ({
  title,
  columns: columns.map(item => ({
    header: item.label,
    key: item.key,
    numFmt: item.isText ? undefined : item.key === 'cost' ? ExcelFormats.currency : ExcelFormats.integer,
  })),
  rows: rows.map(row =>
    Object.fromEntries(
      columns.map(item => {
        if (item.cell === 'status') return [item.key, item.value(row) ? 'Failed' : 'Success'];
        if (item.cell === 'failed') return [item.key, item.value(row) < 0 ? '' : item.value(row)];
        if (!item.isText && item.value(row) < 0) return [item.key, ''];
        return [item.key, item.isText ? item.format(row) : item.value(row)];
      }),
    ),
  ),
});

// The Excel sheet of a chat's card: the numbers on top, then the tables as the card shows them
export const chatSheet = ({ card, responses, projectName, range }) => ({
  sheetName: 'Chat',
  metadata: [
    ['Project', projectName],
    ['Chat', card.name],
    ['From', format(range.from, 'yyyy-MM-dd HH:mm')],
    ['To', format(range.to, 'yyyy-MM-dd HH:mm')],
    ['Responses', card.responses],
    ['Failed responses', card.failed],
    ['Spent (USD)', card.cost],
    ['Tokens', card.tokens],
  ],
  sections: [
    ...chatCuts(card).map(([, label, rows, columns]) => sheetSection(label, columns, rows)),
    ...(responses.length ? [sheetSection('Responses', responseColumns(), responses)] : []),
  ],
});
