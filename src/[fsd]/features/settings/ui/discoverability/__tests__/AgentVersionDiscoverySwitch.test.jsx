// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import AgentVersionDiscoverySwitch from '../components/AgentVersionDiscoverySwitch';

const editor = vi.hoisted(() => ({ viewMode: 'owner', permissions: [] }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useViewMode: () => editor.viewMode }));
vi.mock('@/hooks/useCheckPermission', () => ({
  default: () => ({ checkPermission: permission => editor.permissions.includes(permission) }),
}));
vi.mock('@/common/constants', () => ({
  PERMISSIONS: { versions: { update: 'models.applications.version.update' } },
  ViewMode: { Owner: 'owner', Public: 'public' },
}));
vi.mock('../components/DiscoverySwitch', () => ({
  default: props => (
    <div
      data-testid="discovery-switch"
      data-project-id={props.projectId}
      data-application-id={props.applicationId}
      data-version-id={props.versionId}
      data-disabled={String(props.disabled)}
    />
  ),
}));

const renderSwitch = () =>
  render(
    <AgentVersionDiscoverySwitch
      projectId={2}
      applicationId={7}
      versionId={70}
    />,
  );

describe('auto-discovery switch in the agent editor', () => {
  beforeEach(() => {
    editor.viewMode = 'owner';
    editor.permissions = ['models.applications.version.update'];
  });
  afterEach(cleanup);

  it('lets someone who may update versions change the switch of their own agent', () => {
    renderSwitch();

    expect(screen.getByTestId('discovery-switch').dataset).toMatchObject({
      projectId: '2',
      applicationId: '7',
      versionId: '70',
      disabled: 'false',
    });
  });

  it('is read-only for someone who may not update versions', () => {
    editor.permissions = ['models.applications.application.update'];
    renderSwitch();

    expect(screen.getByTestId('discovery-switch').dataset.disabled).toBe('true');
  });

  it('is not shown for a published agent opened from the public project', () => {
    editor.viewMode = 'public';
    renderSwitch();

    expect(screen.queryByTestId('discovery-switch')).not.toBeInTheDocument();
  });
});
