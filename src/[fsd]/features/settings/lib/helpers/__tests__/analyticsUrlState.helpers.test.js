// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import {
  clearAnalyticsEntity,
  readAnalyticsUnit,
  readAnalyticsView,
  redirectLegacyAnalyticsTab,
  switchAnalyticsTab,
  updateAnalyticsSearchParams,
  writeAnalyticsUnit,
  writeAnalyticsView,
} from '../analyticsUrlState.helpers';

const OPTIONS = { presetValues: [0, 7, 30, 90], customPreset: 'custom', defaultTab: 'overview' };

const FROM = new Date('2026-10-01T08:00:00.000Z');
const TO = new Date('2026-10-05T18:30:00.000Z');

describe('readAnalyticsView', () => {
  it('opens the Overview for today when the URL carries no state', () => {
    const view = readAnalyticsView(new URLSearchParams(), OPTIONS);

    expect(view.tab).toBe('overview');
    expect(view.preset).toBe(0);
  });

  it('restores the tab and recomputes a preset range from now', () => {
    const view = readAnalyticsView(new URLSearchParams('tab=agents&range=30'), OPTIONS);

    expect(view.tab).toBe('agents');
    expect(view.preset).toBe(30);
    expect(view.to.getTime() - view.from.getTime()).toBeGreaterThan(29 * 24 * 60 * 60 * 1000);
  });

  it('restores a custom range exactly', () => {
    const view = readAnalyticsView(
      new URLSearchParams(`range=custom&from=${FROM.toISOString()}&to=${TO.toISOString()}`),
      OPTIONS,
    );

    expect(view.preset).toBe('custom');
    expect(view.from).toEqual(FROM);
    expect(view.to).toEqual(TO);
  });

  it('falls back to today for an unknown preset', () => {
    expect(readAnalyticsView(new URLSearchParams('range=12'), OPTIONS).preset).toBe(0);
  });
});

describe('writeAnalyticsView', () => {
  it('writes the tab and preset without dates for a preset range', () => {
    const next = writeAnalyticsView(new URLSearchParams('from=x&to=y'), {
      tab: 'agents',
      preset: 7,
      from: FROM,
      to: TO,
      customPreset: 'custom',
    });

    expect(next.toString()).toBe('tab=agents&range=7');
  });

  it('writes the dates of a custom range', () => {
    const next = writeAnalyticsView(new URLSearchParams(), {
      tab: 'agents',
      preset: 'custom',
      from: FROM,
      to: TO,
      customPreset: 'custom',
    });

    expect(next.get('from')).toBe(FROM.toISOString());
    expect(next.get('to')).toBe(TO.toISOString());
  });

  it('keeps the selected agent while the tab stays the same', () => {
    const next = writeAnalyticsView(new URLSearchParams('tab=agents&range=7&agent_id=42'), {
      tab: 'agents',
      preset: 30,
      customPreset: 'custom',
    });

    expect(next.get('agent_id')).toBe('42');
  });

  it('keeps the selected agent and skill when the tab changes', () => {
    const next = writeAnalyticsView(new URLSearchParams('tab=skills&range=7&skill_id=5&skill_project_id=2'), {
      tab: 'overview',
      preset: 7,
      customPreset: 'custom',
    });

    expect(next.toString()).toBe('tab=overview&range=7&skill_id=5&skill_project_id=2');
  });
});

describe('clearAnalyticsEntity', () => {
  it('drops the selected agent and skill and nothing else', () => {
    const next = clearAnalyticsEntity(
      new URLSearchParams('tab=agents&range=7&agent_id=42&skill_id=5&skill_project_id=2'),
    );

    expect(next.toString()).toBe('tab=agents&range=7');
  });

  it('drops the run open in the card with the card', () => {
    const next = clearAnalyticsEntity(new URLSearchParams('tab=agents&id=42&run=r1'));

    expect(next.toString()).toBe('tab=agents');
  });
});

describe('updateAnalyticsSearchParams', () => {
  it('sets values and deletes empty ones without touching the rest', () => {
    const next = updateAnalyticsSearchParams(new URLSearchParams('tab=skills&skill_id=5'), {
      agent_id: 42,
      skill_id: null,
    });

    expect(next.toString()).toBe('tab=skills&agent_id=42');
  });
});

describe('redirectLegacyAnalyticsTab', () => {
  it('opens Costs in tokens for the removed Tokens tab', () => {
    const next = redirectLegacyAnalyticsTab(new URLSearchParams('tab=tokens&range=30'));
    expect(next.get('tab')).toBe('costs');
    expect(next.get('unit')).toBe('tokens');
    expect(next.get('range')).toBe('30');
  });

  it('opens Users for the removed Activity tab and Overview for the removed Guide tab', () => {
    expect(redirectLegacyAnalyticsTab(new URLSearchParams('tab=activity')).get('tab')).toBe('users');
    expect(redirectLegacyAnalyticsTab(new URLSearchParams('tab=guide')).get('tab')).toBe('overview');
  });

  it('returns the very same object for a tab that still exists, so no address rewrite follows', () => {
    const params = new URLSearchParams('tab=users');
    expect(redirectLegacyAnalyticsTab(params)).toBe(params);
    const empty = new URLSearchParams();
    expect(redirectLegacyAnalyticsTab(empty)).toBe(empty);
  });
});

describe('analytics unit in the address', () => {
  it('reads tokens and falls back to cost for anything else', () => {
    expect(readAnalyticsUnit(new URLSearchParams('unit=tokens'))).toBe('tokens');
    expect(readAnalyticsUnit(new URLSearchParams('unit=other'))).toBe('cost');
    expect(readAnalyticsUnit(new URLSearchParams())).toBe('cost');
  });

  it('writes only tokens: cost is the default and leaves the address clean', () => {
    expect(writeAnalyticsUnit(new URLSearchParams(), 'tokens').get('unit')).toBe('tokens');
    expect(writeAnalyticsUnit(new URLSearchParams('unit=tokens'), 'cost').has('unit')).toBe(false);
  });
});

describe('the open card', () => {
  it('is cleared with the other entity keys and by a tab switch', () => {
    const params = new URLSearchParams('tab=agents&id=42&agent_id=7');
    expect(clearAnalyticsEntity(params).has('id')).toBe(false);
    const switched = switchAnalyticsTab(params, 'users');
    expect(switched.get('tab')).toBe('users');
    expect(switched.has('id')).toBe(false);
  });
});
