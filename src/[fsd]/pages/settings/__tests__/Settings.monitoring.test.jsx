// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import { PERMISSIONS } from '@/common/constants';
import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import Settings from '../Settings';

const fixture = vi.hoisted(() => ({ permissions: [] }));

vi.mock('react-redux', () => ({
  useSelector: select => select({ user: { personal_project_id: 1 } }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 5 }));
vi.mock('@/api/platformSettings', () => ({
  useGetPlatformSettingsQuery: () => ({ data: { cost_budgets_enabled: true, complexity_enabled: true } }),
}));
vi.mock('@/hooks/useCheckPermission', () => ({
  default: () => ({ checkPermission: permission => !permission || fixture.permissions.includes(permission) }),
}));
vi.mock('@/[fsd]/features/settings/lib/hooks/usePrivateProjectGuests.hooks', () => ({
  usePrivateProjectGuests: () => ({ hasGuests: false, isResolved: true }),
}));
vi.mock('@/[fsd]/features/settings', async () => ({
  SettingsDrawer: (await import('@/[fsd]/features/settings/ui/settings-drawer/SettingsDrawer')).default,
  SettingsLayoutConstants: { SETTINGS_LAYOUT: { DRAWER_WIDTH: '15rem' } },
  SettingsRedirect: () => null,
  useCapabilityDiscoverySettingsQuery: () => ({ data: undefined }),
}));

const renderSettings = (permissions, path = '/settings/project-general') => {
  fixture.permissions = permissions;
  render(
    <ThemeProvider theme={createTheme({ palette: lightPalette })}>
      <MemoryRouter initialEntries={[path]}>
        <Settings />
      </MemoryRouter>
    </ThemeProvider>,
  );
};

describe('Monitoring in Settings', () => {
  afterEach(cleanup);

  it('is one Project Quality item after Usage, not a separate Monitoring item', () => {
    renderSettings([PERMISSIONS.monitoring.read]);
    const ids = screen.getAllByTestId(/^settings-tab-/).map(node => node.dataset.testid);
    expect(ids.indexOf('settings-tab-project-quality')).toBe(ids.indexOf('settings-tab-usage') + 1);
    expect(ids).not.toContain('settings-tab-monitoring');
  });

  it('is hidden without any of the three permissions (viewers)', () => {
    renderSettings([]);
    expect(screen.queryByTestId('settings-tab-project-quality')).toBeNull();
  });

  it('is the active item on its page', () => {
    renderSettings([PERMISSIONS.monitoring.read], '/settings/project-quality?tab=monitoring');
    expect(screen.getByTestId('settings-tab-project-quality')).toHaveAttribute('aria-current', 'page');
  });

  it('keeps its item active on a Complexity detail', () => {
    renderSettings([PERMISSIONS.complexity.view], '/settings/complexity/5/4');
    expect(screen.getByTestId('settings-tab-project-quality')).toHaveAttribute('aria-current', 'page');
  });
});
