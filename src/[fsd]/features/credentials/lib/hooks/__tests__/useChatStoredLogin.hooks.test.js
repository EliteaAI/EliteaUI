// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useChatStoredLogin } from '../useChatStoredLogin.hooks';

// #7917: a chat sign-in on a Dataverse credential is saved by the server; the hook only says where.
const mocks = vi.hoisted(() => ({ canManage: true, selected: 5 }));

vi.mock('react-redux', () => ({ useSelector: selector => selector({ user: { personal_project_id: 77 } }) }));
vi.mock('@/[fsd]/features/credentials/lib/helpers', async () => ({
  StoredLoginHelpers: await vi.importActual('@/[fsd]/features/credentials/lib/helpers/storedLogin.helpers'),
}));
vi.mock('@/[fsd]/features/credentials/lib/hooks', () => ({
  useCanManageTeamLogin: () => ({ canManageTeamLogin: mocks.canManage }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => mocks.selected }));

const META = { configuration_uuid: 'u-dv', configuration_project_id: 5 };
const run = (toolkitType = 'dataverse', resourceMetadata = META) =>
  renderHook(() => useChatStoredLogin({ toolkitType, resourceMetadata })).result.current;

describe('useChatStoredLogin (#7917)', () => {
  beforeEach(() => {
    mocks.canManage = true;
    mocks.selected = 5;
  });

  it('saves a Dataverse sign-in on its credential, in the credential project', () => {
    expect(run()).toEqual({
      isEnabled: true,
      projectId: 5,
      saveLogin: { configurationUuid: 'u-dv', credentialType: 'dataverse' },
    });
  });

  it('keeps a Viewer of the open project on a browser-only sign-in', () => {
    mocks.canManage = false;
    expect(run().isEnabled).toBe(false);
  });

  it('lets the server decide for a credential of another project', () => {
    mocks.canManage = false;
    expect(run('dataverse', { ...META, configuration_project_id: 8 }).isEnabled).toBe(true);
  });

  it('lets the owner save on a private credential', () => {
    mocks.canManage = false;
    expect(run('dataverse', { ...META, configuration_project_id: 77 }).isEnabled).toBe(true);
  });

  it.each(['outlook', 'teams', 'sharepoint'])('saves a %s sign-in on its credential too', toolkitType => {
    expect(run(toolkitType)).toEqual({
      isEnabled: true,
      projectId: 5,
      saveLogin: { configurationUuid: 'u-dv', credentialType: toolkitType },
    });
  });

  it('keeps a sign-in whose 401 names no credential project browser-only', () => {
    expect(run('outlook', { configuration_uuid: 'u-dv' }).isEnabled).toBe(false);
  });

  it('does nothing for other toolkits or without a credential', () => {
    expect(run('jira').isEnabled).toBe(false);
    expect(run('dataverse', {}).isEnabled).toBe(false);
  });
});
