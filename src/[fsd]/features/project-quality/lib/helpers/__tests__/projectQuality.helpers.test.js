import { describe, expect, it } from 'vitest';

import { PERMISSIONS } from '@/common/constants';

import { buildTabSearch, getVisibleTabs, resolveTab } from '../projectQuality.helpers';

const holding =
  (...permissions) =>
  permission =>
    permissions.includes(permission);

const ids = tabs => tabs.map(tab => tab.id);

describe('getVisibleTabs', () => {
  it('shows every tab to a user with all three permissions while both features are on', () => {
    const tabs = getVisibleTabs({
      checkPermission: holding(
        PERMISSIONS.monitoring.read,
        PERMISSIONS.complexity.view,
        PERMISSIONS.discoverability.view,
      ),
      complexityEnabled: true,
      discoveryAvailable: true,
    });
    expect(ids(tabs)).toEqual(['overview', 'monitoring', 'complexity', 'discoverability']);
  });

  it('shows no tab at all to a user holding none of the permissions', () => {
    expect(
      getVisibleTabs({ checkPermission: holding(), complexityEnabled: true, discoveryAvailable: true }),
    ).toEqual([]);
  });

  it('keeps each tab on its own permission', () => {
    const tabs = getVisibleTabs({
      checkPermission: holding(PERMISSIONS.monitoring.read),
      complexityEnabled: true,
      discoveryAvailable: true,
    });
    expect(ids(tabs)).toEqual(['overview', 'monitoring']);
  });

  it('hides Complexity while its platform flag is off, whatever the permission', () => {
    const tabs = getVisibleTabs({
      checkPermission: holding(PERMISSIONS.complexity.view, PERMISSIONS.monitoring.read),
      complexityEnabled: false,
      discoveryAvailable: true,
    });
    expect(ids(tabs)).toEqual(['overview', 'monitoring']);
  });

  it('hides Discoverability while the platform does not offer it', () => {
    const tabs = getVisibleTabs({
      checkPermission: holding(PERMISSIONS.discoverability.view, PERMISSIONS.monitoring.read),
      complexityEnabled: true,
      discoveryAvailable: false,
    });
    expect(ids(tabs)).toEqual(['overview', 'monitoring']);
  });

  it('shows nothing when the only permitted tabs are switched off', () => {
    expect(
      getVisibleTabs({
        checkPermission: holding(PERMISSIONS.complexity.view),
        complexityEnabled: false,
        discoveryAvailable: false,
      }),
    ).toEqual([]);
  });
});

describe('resolveTab', () => {
  const tabs = getVisibleTabs({
    checkPermission: holding(PERMISSIONS.monitoring.read),
    complexityEnabled: true,
    discoveryAvailable: true,
  });

  it('opens the asked tab when it is visible', () => {
    expect(resolveTab('monitoring', tabs)).toBe('monitoring');
  });

  it.each([['complexity'], ['nonsense'], [null]])('falls back to Overview for %s', asked => {
    expect(resolveTab(asked, tabs)).toBe('overview');
  });
});

describe('buildTabSearch', () => {
  it('leaves the default tab out of the address', () => {
    expect(buildTabSearch('overview').toString()).toBe('');
  });

  it('writes any other tab', () => {
    expect(buildTabSearch('complexity').toString()).toBe('tab=complexity');
  });

  it('adds extra keys and skips empty ones', () => {
    expect(
      buildTabSearch('discoverability', { check: 'needs_rework', kind: '', page: null }).toString(),
    ).toBe('tab=discoverability&check=needs_rework');
  });
});
