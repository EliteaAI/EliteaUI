// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useParticipantStoredLogin } from '../useParticipantStoredLogin.hooks';

// #7494: the chat panel asks about the toolkit itself, or about every toolkit an agent or pipeline uses
const mocks = vi.hoisted(() => ({ received: null, loggedOut: undefined, items: [], dispatch: vi.fn() }));

vi.mock('react-redux', () => ({ useDispatch: () => mocks.dispatch }));
vi.mock('@/api/eliteaApi', () => ({
  eliteaApi: { util: { invalidateTags: tags => ({ type: 'invalidate', tags }) } },
}));
vi.mock('@/api/toolkits', () => ({ TAG_TYPE_DETAILS_TOOLKITS: 'DETAILS_TOOLKITS' }));
vi.mock('@/[fsd]/features/credentials/lib/helpers', async () => ({
  StoredLoginHelpers: await vi.importActual('@/[fsd]/features/credentials/lib/helpers/storedLogin.helpers'),
}));
vi.mock('@/[fsd]/features/credentials/lib/hooks', () => ({
  useStoredLoginState: options => {
    mocks.received = options;
    return { items: mocks.items, firstLoggedOut: mocks.loggedOut };
  },
}));

const OUTLOOK_REF = { elitea_title: 'mail', private: false };

describe('useParticipantStoredLogin', () => {
  beforeEach(() => {
    mocks.received = null;
    mocks.loggedOut = undefined;
    mocks.items = [];
    mocks.dispatch.mockClear();
  });

  it('asks about the credential of an Outlook toolkit participant', () => {
    renderHook(() =>
      useParticipantStoredLogin({
        type: 'toolkit',
        participant: { entity_settings: { toolkit_type: 'outlook' } },
        originalDetails: { settings: { outlook_configuration: OUTLOOK_REF } },
        entity_meta: { project_id: 5 },
      }),
    );

    expect(mocks.received).toEqual({
      entries: [{ toolkitType: 'outlook', credentialRef: OUTLOOK_REF }],
      projectId: 5,
    });
  });

  it('asks about every Microsoft toolkit of an agent and ignores the others', () => {
    renderHook(() =>
      useParticipantStoredLogin({
        type: 'application',
        participant: { entity_settings: {} },
        originalDetails: {
          version_details: {
            tools: [
              { type: 'teams', settings: { teams_configuration: { elitea_title: 'teams' } } },
              { type: 'jira', settings: { jira_configuration: { elitea_title: 'jira' } } },
              { type: 'dataverse', settings: {} },
            ],
          },
        },
        entity_meta: { project_id: 5 },
      }),
    );

    expect(mocks.received.entries).toEqual([
      { toolkitType: 'teams', credentialRef: { elitea_title: 'teams' } },
    ]);
  });

  it('shows the connection next to a SharePoint toolkit participant, and not for an agent', () => {
    mocks.items = [{ toolkitType: 'sharepoint', isApplicable: true, isConnected: true }];
    const toolkit = renderHook(() =>
      useParticipantStoredLogin({
        type: 'toolkit',
        participant: { entity_settings: { toolkit_type: 'sharepoint' } },
        originalDetails: { settings: { sharepoint_configuration: { elitea_title: 'site' } } },
        entity_meta: { project_id: 5 },
      }),
    ).result.current;
    expect(toolkit.storedLoginConnection).toEqual({ isConnected: true });

    const agent = renderHook(() =>
      useParticipantStoredLogin({
        type: 'application',
        participant: { entity_settings: {} },
        originalDetails: {},
        entity_meta: { project_id: 5 },
      }),
    ).result.current;
    expect(agent.storedLoginConnection).toBeNull();
  });

  it('names the first logged out toolkit for the warning', () => {
    mocks.loggedOut = { toolkitType: 'teams', label: 'MS Teams', credentialRef: { elitea_title: 'teams' } };

    const { result } = renderHook(() =>
      useParticipantStoredLogin({
        type: 'application',
        participant: { entity_settings: {} },
        originalDetails: {},
        entity_meta: { project_id: 5 },
      }),
    );

    expect(result.current.storedLoginLoggedOut).toEqual({
      toolkitType: 'teams',
      label: 'MS Teams',
      credentialRef: { elitea_title: 'teams' },
    });
  });
  const agent = extra => ({
    type: 'application',
    participant: { entity_settings: { version_id: 9 } },
    originalDetails: {
      version_details: {
        tools: [{ type: 'outlook', settings: { outlook_configuration: OUTLOOK_REF } }],
      },
    },
    entity_meta: { id: 3, project_id: 5 },
    ...extra,
  });

  it('marks the credential validation rejected a login of as expired, so it is not connected', () => {
    renderHook(() =>
      useParticipantStoredLogin(
        agent({ authorizationErrors: [{ configuration_title: 'mail', configuration_type: 'outlook' }] }),
      ),
    );

    expect(mocks.received.entries).toEqual([
      { toolkitType: 'outlook', credentialRef: OUTLOOK_REF, loginExpired: true },
    ]);
  });

  it('leaves a credential validation did not reject, or one of another title, as it is', () => {
    renderHook(() =>
      useParticipantStoredLogin(
        agent({ authorizationErrors: [{ configuration_title: 'other', configuration_type: 'outlook' }] }),
      ),
    );

    expect(mocks.received.entries).toEqual([
      { toolkitType: 'outlook', credentialRef: OUTLOOK_REF, loginExpired: false },
    ]);
  });

  it('runs the validation of an agent again through its validation tag', () => {
    const { result } = renderHook(() => useParticipantStoredLogin(agent()));

    result.current.revalidate();

    expect(mocks.dispatch).toHaveBeenCalledWith({
      type: 'invalidate',
      tags: [{ type: 'ApplicationValidation', id: '5-3-9' }],
    });
  });

  it('runs the validation of a toolkit again through its toolkit tag', () => {
    const { result } = renderHook(() =>
      useParticipantStoredLogin({
        type: 'toolkit',
        participant: { entity_settings: { toolkit_type: 'outlook' } },
        originalDetails: { settings: { outlook_configuration: OUTLOOK_REF } },
        entity_meta: { id: 12, project_id: 5 },
      }),
    );

    result.current.revalidate();

    expect(mocks.dispatch).toHaveBeenCalledWith({
      type: 'invalidate',
      tags: [{ type: 'DETAILS_TOOLKITS', id: 12 }],
    });
  });
});
