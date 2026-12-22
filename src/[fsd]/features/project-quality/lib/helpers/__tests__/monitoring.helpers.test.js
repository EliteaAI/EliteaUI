import { describe, expect, it } from 'vitest';

import {
  averages,
  filtersForNeed,
  findActiveNeed,
  getVisibleNeeds,
  hasMissedTargets,
  nextStep,
} from '../monitoring.helpers';

describe('averages', () => {
  it('means the scores and the changes of the scored agents', () => {
    const result = averages([
      { headline_score: 80, trend: { delta: -4 } },
      { headline_score: 60, trend: { delta: 2 } },
      { headline_score: null },
    ]);
    expect(result).toEqual({ score: 70, delta: -1, scored: 2, lower: 1, changed: 2 });
  });

  it('gives null when nothing is scored', () => {
    expect(averages([{ headline_score: null }])).toMatchObject({ score: null, delta: null, scored: 0 });
  });
});

describe('nextStep', () => {
  it('says what to do by the reason', () => {
    expect(nextStep({ status: 'not_evaluated', reason_code: 'OAUTH_REQUIRED' })).toMatch(/Sign in/);
    expect(nextStep({ status: 'not_evaluated', reason_code: 'NO_TRAFFIC' })).toMatch(/Widen the window/);
    expect(nextStep({ status: 'not_evaluated', reason_code: 'OTHER' })).toMatch(/fix what stops the run/);
    expect(nextStep({ status: 'warning', coverage: 60 })).toMatch(/gave no score/);
    expect(nextStep({ status: 'failed' })).toMatch(/pull the score down/);
  });
});

describe('an agent that has never run', () => {
  it('is told it has no result yet, not to fix it', () => {
    const step = nextStep({ status: 'not_evaluated', reason_code: 'NEVER_RUN' });
    expect(step).toMatch(/not been evaluated yet/);
    expect(step).not.toMatch(/fix what stops the run/);
  });
});

describe('hasMissedTargets', () => {
  it('is a warning whose coverage is enough, so the scored suite missed a target', () => {
    expect(hasMissedTargets({ status: 'warning', coverage: 100 })).toBe(true);
    expect(hasMissedTargets({ status: 'warning', coverage: 80 })).toBe(true);
    expect(hasMissedTargets({ status: 'warning', coverage: 79 })).toBe(false);
    expect(hasMissedTargets({ status: 'failed', coverage: 100 })).toBe(false);
  });

  it('points to the targets rather than to unscored cases', () => {
    const step = nextStep({ status: 'warning', coverage: 100 });
    expect(step).toMatch(/every target/);
    expect(step).not.toMatch(/gave no score/);
  });
});

describe('needs', () => {
  const empty = { search: '', status: '', reason: '', mode: '' };

  it('finds the chip the filters are exactly', () => {
    expect(findActiveNeed({ ...empty, reason: 'OAUTH_REQUIRED' })).toBe('oauth');
    expect(findActiveNeed({ ...empty, status: 'failed', search: 'x' })).toBe('failed');
  });

  it('finds none when other filters are set or none is', () => {
    expect(findActiveNeed(empty)).toBeUndefined();
    expect(findActiveNeed({ ...empty, status: 'failed', mode: 'live' })).toBeUndefined();
  });

  it('shows a status chip only when some agent has that status', () => {
    const rows = [{ reason_code: 'OAUTH_REQUIRED' }, { reason_code: 'NO_TRAFFIC' }];
    const ids = getVisibleNeeds({ tiles: { failed: 0, warning: 2 }, rows }).map(item => item.id);
    expect(ids).toEqual(['oauth', 'history', 'coverage']);
  });

  it('shows a reason chip only when some agent has that reason', () => {
    const tiles = { failed: 1, warning: 0 };
    const rows = [{ reason_code: 'HITL_REQUIRED' }, { reason_code: 'OAUTH_REQUIRED' }, { reason_code: null }];
    expect(getVisibleNeeds({ tiles, rows }).map(item => item.id)).toEqual(['failed', 'oauth']);
    expect(getVisibleNeeds({ tiles, rows: [] }).map(item => item.id)).toEqual(['failed']);
    expect(getVisibleNeeds({ tiles }).map(item => item.id)).toEqual(['failed']);
  });

  it('keeps the chip in use, so it can be taken off', () => {
    const ids = getVisibleNeeds({ tiles: { failed: 0, warning: 0 }, rows: [], activeId: 'history' });
    expect(ids.map(item => item.id)).toEqual(['history']);
  });

  it('sets the chip filters and clears the others, keeping the search', () => {
    expect(filtersForNeed('oauth', { search: 'a', status: 'failed', reason: '', mode: 'live' })).toEqual({
      search: 'a',
      status: '',
      reason: 'OAUTH_REQUIRED',
      mode: '',
    });
  });
});
