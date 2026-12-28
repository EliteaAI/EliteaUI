// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { withOfflineAccess } from '../mcpAuthFlow.helpers';
import {
  findLinkedLogin,
  findLoginForServer,
  hasLinkedMcpLogin,
  hasOwnOAuthSettings,
  hasSavedMcpLogin,
  isLoginForServer,
  nameNewLogin,
  toLoginRef,
} from '../mcpSavedLogin.helpers';

describe('#7643 saved MCP login helpers', () => {
  it('matches a login only to its own server (canonical URL)', () => {
    const credential = { data: { url: 'https://MCP.example.com/mcp/' } };
    expect(isLoginForServer(credential, 'https://mcp.example.com/mcp')).toBe(true);
    expect(isLoginForServer(credential, 'https://other.example.com/mcp')).toBe(false);
    expect(isLoginForServer(undefined, 'https://mcp.example.com/mcp')).toBe(false);
  });

  // #7917: reads carry `saved_login`, never the token
  it('treats only the server-reported saved login as a saved login', () => {
    expect(hasSavedMcpLogin({ data: { saved_login: true } })).toBe(true);
    expect(hasSavedMcpLogin({ data: { refresh_token: '*****' } })).toBe(false);
    expect(hasSavedMcpLogin({ data: {} })).toBe(false);
  });

  it.each([
    ['a title', { elitea_title: 'bot' }, true],
    ['only a uuid', { configuration_uuid: 'u1' }, true],
    ['neither', { private: false }, false],
    ['no reference', undefined, false],
  ])('sees a toolkit with %s as linked: %s', (_case, mcp_login_configuration, expected) => {
    expect(hasLinkedMcpLogin({ mcp_login_configuration })).toBe(expected);
  });

  it('asks for offline_access only where the server offers it', () => {
    expect(withOfflineAccess('read', { scopes_supported: ['read', 'offline_access'] })).toBe(
      'read offline_access',
    );
    expect(withOfflineAccess('read offline_access', { scopes_supported: ['offline_access'] })).toBe(
      'read offline_access',
    );
    expect(withOfflineAccess('read', { scopes_supported: ['read'] })).toBe('read');
    expect(withOfflineAccess('', { scopes_supported: ['offline_access'] })).toBe('offline_access');
  });
});

describe('#8126 login that Connect reuses or creates', () => {
  const URL = 'https://mcp.example.com/mcp';
  const login = (elitea_title, saved_login, url = URL) => ({ elitea_title, data: { url, saved_login } });

  it('prefers a signed-in login of this server, then any login of it', () => {
    const other = login('other', true, 'https://other.example.com/mcp');
    expect(findLoginForServer([other, login('a', false), login('b', true)], URL).elitea_title).toBe('b');
    expect(findLoginForServer([other, login('a', false)], URL).elitea_title).toBe('a');
    expect(findLoginForServer([other], URL)).toBeUndefined();
  });

  it('names a login after its server and never reuses a taken name', () => {
    const first = nameNewLogin('Epam Time', []);
    expect(first).toEqual({ label: 'Epam Time login', elitea_title: 'epam_time_login' });
    expect(nameNewLogin('Epam Time', [first])).toEqual({
      label: 'Epam Time login 2',
      elitea_title: 'epam_time_login_2',
    });
  });

  it('points at the project of the login, or the one it was made in', () => {
    const made = { elitea_title: 'a', uuid: 'u1' };
    expect(toLoginRef(made, true, 3).configuration_project_id).toBe(3);
    expect(toLoginRef({ ...made, project_id: 25 }, false, 3)).toEqual({
      private: false,
      elitea_title: 'a',
      configuration_uuid: 'u1',
      configuration_project_id: 25,
    });
  });

  it.each([
    ['nothing filled in', {}, false],
    ['a typed client', { client_id: 'c' }, true],
    ['typed scopes', { scopes: 'read' }, true],
    ['a client registered by the sign-in', { client_id: 'c', used_dcr: true }, false],
    ['scopes stored by the sign-in', { scopes: 'read', saved_login: true }, false],
  ])('own OAuth settings with %s: %s', (_case, settings, expected) => {
    expect(hasOwnOAuthSettings(settings)).toBe(expected);
  });
});

describe('#8126 login a toolkit is linked to', () => {
  const recreated = { elitea_title: 'epam', uuid: 'new' };
  const ref = (uuid, project) => ({
    private: true,
    elitea_title: 'epam',
    configuration_uuid: uuid,
    configuration_project_id: project,
  });

  it.each([
    ['the same login', ref('new', 3), recreated],
    ['a deleted login re-created under the same name', ref('old', 3), undefined],
    ["a colleague's reference, matched by name", ref('old', 99), recreated],
    ['a legacy reference without a uuid', { private: true, elitea_title: 'epam' }, recreated],
  ])('%s', (_case, loginRef, expected) => {
    expect(findLinkedLogin([recreated], loginRef, 3)).toBe(expected);
  });
});
