// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import { PERMISSIONS } from '@/common/constants';
import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import Settings from '../Settings';

const fixture = vi.hoisted(() => ({ permissions: [], capabilityDiscoverySettings: undefined }));

vi.mock('react-redux', () => ({
  useSelector: select => select({ user: { personal_project_id: 1 } }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 5 }));
vi.mock('@/api/platformSettings', () => ({
  useGetPlatformSettingsQuery: () => ({ data: { complexity_enabled: true } }),
}));
vi.mock('@/hooks/useCheckPermission', () => ({
  default: () => ({ checkPermission: permission => !permission || fixture.permissions.includes(permission) }),
}));
vi.mock('@/[fsd]/features/settings', async () => ({
  SettingsDrawer: (await import('@/[fsd]/features/settings/ui/settings-drawer/SettingsDrawer')).default,
  SettingsLayoutConstants: { SETTINGS_LAYOUT: { DRAWER_WIDTH: '15rem' } },
  SettingsRedirect: () => null,
  useCapabilityDiscoverySettingsQuery: () => ({ data: fixture.capabilityDiscoverySettings }),
}));

const LIST_AGENTS = 'models.applications.applications.list';

const renderSettings = (capabilityDiscoverySettings, permissions = [LIST_AGENTS]) => {
  fixture.permissions = [PERMISSIONS.complexity.view, ...permissions];
  fixture.capabilityDiscoverySettings = capabilityDiscoverySettings;
  render(
    <ThemeProvider theme={createTheme({ palette: lightPalette })}>
      <MemoryRouter initialEntries={['/settings/project-general']}>
        <Settings />
      </MemoryRouter>
    </ThemeProvider>,
  );
};

const tabLabels = () => screen.getAllByText(/./, { selector: 'span' }).map(node => node.textContent);

describe('Discoverability in Settings (EL-6746)', () => {
  afterEach(cleanup);

  it('shows right after Complexity while the platform offers capability discovery', () => {
    renderSettings({ available: true, enabled: true });

    const labels = tabLabels();
    expect(labels).toContain('Discoverability');
    expect(labels.indexOf('Discoverability')).toBe(labels.indexOf('Complexity') + 1);
  });

  it('shows while the project has discovery turned off, where the page explains it', () => {
    renderSettings({ available: true, enabled: false });
    expect(screen.getByText('Discoverability')).toBeInTheDocument();
  });

  it.each([
    ['the platform turned capability discovery off', { available: false, enabled: true }],
    ['the settings have not loaded', undefined],
  ])('is hidden when %s', (_case, capabilityDiscoverySettings) => {
    renderSettings(capabilityDiscoverySettings);
    expect(screen.queryByText('Discoverability')).toBeNull();
    expect(screen.getByText('Complexity')).toBeInTheDocument();
  });

  it('is hidden from a role that cannot list agents', () => {
    renderSettings({ available: true, enabled: true }, []);
    expect(screen.queryByText('Discoverability')).toBeNull();
  });
});
