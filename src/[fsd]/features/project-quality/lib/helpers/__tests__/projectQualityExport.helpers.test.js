// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { buildWorkbook } from '../projectQualityExport.helpers';

const RANGE = { dateFrom: '2026-11-22', dateTo: '2026-12-22' };
const monitoring = {
  tiles: { monitored: 2, passed: 1, warning: 0, failed: 1, not_evaluated: 0 },
  items: [{ agent_name: 'Bot', status: 'failed', owner_id: 3, headline_score: 30, trend: { delta: -2 } }],
};
const complexity = {
  rows: [
    { label: 'H', entity_name: 'A', entity_kind: 'agent' },
    { label: null, label_pending: true, entity_name: 'B', entity_kind: 'pipeline' },
  ],
  meta: {},
};
const discovery = {
  counts: { ok: 4, needs_rework: 1 },
  rows: [{ name: 'Tool', kind: 'toolkit', check: 'ok' }],
};

describe('buildWorkbook', () => {
  it('names the file by the project, with unsafe characters replaced', () => {
    expect(buildWorkbook({ projectName: 'My / Project', range: RANGE }).fileName).toBe(
      'project_quality_My_Project.xlsx',
    );
  });

  it('makes a sheet for each tab it was given, Overview first', () => {
    const names = buildWorkbook({
      projectName: 'P',
      monitoring,
      complexity,
      discovery,
      range: RANGE,
    }).sheets.map(sheet => sheet.sheetName);
    expect(names).toEqual(['Overview', 'Monitoring', 'Complexity', 'Discoverability']);
    const only = buildWorkbook({ projectName: 'P', discovery, range: RANGE }).sheets.map(
      sheet => sheet.sheetName,
    );
    expect(only).toEqual(['Overview', 'Discoverability']);
  });

  it('counts the tiles, the complexity labels and the checks in the Overview sheet', () => {
    const [overview] = buildWorkbook({
      projectName: 'P',
      monitoring,
      complexity,
      discovery,
      range: RANGE,
    }).sheets;
    const value = (area, measure) =>
      overview.rows.find(row => row.area === area && row.measure === measure).value;
    expect(value('Monitoring', 'Monitored agents')).toBe(2);
    expect(value('Complexity', 'High')).toBe(1);
    expect(value('Complexity', 'Not enough runs')).toBe(1);
    expect(value('Discoverability', 'Passed')).toBe(4);
    expect(value('Discoverability', 'Being checked')).toBe(0);
  });

  it('writes the words of the lists in the Monitoring and Discoverability sheets', () => {
    const { sheets } = buildWorkbook({ projectName: 'P', monitoring, complexity, discovery, range: RANGE });
    const monitoringSheet = sheets.find(sheet => sheet.sheetName === 'Monitoring');
    const status = monitoringSheet.columns.find(column => column.key === 'status');
    expect(status.transform('failed')).toBe('Failed');
    const owner = monitoringSheet.columns.find(column => column.key === 'owner_name');
    expect(owner.transform(undefined, monitoring.items[0])).toBe('User 3');
    const discoverySheet = sheets.find(sheet => sheet.sheetName === 'Discoverability');
    expect(discoverySheet.columns.find(column => column.key === 'kind').transform('mcp')).toBe('MCP server');
    expect(discoverySheet.columns.find(column => column.key === 'discovery_off').transform(true)).toBe('Off');
  });
});
