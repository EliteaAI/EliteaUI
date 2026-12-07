import { describe, expect, it } from 'vitest';

import { buildRunHistoryRowDecorator } from '../indexRunRow.helpers';

const run = (state, updated_on, over = {}) => ({
  entry: { state, updated_on },
  indexName: 'docs',
  initialCompletedTs: 200,
  ...over,
});

const decorate = (row, lookupEntries = [], options = {}) =>
  buildRunHistoryRowDecorator({ lookup: new Map(lookupEntries), ...options })(row);

describe('buildRunHistoryRowDecorator — joined rows', () => {
  it.each([
    ['completed', 'success'],
    ['partly_indexed', 'partial'],
    ['failed', 'failed'],
    ['cancelled', 'stopped'],
  ])('uses the executed tool and %s outcome for Test and Chat runs', (state, status) => {
    for (const execution_type of ['test', 'chat']) {
      const row = { id: 7, operation_type: 'index_data', execution_type, run_status: 'success' };
      const decorated = decorate(row, [[7, [run(state, 200)]]]);

      expect(decorated.event_label).toBe('Index data');
      expect(decorated.run_status).toBe(status);
    }
  });

  it('labels a run without adopting its entry — the transcript is the view', () => {
    const decorated = decorate({ id: 7 }, [[7, [run('completed', 200)]]]);

    expect(decorated.entry).toBeUndefined();
    expect(decorated.event_label).toBe('Index data');
    expect(decorated.event_tooltip).toBe('Index data — docs');
  });

  it('counts the runs a conversation carries but sorts by the bare label', () => {
    const decorated = decorate({ id: 7 }, [
      [7, [run('completed', 200), run('completed', 300), run('failed', 400)]],
    ]);

    expect(decorated.event_label).toBe('Index data (3 runs)');
    expect(decorated.event_sort).toBe('Index data');
  });

  it('names the index of the last run when a conversation spans two', () => {
    const decorated = decorate({ id: 7 }, [
      [7, [run('completed', 200), run('completed', 300, { indexName: 'code' })]],
    ]);

    expect(decorated.event_tooltip).toBe('Index data (2 runs) — code');
  });

  it("uses the joined run index rather than the conversation's original index", () => {
    const decorated = decorate({ id: 7, index_name: 'original', name: 'row name' }, [
      [7, [run('completed', 300, { indexName: 'code' })]],
    ]);

    expect(decorated.index_name).toBe('code');
    expect(decorated.name).toBe('row name');
  });

  it.each(['running', 'waiting_for_approval'])('preserves %s over a previous index outcome', status => {
    const decorated = decorate({ id: 7, run_status: status }, [[7, [run('failed', 200)]]]);

    expect(decorated.run_status).toBe(status);
  });

  it.each(['failed', 'blocked', 'skipped'])('preserves %s after a successful index', status => {
    const decorated = decorate({ id: 7, run_status: status }, [[7, [run('completed', 200)]]]);

    expect(decorated.run_status).toBe(status);
  });

  it('uses the partial index outcome when the conversation succeeded', () => {
    const decorated = decorate({ id: 7, run_status: 'success' }, [[7, [run('partly_indexed', 200)]]]);

    expect(decorated.run_status).toBe('partial');
  });

  it("labels joined index runs independently of the conversation's first tool", () => {
    const decorated = decorate({ id: 7, operation_type: 'search_index' }, [[7, [run('completed', 200)]]]);

    expect(decorated.event_label).toBe('Index data');
  });

  it('uses the scheduled label from the joined entry', () => {
    const decorated = decorate({ id: 7 }, [
      [7, [{ ...run('failed', 200), entry: { state: 'failed', initiator: 'schedule' } }]],
    ]);

    expect(decorated.event_label).toBe('Scheduled reindex');
  });

  it('marks an abandoned run as stopped without putting its outcome in Event', () => {
    const decorated = decorate({ id: 7 }, [[7, [run('in_progress', 200, { abandoned: true })]]]);

    expect(decorated.event_label).toBe('Index data');
    expect(decorated.event_tooltip).toBe('Index data — docs');
    expect(decorated.run_status).toBe('stopped');
  });

  it('lets a retry that finished own the label over the abandoned attempt', () => {
    const decorated = decorate({ id: 7 }, [
      [7, [run('in_progress', 200, { abandoned: true }), run('completed', 300)]],
    ]);

    expect(decorated.event_label).toBe('Index data (2 runs)');
    expect(decorated.run_status).toBe('success');
  });
});

describe('buildRunHistoryRowDecorator — rows with no index run', () => {
  it('labels them by the tool they ran', () => {
    expect(decorate({ id: 1, operation_type: 'get_issues' }).event_label).toBe('Get issues');
    expect(decorate({ id: 1, operation_type: null }).event_label).toBeNull();
  });

  it('tells the search tools apart instead of collapsing them into one label', () => {
    const decorated = decorate({ id: 1, operation_type: 'stepback_search_index' });

    expect(decorated.event_label).toBe('Stepback Search Index');
    expect(decorated.event_tooltip).toBe('Started with Stepback Search Index');
  });

  it("hedges the tooltip — the stamp is only the conversation's first tool", () => {
    expect(decorate({ id: 1, operation_type: 'get_issues' }).event_tooltip).toBe('Started with Get issues');
    expect(decorate({ id: 1, operation_type: null }).event_tooltip).toBeUndefined();
  });

  it('tolerates a missing lookup', () => {
    const decorated = buildRunHistoryRowDecorator({ lookup: null })({ id: 1, operation_type: 'read_file' });

    expect(decorated.event_label).toBe('Read file');
  });
});

describe('buildRunHistoryRowDecorator — lookup still loading', () => {
  it('holds the label of a row that may yet join a run instead of guessing from its tool', () => {
    const row = { id: 9, index_name: 'docs', operation_type: 'index_data' };
    const loading = decorate(row, [], { isLookupReady: false });

    expect(loading.event_label).toBeNull();
    expect(loading.event_tooltip).toBeUndefined();
  });

  it('labels rows that cannot join a run without waiting', () => {
    const row = { id: 1, operation_type: 'get_issues' };

    expect(decorate(row, [], { isLookupReady: false }).event_label).toBe('Get issues');
  });
});
