// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import { PERMISSIONS } from '@/common/constants';
import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import Settings from '../Settings';

const fixture = vi.hoisted(() => ({ permissions: [], platformSettings: {} }));

vi.mock('react-redux', () => ({
  useSelector: select => select({ user: { personal_project_id: 1 } }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 5 }));
vi.mock('@/api/platformSettings', () => ({
  useGetPlatformSettingsQuery: () => ({ data: fixture.platformSettings }),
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

const renderSettings = (platformSettings, extraPermissions = [PERMISSIONS.complexity.view]) => {
  fixture.permissions = [
    PERMISSIONS.governance.bindingsView,
    PERMISSIONS.governance.credentialsView,
    ...extraPermissions,
  ];
  fixture.platformSettings = platformSettings;
  render(
    <ThemeProvider theme={createTheme({ palette: lightPalette })}>
      <MemoryRouter initialEntries={['/settings/project-general']}>
        <Settings />
      </MemoryRouter>
    </ThemeProvider>,
  );
};

describe('Complexity in Settings (EL-7556)', () => {
  afterEach(cleanup);

  it('shows no Project Quality item while Complexity is off and no other tab may open', () => {
    renderSettings({ cost_budgets_enabled: true });
    expect(screen.queryByText('Project Quality')).toBeNull();
  });

  it('shows Project Quality next to Usage when Complexity is on', () => {
    renderSettings({ cost_budgets_enabled: true, complexity_enabled: true });
    expect(screen.getByText('Project Quality')).toBeInTheDocument();
    expect(screen.queryByText('Complexity')).toBeNull();
  });

  // #7784: the viewer role lacks the permission (it still sees Analytics)
  it('is hidden from a role without the complexity permission', () => {
    renderSettings({ cost_budgets_enabled: true, complexity_enabled: true }, []);
    expect(screen.queryByText('Project Quality')).toBeNull();
  });
});
