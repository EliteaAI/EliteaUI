// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

import DiscoverySwitch from '../components/DiscoverySwitch';

const api = vi.hoisted(() => ({
  toolkitState: undefined,
  versionState: undefined,
  toolkitQuery: undefined,
  versionQuery: undefined,
  saveToolkit: vi.fn(),
  saveVersion: vi.fn(),
  toastError: vi.fn(),
}));
vi.mock('@/[fsd]/features/settings/api/discoveryCheckApi', () => ({
  useToolkitDiscoverySwitchQuery: (queryArgs, queryOptions) => {
    api.toolkitQuery = { queryArgs, queryOptions };
    return { currentData: queryOptions.skip ? undefined : api.toolkitState };
  },
  useVersionDiscoverySwitchQuery: (queryArgs, queryOptions) => {
    api.versionQuery = { queryArgs, queryOptions };
    return { currentData: queryOptions.skip ? undefined : api.versionState };
  },
  useSetToolkitDiscoverySwitchMutation: () => [api.saveToolkit, { isLoading: false }],
  useSetVersionDiscoverySwitchMutation: () => [api.saveVersion, { isLoading: false }],
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useToast: () => ({ toastError: api.toastError }) }));
const theme = createTheme({ palette: { ...lightPalette, diff: { added: '#0f0', removed: '#f00' } } });

const renderSwitch = props =>
  render(
    <ThemeProvider theme={theme}>
      <DiscoverySwitch
        projectId={2}
        {...props}
      />
    </ThemeProvider>,
  );

const saved = () => ({ unwrap: () => Promise.resolve({}) });
const refused = message => ({ unwrap: () => Promise.reject({ data: { error: message } }) });
const switchInput = () => screen.getByRole('switch');

describe('auto-discovery switch', () => {
  beforeEach(() => {
    api.toolkitState = undefined;
    api.versionState = undefined;
    api.saveToolkit.mockReset().mockReturnValue(saved());
    api.saveVersion.mockReset().mockReturnValue(saved());
    api.toastError.mockReset();
  });
  afterEach(cleanup);

  it('shows a toolkit that is not turned off as on, and turns it off', () => {
    api.toolkitState = { discovery_off: false, frozen: false };
    renderSwitch({ toolkitId: 36 });

    expect(api.toolkitQuery.queryArgs).toEqual({ projectId: 2, toolkitId: 36 });
    expect(api.versionQuery.queryOptions.skip).toBe(true);
    expect(switchInput()).toBeChecked();
    fireEvent.click(switchInput());
    expect(api.saveToolkit).toHaveBeenCalledWith({ projectId: 2, toolkitId: 36, off: true });
    expect(api.saveVersion).not.toHaveBeenCalled();
  });

  it('shows a version that is turned off as off, and turns it on', () => {
    api.versionState = { discovery_off: true, frozen: false };
    renderSwitch({ applicationId: 7, versionId: 70 });

    expect(api.versionQuery.queryArgs).toEqual({ projectId: 2, applicationId: 7, versionId: 70 });
    expect(api.toolkitQuery.queryOptions.skip).toBe(true);
    expect(switchInput()).not.toBeChecked();
    fireEvent.click(switchInput());
    expect(api.saveVersion).toHaveBeenCalledWith({
      projectId: 2,
      applicationId: 7,
      versionId: 70,
      off: false,
    });
    expect(api.saveToolkit).not.toHaveBeenCalled();
  });

  it('cannot be changed on a published version', () => {
    api.versionState = { discovery_off: true, frozen: true };
    renderSwitch({ applicationId: 7, versionId: 70 });

    expect(switchInput()).toBeDisabled();
  });

  it('cannot be changed where the editor is read-only', () => {
    api.toolkitState = { discovery_off: false, frozen: false };
    renderSwitch({ toolkitId: 36, disabled: true });

    expect(switchInput()).toBeDisabled();
  });

  it('shows nothing until the state is known', () => {
    renderSwitch({ applicationId: 7, versionId: 70 });

    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('does not ask for the state of an agent with no saved version', () => {
    renderSwitch({ applicationId: 7 });

    expect(api.versionQuery.queryOptions.skip).toBe(true);
  });

  it('is read-only in a list row of a published version', () => {
    renderSwitch({ applicationId: 7, versionId: 70, listedState: { discovery_off: false, frozen: true } });

    expect(switchInput()).toBeDisabled();
    expect(api.versionQuery.queryOptions.skip).toBe(true);
  });

  it('uses the state a list row already has, without asking again', () => {
    renderSwitch({ applicationId: 7, versionId: 70, listedState: { discovery_off: true } });

    expect(api.versionQuery.queryOptions.skip).toBe(true);
    expect(api.toolkitQuery.queryOptions.skip).toBe(true);
    expect(switchInput()).not.toBeChecked();
    expect(screen.queryByText('Auto-discovery')).not.toBeInTheDocument();
  });

  it('reads the state again each time an editor shows it, so a version unpublished meanwhile is no longer frozen', () => {
    api.versionState = { discovery_off: false, frozen: false };
    renderSwitch({ applicationId: 7, versionId: 70 });

    expect(api.versionQuery.queryOptions.refetchOnMountOrArgChange).toBe(true);
  });

  it('labels itself in an editor', () => {
    api.toolkitState = { discovery_off: false, frozen: false };
    renderSwitch({ toolkitId: 36 });

    expect(screen.getByText('Auto-discovery')).toBeInTheDocument();
  });

  it('says why a change was refused', async () => {
    api.versionState = { discovery_off: false, frozen: false };
    api.saveVersion.mockReturnValue(refused('Version 70 is published and can not be changed'));
    renderSwitch({ applicationId: 7, versionId: 70 });

    fireEvent.click(switchInput());
    await waitFor(() =>
      expect(api.toastError).toHaveBeenCalledWith('Version 70 is published and can not be changed'),
    );
  });
});
