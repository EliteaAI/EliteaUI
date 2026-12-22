// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import CapabilityDiscoverySettings from '../CapabilityDiscoverySettings';

const api = vi.hoisted(() => ({
  settings: undefined,
  save: vi.fn(),
  saving: false,
  permitted: true,
  canManageSettings: true,
  toastError: vi.fn(),
}));
vi.mock('@/[fsd]/features/settings/api', () => ({
  useCapabilityDiscoverySettingsQuery: () => ({ data: api.settings }),
  useSetCapabilityDiscoveryEnabledMutation: () => [api.save, { isLoading: api.saving }],
}));
vi.mock('react-redux', () => ({ useSelector: select => select({ settings: { project: { id: 2 } } }) }));
vi.mock('@/[fsd]/shared/lib/hooks/useSelectedProject.hooks', () => ({ useSelectedProjectId: () => 2 }));
vi.mock('@/[fsd]/features/settings/lib/hooks/useCanManageProjectSettings.hooks', () => ({
  useCanManageProjectSettings: () => ({ canManageSettings: api.canManageSettings, isLoading: false }),
}));
vi.mock('@/hooks/useCheckPermission', () => ({ default: () => ({ checkPermission: () => api.permitted }) }));
vi.mock('@/[fsd]/shared/lib/hooks/useToast.hooks', () => ({
  useToast: () => ({ toastError: api.toastError, toastInfo: vi.fn() }),
}));
vi.hoisted(() => vi.stubEnv('VITE_SERVER_URL', 'http://localhost/api/v2/'));

const theme = createTheme({ palette: lightPalette });
const renderSettings = () =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <CapabilityDiscoverySettings />
      </MemoryRouter>
    </ThemeProvider>,
  );
const projectSetting = () => screen.getByRole('switch');

beforeEach(() => {
  vi.clearAllMocks();
  api.settings = { available: true, enabled: null };
  api.saving = false;
  api.permitted = true;
  api.canManageSettings = true;
  api.save.mockReturnValue({ unwrap: () => Promise.resolve() });
});
afterEach(cleanup);

describe('capability discovery in chat setting', () => {
  it('renders the title, info icon and switch', () => {
    renderSettings();
    expect(screen.getByText('Capability discovery in chat')).toBeInTheDocument();
    expect(screen.getByTestId('capability-discovery-info-tooltip')).toBeInTheDocument();
    expect(projectSetting()).toBeInTheDocument();
  });

  it('is hidden until the settings have loaded', () => {
    api.settings = undefined;
    renderSettings();
    expect(screen.queryByTestId('capability-discovery-settings-card')).not.toBeInTheDocument();
  });

  it.each([
    { available: false, enabled: true },
    { available: false, enabled: null },
  ])('is shown off and locked when the platform turned it off (%j)', settings => {
    api.settings = settings;
    renderSettings();
    expect(screen.getByTestId('capability-discovery-platform-off-hint')).toHaveTextContent(
      'Turned off for the whole environment by platform administrators.',
    );
    expect(projectSetting().checked).toBe(false);
    expect(projectSetting()).toBeDisabled();
  });

  it('covers skills as well as agents, pipelines and toolkits, with no hint while the platform offers it', () => {
    renderSettings();
    expect(screen.getByTestId('capability-discovery-settings-card')).toHaveTextContent(
      'Let chats use every skill in this project, and let the model find and use its agents, pipelines and toolkits on its own.',
    );
    expect(screen.queryByTestId('capability-discovery-platform-off-hint')).not.toBeInTheDocument();
    expect(projectSetting()).toBeEnabled();
  });

  it.each([
    ['no stored choice', null, true],
    ['an absent choice', undefined, true],
    ['turned on', true, true],
    ['turned off', false, false],
  ])('shows %s as checked=%s', (_case, enabled, checked) => {
    api.settings = { available: true, enabled };
    renderSettings();
    expect(projectSetting().checked).toBe(checked);
  });

  it('saves false through the endpoint when the default-on switch is turned off', async () => {
    renderSettings();
    await userEvent.click(projectSetting());
    await waitFor(() => expect(api.save).toHaveBeenCalledWith({ projectId: 2, enabled: false }));
  });

  it('saves true through the endpoint when the switch is turned on', async () => {
    api.settings = { available: true, enabled: false };
    renderSettings();
    await userEvent.click(projectSetting());
    await waitFor(() => expect(api.save).toHaveBeenCalledWith({ projectId: 2, enabled: true }));
  });

  it('reports a failed save', async () => {
    api.save.mockReturnValue({
      unwrap: () => Promise.reject({ data: { error: 'managed by project admins' } }),
    });
    renderSettings();
    await userEvent.click(projectSetting());
    await waitFor(() => expect(api.toastError).toHaveBeenCalledWith('managed by project admins'));
  });

  it('links to the Discoverability page while discovery is on', () => {
    renderSettings();
    const reworkLink = screen.getByTestId('capability-discovery-rework-link');
    expect(reworkLink).toHaveTextContent('See which entities need rework');
    expect(reworkLink.getAttribute('href')).toMatch(/\/settings\/project-quality\?tab=discoverability$/);
  });

  it.each([
    ['the project turned it off', { available: true, enabled: false }],
    ['the platform turned it off', { available: false, enabled: true }],
  ])('has no Discoverability link when %s', (_case, settings) => {
    api.settings = settings;
    renderSettings();
    expect(screen.queryByTestId('capability-discovery-rework-link')).not.toBeInTheDocument();
  });

  it('is locked without update permission', () => {
    api.permitted = false;
    renderSettings();
    expect(projectSetting()).toBeDisabled();
  });

  it('is locked for someone who cannot manage project settings', () => {
    api.canManageSettings = false;
    renderSettings();
    expect(projectSetting()).toBeDisabled();
  });

  it('is locked while a save runs', () => {
    api.saving = true;
    renderSettings();
    expect(projectSetting()).toBeDisabled();
  });
});
