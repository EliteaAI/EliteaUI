import { describe, expect, it } from 'vitest';

import {
  buildNeeds,
  countComplexityLabels,
  groupMonitoringItems,
  latestTime,
  sumCounts,
  withValues,
} from '../overview.helpers';

const agent = (id, status, reasonCode, name = `Agent ${id}`) => ({
  application_id: id,
  agent_name: name,
  status,
  reason_code: reasonCode,
});

describe('countComplexityLabels', () => {
  it('counts each label and files a pending or unknown one as «not enough runs»', () => {
    const counts = countComplexityLabels([
      { label: 'L' },
      { label: 'H' },
      { label: 'H' },
      { label: 'X' },
      { label: 'M', label_pending: true },
      { label: null },
    ]);
    expect(counts).toEqual({ L: 1, M: 0, H: 2, X: 1, pending: 2 });
  });
});

describe('sumCounts and withValues', () => {
  it('adds the counts and treats missing ones as zero', () => {
    expect(sumCounts({ ok: 3, needs_rework: 2 })).toBe(5);
    expect(sumCounts(undefined)).toBe(0);
  });

  it('puts each part next to its number', () => {
    const parts = withValues([{ id: 'ok' }, { id: 'pending' }], { ok: 4 });
    expect(parts.map(part => part.value)).toEqual([4, 0]);
  });
});

describe('latestTime', () => {
  it('takes the newest time and skips empty ones', () => {
    expect(latestTime(['2025-12-01T10:00:00Z', null, '2025-12-03T09:00:00Z', ''])).toBe(
      '2025-12-03T09:00:00Z',
    );
    expect(latestTime([])).toBe('');
  });
});

describe('groupMonitoringItems', () => {
  it('splits the view into failed, warned and not-evaluated, and those by reason', () => {
    const groups = groupMonitoringItems([
      agent(1, 'failed'),
      agent(2, 'warning'),
      agent(3, 'not_evaluated', 'OAUTH_REQUIRED'),
      agent(4, 'not_evaluated', 'NO_TRAFFIC'),
      agent(5, 'not_evaluated', 'TIMEOUT'),
      agent(6, 'passed'),
    ]);
    expect(groups.failed).toHaveLength(1);
    expect(groups.warned).toHaveLength(1);
    expect(groups.unscored).toHaveLength(3);
    expect(groups.oauth.map(row => row.application_id)).toEqual([3]);
    expect(groups.fewChats.map(row => row.application_id)).toEqual([4]);
  });
});

describe('buildNeeds', () => {
  const monitoring = {
    items: [
      agent(1, 'failed'),
      agent(2, 'failed'),
      agent(3, 'warning'),
      agent(4, 'not_evaluated', 'OAUTH_REQUIRED', 'Jira Story Creator'),
      agent(5, 'not_evaluated', 'NO_TRAFFIC', 'Daily Issue Summary Agent'),
      agent(6, 'passed'),
    ],
  };
  const discoveryCounts = { ok: 7, needs_rework: 3, pending: 0, not_checked: 0 };

  it('builds the three rows in order with the thresholds in the words', () => {
    const needs = buildNeeds({ monitoring, discoveryCounts, canManage: true });
    expect(needs.map(need => need.id)).toEqual(['weak', 'rework', 'unscored']);
    expect(needs[0].detail).toBe('2 agents score below 50; 1 agent covers under 80% of its tests');
    expect(needs[1].detail).toBe('3 of 10 descriptions do not say what they are for');
    expect(needs[2].detail).toBe(
      'Jira Story Creator needs a sign-in; Daily Issue Summary Agent has too few chats',
    );
  });

  it('offers Run again for the failed and warned agents only to those who manage the project', () => {
    const managed = buildNeeds({ monitoring, discoveryCounts, canManage: true })[0];
    expect(managed.action).toMatchObject({ type: 'run', applicationIds: [1, 2, 3] });
    const viewer = buildNeeds({ monitoring, discoveryCounts, canManage: false })[0];
    expect(viewer.action).toBe(false);
  });

  it('offers Rework to everyone', () => {
    const [, rework] = buildNeeds({ monitoring, discoveryCounts, canManage: false });
    expect(rework.action).toMatchObject({ type: 'rework' });
  });

  it('opens the one agent that needs a sign-in, or the filtered list for several', () => {
    const one = buildNeeds({ monitoring, discoveryCounts: null, canManage: false }).find(
      need => need.id === 'unscored',
    );
    expect(one.action).toMatchObject({ type: 'signIn', applicationId: 4 });

    const several = buildNeeds({
      monitoring: {
        items: [agent(7, 'not_evaluated', 'OAUTH_REQUIRED'), agent(8, 'not_evaluated', 'OAUTH_REQUIRED')],
      },
      discoveryCounts: null,
      canManage: false,
    }).find(need => need.id === 'unscored');
    expect(several.detail).toBe('2 agents need a sign-in');
    expect(several.action.applicationId).toBeNull();
  });

  it('counts the other reasons as «cannot be run» and offers no sign-in for them', () => {
    const [row] = buildNeeds({
      monitoring: { items: [agent(9, 'not_evaluated', 'TIMEOUT')] },
      discoveryCounts: null,
      canManage: true,
    });
    expect(row.detail).toBe('1 agent cannot be run');
    expect(row.action).toBe(false);
  });

  it('tells an agent with no result yet from one that cannot be run', () => {
    const [row] = buildNeeds({
      monitoring: {
        items: [
          agent(1, 'not_evaluated', 'NEVER_RUN'),
          agent(2, 'not_evaluated', 'NEVER_RUN'),
          agent(3, 'not_evaluated', 'TIMEOUT'),
        ],
      },
      discoveryCounts: null,
      canManage: true,
    });
    expect(row.detail).toBe('2 agents have no result yet; 1 agent cannot be run');
  });

  it('says a lone agent has no result yet', () => {
    const [row] = buildNeeds({
      monitoring: { items: [agent(1, 'not_evaluated', 'NEVER_RUN')] },
      discoveryCounts: null,
      canManage: true,
    });
    expect(row.detail).toBe('1 agent has no result yet');
  });

  it('tells a missed target from low coverage', () => {
    const [row] = buildNeeds({
      monitoring: {
        items: [
          { ...agent(1, 'warning'), coverage: 100 },
          { ...agent(2, 'warning'), coverage: 100 },
          { ...agent(3, 'warning'), coverage: 60 },
        ],
      },
      discoveryCounts: null,
      canManage: true,
    });
    expect(row.detail).toBe('1 agent covers under 80% of its tests; 2 agents miss their targets');
  });

  it('shows no row when nothing needs anyone', () => {
    expect(
      buildNeeds({
        monitoring: { items: [agent(1, 'passed')] },
        discoveryCounts: { ok: 4 },
        canManage: true,
      }),
    ).toEqual([]);
    expect(buildNeeds({ monitoring: null, discoveryCounts: null, canManage: true })).toEqual([]);
  });
});
