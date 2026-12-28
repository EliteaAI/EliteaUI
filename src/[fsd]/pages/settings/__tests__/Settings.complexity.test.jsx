// @vitest-environment jsdom
import { MemoryRouter, useLocation } from 'react-router-dom';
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
vi.mock('@/[fsd]/features/settings/lib/hooks/usePrivateProjectGuests.hooks', () => ({
  usePrivateProjectGuests: () => ({ hasGuests: false, isResolved: true }),
}));
vi.mock('@/[fsd]/features/settings', async () => ({
  SettingsDrawer: (await import('@/[fsd]/features/settings/ui/settings-drawer/SettingsDrawer')).default,
  SettingsLayoutConstants: { SETTINGS_LAYOUT: { DRAWER_WIDTH: '15rem' } },
  SettingsRedirect: () => null,
  useCapabilityDiscoverySettingsQuery: () => ({ data: undefined }),
}));

const LocationProbe = () => <div data-testid="pathname">{useLocation().pathname}</div>;

const renderSettings = (
  platformSettings,
  extraPermissions = [PERMISSIONS.complexity.view],
  initialPath = '/settings/project-general',
) => {
  fixture.permissions = [
    PERMISSIONS.governance.bindingsView,
    PERMISSIONS.governance.credentialsView,
    ...extraPermissions,
  ];
  fixture.platformSettings = platformSettings;
  render(
    <ThemeProvider theme={createTheme({ palette: lightPalette })}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Settings />
        <LocationProbe />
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

  it('leaves the Complexity detail when Complexity is off', () => {
    renderSettings({ cost_budgets_enabled: true }, [PERMISSIONS.complexity.view], '/settings/complexity/5/4');
    expect(screen.getByTestId('pathname')).toHaveTextContent('/settings/project-general');
  });

  it('stays on the Complexity detail when Complexity is on', () => {
    renderSettings(
      { cost_budgets_enabled: true, complexity_enabled: true },
      [PERMISSIONS.complexity.view],
      '/settings/complexity/5/4',
    );
    expect(screen.getByTestId('pathname')).toHaveTextContent('/settings/complexity/5/4');
  });

  // #7784: the viewer role lacks the permission (it still sees Analytics)
  it('is hidden from a role without the complexity permission', () => {
    renderSettings({ cost_budgets_enabled: true, complexity_enabled: true }, []);
    expect(screen.queryByText('Project Quality')).toBeNull();
  });
});
