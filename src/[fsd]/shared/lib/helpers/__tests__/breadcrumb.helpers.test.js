import { describe, expect, it } from 'vitest';

import {
  applyBreadcrumbLabels,
  getBreadcrumbEntityId,
  resolveBreadcrumbTrail,
} from '../breadcrumb.helpers.js';
import { buildRoute } from '../navigation.helpers.js';

const labelsOf = trail => trail.map(crumb => crumb.label);

describe('buildRoute', () => {
  it('substitutes params and encodes their values', () => {
    expect(buildRoute('/toolkits/:tab/:toolkitId', { tab: 'all', toolkitId: 42 })).toBe('/toolkits/all/42');
    expect(
      buildRoute('/toolkits/:tab/:toolkitId/index/:indexName', {
        tab: 'all',
        toolkitId: '7',
        indexName: 'my index 100%',
      }),
    ).toBe('/toolkits/all/7/index/my%20index%20100%25');
  });

  it('renders missing params as an empty segment instead of throwing', () => {
    expect(buildRoute('/toolkits/:tab/:toolkitId', { tab: 'all' })).toBe('/toolkits/all/');
  });

  it('does not leak an optional param marker into the path', () => {
    expect(buildRoute('/toolkits/:tab?', { tab: 'all' })).toBe('/toolkits/all');
    expect(buildRoute('/toolkits/:tab?', {})).toBe('/toolkits/');
  });
});

describe('resolveBreadcrumbTrail', () => {
  it('returns an empty trail for routes without a registry entry', () => {
    expect(resolveBreadcrumbTrail('/user-public/toolkits/12')).toEqual([]);
    expect(resolveBreadcrumbTrail('/settings/project-context')).toEqual([]);
  });

  it.each(['Inventory', 'Repository Wiki'])('links the %s app back to the Applications list', name => {
    const trail = resolveBreadcrumbTrail('/apps/all/12');

    expect(trail.map(crumb => crumb.to)).toEqual(['/apps/all', '/apps/all/12']);
    expect(labelsOf(applyBreadcrumbLabels(trail, name))).toEqual(['Applications', name]);
    expect(getBreadcrumbEntityId(trail)).toBe('12');
  });

  it('builds the parent chain for a toolkit sub-page and marks the last crumb current', () => {
    const trail = resolveBreadcrumbTrail('/toolkits/my-liked/42/history');

    expect(trail.map(crumb => crumb.to)).toEqual([
      '/toolkits/my-liked',
      '/toolkits/my-liked/42',
      '/toolkits/my-liked/42/history',
    ]);
    expect(trail.map(crumb => crumb.isCurrent)).toEqual([false, false, true]);
  });

  it('preserves the :tab param across the whole trail', () => {
    const trail = resolveBreadcrumbTrail('/toolkits/trending/9/create-index');

    expect(trail.every(crumb => crumb.to.startsWith('/toolkits/trending'))).toBe(true);
  });

  it('chains index history through the index crumb and re-encodes the index name', () => {
    const trail = resolveBreadcrumbTrail('/toolkits/all/7/index/my%20index/history');

    expect(trail.map(crumb => crumb.to)).toEqual([
      '/toolkits/all',
      '/toolkits/all/7',
      '/toolkits/all/7/index/my%20index',
      '/toolkits/all/7/index/my%20index/history',
    ]);
  });

  it('prefers the more specific pattern when route patterns overlap', () => {
    const detail = resolveBreadcrumbTrail('/toolkits/all/42');
    const runHistory = resolveBreadcrumbTrail('/toolkits/all/42/history');

    expect(detail[detail.length - 1].key).toBe('/toolkits/:tab/:toolkitId');
    expect(runHistory[runHistory.length - 1].key).toBe('/toolkits/:tab/:toolkitId/history');
  });

  it('resolves the MCP detail trail from its own root', () => {
    const trail = resolveBreadcrumbTrail('/mcps/all/5');

    expect(trail.map(crumb => crumb.to)).toEqual(['/mcps/all', '/mcps/all/5']);
  });

  it('keeps the test page under the detail page of its own entity type', () => {
    const toolkitTest = resolveBreadcrumbTrail('/toolkits/my-liked/42/test');
    const mcpTest = resolveBreadcrumbTrail('/mcps/all/5/test');

    expect(toolkitTest.map(crumb => crumb.to)).toEqual([
      '/toolkits/my-liked',
      '/toolkits/my-liked/42',
      '/toolkits/my-liked/42/test',
    ]);
    expect(mcpTest.map(crumb => crumb.to)).toEqual(['/mcps/all', '/mcps/all/5', '/mcps/all/5/test']);
    expect(toolkitTest[toolkitTest.length - 1].key).toBe('/toolkits/:tab/:toolkitId/test');
  });

  it('keeps the run history page under the detail page of its own entity type', () => {
    const toolkitHistory = resolveBreadcrumbTrail('/toolkits/my-liked/42/history');
    const mcpHistory = resolveBreadcrumbTrail('/mcps/my-liked/5/history');

    expect(mcpHistory.map(crumb => crumb.to)).toEqual([
      '/mcps/my-liked',
      '/mcps/my-liked/5',
      '/mcps/my-liked/5/history',
    ]);
    expect(mcpHistory[mcpHistory.length - 1].key).toBe('/mcps/:tab/:mcpId/history');
    expect(toolkitHistory[toolkitHistory.length - 1].key).toBe('/toolkits/:tab/:toolkitId/history');
  });
});

describe('getBreadcrumbEntityId', () => {
  it('returns the id only when a crumb needs an entity name', () => {
    expect(getBreadcrumbEntityId(resolveBreadcrumbTrail('/toolkits/all/42/history'))).toBe('42');
    expect(getBreadcrumbEntityId(resolveBreadcrumbTrail('/mcps/all/5'))).toBe('5');
    expect(getBreadcrumbEntityId(resolveBreadcrumbTrail('/mcps/all/5/history'))).toBe('5');
    expect(getBreadcrumbEntityId(resolveBreadcrumbTrail('/toolkits/all'))).toBeUndefined();
    expect(getBreadcrumbEntityId([])).toBeUndefined();
  });
});

describe('applyBreadcrumbLabels', () => {
  it('hides an ancestor whose entity name has not resolved yet', () => {
    const trail = resolveBreadcrumbTrail('/toolkits/all/42/history');

    expect(labelsOf(applyBreadcrumbLabels(trail, ''))).toEqual(['Toolkits & Indexes', 'Run History']);
    expect(labelsOf(applyBreadcrumbLabels(trail, 'GitHub'))).toEqual([
      'Toolkits & Indexes',
      'GitHub',
      'Run History',
    ]);
  });

  it('falls back to the entry label only while the crumb is the current one', () => {
    const trail = resolveBreadcrumbTrail('/toolkits/all/42');

    expect(labelsOf(applyBreadcrumbLabels(trail, ''))).toEqual(['Toolkits & Indexes', 'Edit Toolkit']);
    expect(labelsOf(applyBreadcrumbLabels(trail, 'GitHub'))).toEqual(['Toolkits & Indexes', 'GitHub']);
  });

  it('labels the index crumb with the decoded index name', () => {
    const trail = resolveBreadcrumbTrail('/toolkits/all/7/index/my%20index/history');

    expect(labelsOf(applyBreadcrumbLabels(trail, 'Confluence'))).toEqual([
      'Toolkits & Indexes',
      'Confluence',
      'my index',
      'History',
    ]);
  });

  it('labels the MCP run history trail from its own root', () => {
    const trail = resolveBreadcrumbTrail('/mcps/all/5/history');

    expect(labelsOf(applyBreadcrumbLabels(trail, 'Figma'))).toEqual(['MCPs', 'Figma', 'Run History']);
  });

  it('nests the schedule form under the agent: Agents / <agent> / New or Edit Schedule', () => {
    const create = resolveBreadcrumbTrail('/agents/all/12/schedules/create');
    const edit = resolveBreadcrumbTrail('/agents/all/12/schedules/4');

    expect(labelsOf(applyBreadcrumbLabels(create, 'Digest bot'))).toEqual([
      'Agents',
      'Digest bot',
      'New Schedule',
    ]);
    expect(labelsOf(applyBreadcrumbLabels(edit, 'Digest bot'))).toEqual([
      'Agents',
      'Digest bot',
      'Edit Schedule',
    ]);
    expect(create.map(crumb => crumb.to).slice(0, 2)).toEqual(['/agents/all', '/agents/all/12']);
    expect(getBreadcrumbEntityId(edit)).toBe('12');
  });

  it('nests the schedule form under the pipeline: Pipelines / <pipeline> /...', () => {
    const create = resolveBreadcrumbTrail('/pipelines/all/9/schedules/create');
    const edit = resolveBreadcrumbTrail('/pipelines/all/9/schedules/4');

    expect(labelsOf(applyBreadcrumbLabels(create, 'Nightly flow'))).toEqual([
      'Pipelines',
      'Nightly flow',
      'New Schedule',
    ]);
    expect(labelsOf(applyBreadcrumbLabels(edit, 'Nightly flow'))).toEqual([
      'Pipelines',
      'Nightly flow',
      'Edit Schedule',
    ]);
    expect(edit.map(crumb => crumb.to).slice(0, 2)).toEqual(['/pipelines/all', '/pipelines/all/9']);
  });

  it('labels the create-index crumb as New Index', () => {
    const trail = resolveBreadcrumbTrail('/toolkits/all/44/create-index');

    expect(labelsOf(applyBreadcrumbLabels(trail, 'Confluence'))).toEqual([
      'Toolkits & Indexes',
      'Confluence',
      'New Index',
    ]);
  });

  it('keeps an unlabelled crumb only while it is the current one', () => {
    const unlabelled = { key: '/x', entry: { fallbackLabel: 'Index' }, params: {}, to: '/x' };

    expect(labelsOf(applyBreadcrumbLabels([{ ...unlabelled, isCurrent: true }], ''))).toEqual(['Index']);
    expect(
      applyBreadcrumbLabels(
        [
          { ...unlabelled, isCurrent: false },
          { key: '/y', entry: { label: 'History' }, params: {}, to: '/y', isCurrent: true },
        ],
        '',
      ),
    ).toHaveLength(1);
  });

  it('exposes the details crumb test id for the toolkit and MCP pages', () => {
    const toolkit = applyBreadcrumbLabels(resolveBreadcrumbTrail('/toolkits/all/42'), 'GitHub');
    const mcp = applyBreadcrumbLabels(resolveBreadcrumbTrail('/mcps/all/5'), 'Figma');

    expect(toolkit[toolkit.length - 1].entry.testId).toBe('toolkit-detail-title');
    expect(mcp[mcp.length - 1].entry.testId).toBe('toolkit-detail-title');
  });
});

describe('applyBreadcrumbLabels with a current label', () => {
  it('names the current crumb after the run, while the ancestors keep their own labels', () => {
    const trail = resolveBreadcrumbTrail('/agents/all/3/history/1234');

    const labelled = applyBreadcrumbLabels(trail, 'My agent', '01-08-2026, 10:00 AM');

    expect(labelled.map(crumb => crumb.label)).toEqual([
      'Agents',
      'My agent',
      'Run History',
      '01-08-2026, 10:00 AM',
    ]);
    expect(labelled.at(-1).isCurrent).toBe(true);
  });

  it('falls back to a plain label while the run has no date yet', () => {
    const trail = resolveBreadcrumbTrail('/agents/all/3/history/1234');

    expect(applyBreadcrumbLabels(trail, 'My agent').at(-1).label).toBe('Run');
  });

  it.each([
    ['/toolkits/all/3/history/9', 'Toolkits & Indexes'],
    ['/mcps/all/3/history/9', 'MCPs'],
    ['/pipelines/all/3/history/9', 'Pipelines'],
    ['/skills/all/3/history/9', 'Skills'],
    ['/skills/catalog/3/history/9', 'Skills'],
  ])('puts the run under its Run History crumb for %s', (pathname, root) => {
    const labels = labelsOf(applyBreadcrumbLabels(resolveBreadcrumbTrail(pathname), 'Name', 'The date'));

    expect(labels[0]).toBe(root);
    expect(labels.slice(-2)).toEqual(['Run History', 'The date']);
  });
});
