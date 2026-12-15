import { describe, expect, it } from 'vitest';

import {
  CHAT_MEASURES,
  answeredByName,
  chatChart,
  chatCuts,
  chatOwnerName,
  chatSheet,
  responseColumns,
  whenText,
} from '../analyticsChatCard.helpers.js';

const card = {
  name: 'Chat',
  ownerId: 7,
  responses: 4,
  failed: 1,
  cost: 1,
  tokens: 10,
  daily: [
    { date: '2026-03-10', responses: 3, tokens: 6, cost: 0.5 },
    { date: '2026-03-12', responses: 1, tokens: 4, cost: 0.5 },
  ],
  participants: [{ key: 'a', type: 'model', name: 'gpt-4o', responses: 4, tokens: 10, cost: 1 }],
  models: [],
  people: [{ key: '7', id: '7', name: 'ann', responses: 4, tokens: 10, cost: 1 }],
  tools: [{ key: 't', name: 't', calls: 0, failed: 0 }],
};
const range = { from: new Date('2026-03-10T00:00:00'), to: new Date('2026-03-13T23:59:59') };

describe('analyticsChatCard.helpers', () => {
  it('names a direct model by its kind, not by the model behind it', () => {
    expect(answeredByName({ type: 'model', name: 'gpt-4o' })).toBe('Direct model');
    expect(answeredByName({ type: 'agent', name: 'Reviewer' })).toBe('Reviewer');
    expect(answeredByName({ type: 'agent', name: '' })).toBe('Agent');
  });

  it('names the owner when the owner wrote in the chat, and no one when not', () => {
    expect(chatOwnerName(card)).toBe('ann');
    expect(chatOwnerName({ ...card, ownerId: 99 })).toBe('');
  });

  it('offers only the Breakdown cuts that have rows', () => {
    expect(chatCuts(card).map(([key]) => key)).toEqual(['participants', 'people', 'tools']);
  });

  it('links an agent or a pipeline that answered to its card, and a direct model to nothing', () => {
    const [, , , columns] = chatCuts(card).find(([key]) => key === 'participants');
    const { link } = columns.find(({ key }) => key === 'name');
    expect(link({ type: 'agent', id: '5' })).toEqual({ tab: 'agents', id: '5' });
    expect(link({ type: 'pipeline', id: '6' })).toEqual({ tab: 'agents', id: '6' });
    expect(link({ type: 'model', id: '7' })).toBeNull();
    expect(link({ type: 'agent', id: null })).toBeNull();
  });

  it('gives a tool with no calls no failure share', () => {
    const [, , rows, columns] = chatCuts(card).find(([key]) => key === 'tools');
    expect(columns.find(({ key }) => key === 'failed').value(rows[0])).toBe(-1);
  });

  it('draws a value for every day of the range, zero for a day with no response', () => {
    const chart = chatChart({ card, before: null, range, measure: 'responses' });
    expect(chart.dates).toEqual(['2026-03-10', '2026-03-11', '2026-03-12', '2026-03-13']);
    expect(chart.values).toEqual([3, 0, 1, 0]);
    expect(chart.label).toBe('Responses');
  });

  it('lines the days before up with the same number of days', () => {
    const before = { daily: [{ date: '2026-03-07', responses: 2, tokens: 0, cost: 0 }] };
    const chart = chatChart({ card, before, range, measure: 'responses' });
    // the days before are 6 to 9 March: the 7th is the second
    expect(chart.previous).toEqual([0, 2, 0, 0]);
  });

  it('draws no chart for a chat that answered on one day', () => {
    expect(
      chatChart({ card: { ...card, daily: [card.daily[0]] }, before: null, range, measure: 'cost' }),
    ).toBe(null);
  });

  it('writes a time as month, day and hour, and a missing one as a dash', () => {
    expect(whenText('2026-03-12T14:30:00')).toBe('Mar 12, 14:30');
    expect(whenText(null)).toBe('—');
  });

  it('has the three measures of the chart', () => {
    expect(CHAT_MEASURES.map(({ value }) => value)).toEqual(['responses', 'cost', 'tokens']);
  });

  it('builds the Excel sheet with numbers as numbers and the status as words', () => {
    const responses = [
      {
        key: 'r',
        started: '2026-03-12T14:30:00',
        user: 'ann',
        answerType: 'model',
        answeredBy: '',
        models: ['g'],
        tokens: 5,
        cost: 0.1,
        failed: true,
      },
    ];
    const sheet = chatSheet({ card, responses, projectName: 'P', range });
    expect(sheet.metadata).toContainEqual(['Chat', 'Chat']);
    const section = sheet.sections.find(({ title }) => title === 'Responses');
    expect(section.rows[0]).toMatchObject({
      tokens: 5,
      cost: 0.1,
      failed: 'Failed',
      answeredBy: 'Direct model',
    });
    expect(section.columns.map(({ header }) => header)).toEqual(responseColumns().map(({ label }) => label));
  });
});
