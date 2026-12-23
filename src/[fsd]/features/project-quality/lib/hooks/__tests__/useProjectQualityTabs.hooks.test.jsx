// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PERMISSIONS } from '@/common/constants';
import { renderHook } from '@testing-library/react';

import { useProjectQualityTabs } from '../useProjectQualityTabs.hooks';

const fixture = vi.hoisted(() => ({
  permissions: [],
  platform: { data: undefined, isLoading: false },
  discovery: { data: undefined, isLoading: false },
}));

vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 5 }));
vi.mock('@/[fsd]/features/settings/api', () => ({
  useCapabilityDiscoverySettingsQuery: () => fixture.discovery,
}));
vi.mock('@/api/platformSettings', () => ({ useGetPlatformSettingsQuery: () => fixture.platform }));
vi.mock('@/hooks/useCheckPermission', () => ({
  default: () => ({ checkPermission: permission => fixture.permissions.includes(permission) }),
}));

const renderTabs = path =>
  renderHook(() => useProjectQualityTabs(), {
    wrapper: ({ children }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>,
  }).result.current;

describe('useProjectQualityTabs', () => {
  beforeEach(() => {
    fixture.permissions = [
      PERMISSIONS.monitoring.read,
      PERMISSIONS.complexity.view,
      PERMISSIONS.discoverability.view,
    ];
    fixture.platform = { data: { complexity_enabled: true }, isLoading: false };
    fixture.discovery = { data: { available: true }, isLoading: false };
  });

  it('opens the tab named in the address', () => {
    const { tab, tabs } = renderTabs('/settings/project-quality?tab=complexity');
    expect(tab).toBe('complexity');
    expect(tabs.map(item => item.id)).toEqual(['overview', 'monitoring', 'complexity', 'discoverability']);
  });

  it('opens Overview with no tab in the address', () => {
    expect(renderTabs('/settings/project-quality').tab).toBe('overview');
  });

  it('falls back to Overview for a tab the user may not open', () => {
    fixture.permissions = [PERMISSIONS.monitoring.read];
    const { tab, asked } = renderTabs('/settings/project-quality?tab=complexity');
    expect(asked).toBe('complexity');
    expect(tab).toBe('overview');
  });

  it('drops Complexity and Discoverability while their flags are off', () => {
    fixture.platform = { data: { complexity_enabled: false }, isLoading: false };
    fixture.discovery = { data: { available: false }, isLoading: false };
    expect(renderTabs('/settings/project-quality').tabs.map(item => item.id)).toEqual([
      'overview',
      'monitoring',
    ]);
  });

  it('reports loading while a flag that decides a tab is unknown', () => {
    fixture.platform = { data: undefined, isLoading: true };
    expect(renderTabs('/settings/project-quality?tab=complexity').isLoading).toBe(true);
  });
});
