// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import { PERMISSIONS } from '@/common/constants';
import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import Settings from '../Settings';

const fixture = vi.hoisted(() => ({
  permissions: [],
  capabilityDiscoverySettings: undefined,
  complexityEnabled: true,
}));

vi.mock('react-redux', () => ({
  useSelector: select => select({ user: { personal_project_id: 1 } }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 5 }));
vi.mock('@/api/platformSettings', () => ({
  useGetPlatformSettingsQuery: () => ({ data: { complexity_enabled: fixture.complexityEnabled } }),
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
  useCapabilityDiscoverySettingsQuery: () => ({ data: fixture.capabilityDiscoverySettings }),
}));

const LIST_AGENTS = 'models.applications.applications.list';

const renderSettings = (
  capabilityDiscoverySettings,
  { permissions = [PERMISSIONS.complexity.view, LIST_AGENTS], complexityEnabled = true } = {},
) => {
  fixture.permissions = permissions;
  fixture.capabilityDiscoverySettings = capabilityDiscoverySettings;
  fixture.complexityEnabled = complexityEnabled;
  render(
    <ThemeProvider theme={createTheme({ palette: lightPalette })}>
      <MemoryRouter initialEntries={['/settings/project-general']}>
        <Settings />
      </MemoryRouter>
    </ThemeProvider>,
  );
};

describe('Discoverability in Settings (EL-6746)', () => {
  afterEach(cleanup);

  it('is one Project Quality item, not a separate Discoverability item', () => {
    renderSettings({ available: true, enabled: true });
    expect(screen.getByText('Project Quality')).toBeInTheDocument();
    expect(screen.queryByText('Discoverability')).toBeNull();
  });

  it('shows while the project has discovery turned off, where the tab explains it', () => {
    renderSettings({ available: true, enabled: false });
    expect(screen.getByText('Project Quality')).toBeInTheDocument();
  });

  // Discoverability alone keeps the item only while the platform offers it
  it.each([
    ['the platform turned capability discovery off', { available: false, enabled: true }, false],
    ['the settings have not loaded', undefined, false],
    ['the platform offers capability discovery', { available: true, enabled: true }, true],
  ])('with only the Discoverability permission: when %s the item shows: %s', (_case, settings, shows) => {
    renderSettings(settings, { permissions: [PERMISSIONS.discoverability.view], complexityEnabled: false });
    expect(screen.queryByText('Project Quality') !== null).toBe(shows);
  });

  it('is hidden from a role without any of the three permissions', () => {
    renderSettings({ available: true, enabled: true }, { permissions: [] });
    expect(screen.queryByText('Project Quality')).toBeNull();
  });
});
