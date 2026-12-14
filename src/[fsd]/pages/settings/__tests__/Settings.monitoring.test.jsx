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
  useGetPlatformSettingsQuery: () => ({ data: { cost_budgets_enabled: true } }),
}));
vi.mock('@/hooks/useCheckPermission', () => ({
  default: () => ({ checkPermission: permission => !permission || fixture.permissions.includes(permission) }),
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

  it('is a project tab after Usage for those who may read it', () => {
    renderSettings([PERMISSIONS.monitoring.read]);
    const labels = screen.getAllByTestId(/^settings-tab-/).map(node => node.dataset.testid);
    expect(labels.indexOf('settings-tab-monitoring')).toBe(labels.indexOf('settings-tab-usage') + 1);
  });

  it('is hidden without the read permission (viewers)', () => {
    renderSettings([]);
    expect(screen.queryByTestId('settings-tab-monitoring')).toBeNull();
  });

  it('is the active tab on its route', () => {
    renderSettings([PERMISSIONS.monitoring.read], '/settings/monitoring');
    expect(screen.getByTestId('settings-tab-monitoring')).toHaveAttribute('aria-current', 'page');
  });
});
