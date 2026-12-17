// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useStoredLoginState } from '../useStoredLoginState.hooks';

// #7494: "connected" is the toolkit page's rule, so the agent card and the chat panel agree with it
const mocks = vi.hoisted(() => ({ lists: {}, lookups: [] }));

vi.mock('@/[fsd]/features/credentials/lib/helpers', async () => ({
  StoredLoginHelpers: await vi.importActual('@/[fsd]/features/credentials/lib/helpers/storedLogin.helpers'),
}));
vi.mock('react-redux', () => ({
  useSelector: selector => selector({ user: { personal_project_id: 77 } }),
}));
// the lookup is by exact title: the credentials a mock list holds are found by their title, as the server does
vi.mock('../useStoredLoginCredentials.hooks.js', () => ({
  getStoredLoginLookupKey: ({ projectId, type, title }) => `${projectId}:${type}:${title}`,
  useStoredLoginCredentials: lookups => {
    mocks.lookups = lookups;
    return Object.fromEntries(
      lookups.map(({ projectId, type, title }) => [
        `${projectId}:${type}:${title}`,
        (mocks.lists[`${projectId}:${type}`] ?? []).find(item => item.elitea_title === title),
      ]),
    );
  },
}));
const ENDPOINT = 'https://login.microsoftonline.com/t';
const outlook = (data = {}, extra = {}) => ({
  uuid: 'u1',
  elitea_title: 'mail',
  type: 'outlook',
  data: { oauth_discovery_endpoint: ENDPOINT, ...data },
  ...extra,
});
const entry = (toolkitType, extra = {}) => ({
  toolkitType,
  credentialRef: { elitea_title: toolkitType === 'outlook' ? 'mail' : 'crm', private: false },
  ...extra,
});

const run = entries => renderHook(() => useStoredLoginState({ entries, projectId: 5 })).result.current;

describe('useStoredLoginState (#7494)', () => {
  beforeEach(() => {
    mocks.lists = {};
  });

  it('reports an Outlook credential without any login as logged out', () => {
    mocks.lists['5:outlook'] = [outlook()];

    const { items, firstLoggedOut } = run([entry('outlook')]);

    expect(items[0]).toMatchObject({ isApplicable: true, isConnected: false, label: 'Outlook' });
    expect(firstLoggedOut?.toolkitType).toBe('outlook');
  });

  it('is connected by a saved login, unless validation rejected it', () => {
    mocks.lists['5:outlook'] = [outlook({ saved_login: true })];

    expect(run([entry('outlook')]).items[0].isConnected).toBe(true);
    expect(run([entry('outlook', { loginExpired: true })]).items[0].isConnected).toBe(false);
  });

  it('does not count a login kept only in the browser: the card offers the login that saves it', () => {
    mocks.lists['5:outlook'] = [outlook()];

    expect(run([entry('outlook')]).items[0]).toMatchObject({ isApplicable: true, isConnected: false });
  });

  it('treats SharePoint like the others: delegated needs a saved login, app-only does not', () => {
    mocks.lists['5:sharepoint'] = [
      { uuid: 's1', elitea_title: 'site', data: { oauth_discovery_endpoint: ENDPOINT } },
    ];
    const spEntry = { toolkitType: 'sharepoint', credentialRef: { elitea_title: 'site', private: false } };

    expect(run([spEntry]).firstLoggedOut).toMatchObject({ toolkitType: 'sharepoint', label: 'SharePoint' });

    mocks.lists['5:sharepoint'] = [
      { uuid: 's1', elitea_title: 'site', data: { oauth_discovery_endpoint: ENDPOINT, saved_login: true } },
    ];
    expect(run([spEntry]).items[0].isConnected).toBe(true);

    mocks.lists['5:sharepoint'] = [{ uuid: 's1', elitea_title: 'site', data: { site_url: 'https://x' } }];
    expect(run([spEntry]).firstLoggedOut).toBeUndefined();
  });

  it('skips an app-only credential and a private credential looked up in the personal project', () => {
    mocks.lists['5:outlook'] = [outlook({ oauth_discovery_endpoint: '' })];
    expect(run([entry('outlook')]).firstLoggedOut).toBeUndefined();

    mocks.lists['77:outlook'] = [outlook()];
    const privateEntry = { toolkitType: 'outlook', credentialRef: { elitea_title: 'mail', private: true } };
    expect(run([privateEntry]).firstLoggedOut?.toolkitType).toBe('outlook');
  });

  it('asks for each credential by its exact title, in the project or the personal project', () => {
    mocks.lists['5:outlook'] = [outlook()];

    run([
      entry('outlook'),
      { toolkitType: 'teams', credentialRef: { elitea_title: 'chat', private: true } },
      { toolkitType: 'dataverse', credentialRef: { private: false } },
    ]);

    expect(mocks.lookups).toEqual([
      { projectId: 5, type: 'outlook', title: 'mail' },
      { projectId: 77, type: 'teams', title: 'chat' },
    ]);
  });

  it('finds a credential however many others the project holds', () => {
    mocks.lists['5:outlook'] = [
      ...Array.from({ length: 40 }, (_, i) => outlook({}, { elitea_title: `m${i}` })),
      outlook(),
    ];

    expect(run([entry('outlook')]).items[0]).toMatchObject({ isApplicable: true, isConnected: false });
  });
});
