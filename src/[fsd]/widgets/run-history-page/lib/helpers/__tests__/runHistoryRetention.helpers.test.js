import { describe, expect, it } from 'vitest';

import { apiRunsRetentionHint, showsApiRuns } from '../runHistoryRetention.helpers';

describe('apiRunsRetentionHint', () => {
  it.each([
    [1, 'API and MCP runs older than 1 day are deleted every night.'],
    [30, 'API and MCP runs older than 30 days are deleted every night.'],
  ])('names %i days', (days, text) => {
    expect(apiRunsRetentionHint(days)).toBe(text);
  });
});

describe('showsApiRuns', () => {
  it.each([
    ['no filter', {}, true],
    ['API', { execution_type: 'api' }, true],
    ['MCP and Chat', { execution_type: 'chat,mcp' }, true],
    ['Chat only', { execution_type: 'chat' }, false],
    ['a run-record trigger', { trigger: 'cron' }, false],
    ['a run-record trigger with API', { trigger: 'cron', execution_type: 'api' }, true],
    ['a run-record trigger with Chat', { trigger: 'cron', execution_type: 'chat' }, false],
    ['a schedule with API', { schedule_id: '4', execution_type: 'api' }, false],
    ['a schedule', { schedule_id: '4' }, false],
    ['a version alone', { version_id: '9' }, true],
  ])('%s', (_name, params, expected) => {
    expect(showsApiRuns(params)).toBe(expected);
  });
});
