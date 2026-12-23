// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { withOfflineAccess } from '../mcpAuthFlow.helpers';
import { hasLinkedMcpLogin, hasSavedMcpLogin, isLoginForServer } from '../mcpSavedLogin.helpers';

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
