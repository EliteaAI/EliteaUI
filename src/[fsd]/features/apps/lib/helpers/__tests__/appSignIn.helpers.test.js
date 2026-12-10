import { describe, expect, it } from 'vitest';

import { readSignInAuthMetadata } from '../appSignIn.helpers';

const TENANT = 'https://login.example/tenant';

// The shape of a real sign-in answer: the server data and the settings sit inside resource_metadata
const buildMetadata = () => ({
  server_url: 'https://graph.example',
  resource_metadata_url: `${TENANT}/v2.0/.well-known/openid-configuration`,
  authorization_servers: [TENANT],
  resource_metadata: {
    resource_name: 'SharePoint',
    resource: 'https://graph.example',
    authorization_servers: [TENANT],
    oauth_authorization_server: {
      issuer: TENANT,
      authorization_endpoint: `${TENANT}/oauth2/authorize`,
      token_endpoint: `${TENANT}/oauth2/token`,
      registration_endpoint: null,
      scopes_supported: ['offline_access', 'Sites.Read.All'],
    },
    scopes_supported: ['offline_access', 'Sites.Read.All'],
    provided_settings: { scopes: ['offline_access', 'Sites.Read.All'] },
  },
  provided_settings: { oauth_app_id: 'app-1', credential_type: 'sharepoint', has_mcp_client_secret: true },
});

const withKey = (key, value) => ({ ...buildMetadata(), [key]: value });

const withEndpoint = (key, value) => {
  const metadata = buildMetadata();
  metadata.resource_metadata.oauth_authorization_server[key] = value;
  return metadata;
};

const withResourceServers = list => {
  const metadata = buildMetadata();
  metadata.resource_metadata.authorization_servers = list;
  return metadata;
};

const withSecret = (key, path) => {
  const metadata = buildMetadata();
  path.reduce((node, step) => node[step], metadata)[key] = 'x';
  return metadata;
};

// An object chain with the given number of levels; the first level counts as 1
const chain = levels => (levels <= 1 ? {} : { next: chain(levels - 1) });

describe('readSignInAuthMetadata', () => {
  it('returns the data of a real sign-in answer unchanged', () => {
    expect(readSignInAuthMetadata(buildMetadata())).toEqual(buildMetadata());
  });

  it('keeps the allowed keys only', () => {
    const result = readSignInAuthMetadata({
      ...buildMetadata(),
      message: 'text',
      tool_name: 'tool',
      chat_project_id: 3,
    });

    expect(result).toEqual(buildMetadata());
  });

  it('does not copy a key named __proto__', () => {
    const polluted = JSON.parse('{"__proto__":{"polluted":true},"server_url":"https://graph.example"}');

    const result = readSignInAuthMetadata(polluted);

    expect(result).toEqual({ server_url: 'https://graph.example' });
    expect({}.polluted).toBeUndefined();
  });

  it('does not change its input', () => {
    const input = { ...buildMetadata(), message: 'text' };
    const before = JSON.stringify(input);

    readSignInAuthMetadata(input);

    expect(JSON.stringify(input)).toBe(before);
  });

  it('accepts text that is not ASCII', () => {
    const input = { provided_settings: { scopes: ['Сайт İ'] } };

    expect(readSignInAuthMetadata(input)).toEqual(input);
  });

  it('ignores a secret name in a key that is dropped', () => {
    expect(readSignInAuthMetadata({ ...buildMetadata(), access_token: 'x' })).toEqual(buildMetadata());
  });

  it.each([
    ['undefined', undefined],
    ['null', null],
    ['an array', [buildMetadata()]],
    ['a string', 'text'],
    ['a number', 5],
    ['a boolean', true],
    ['an empty object', {}],
    ['an object with no allowed key', { message: 'text', tool_name: 'tool' }],
    ['an object with another prototype', new Map([['server_url', 'https://graph.example']])],
  ])('returns null for %s', (_name, value) => {
    expect(readSignInAuthMetadata(value)).toBeNull();
  });

  it('returns null for data that cannot be serialized', () => {
    const cyclic = buildMetadata();
    cyclic.resource_metadata.self = cyclic;

    expect(readSignInAuthMetadata(cyclic)).toBeNull();
    expect(readSignInAuthMetadata(withKey('provided_settings', { count: 1n }))).toBeNull();
  });

  describe('size', () => {
    const sizeOf = value => JSON.stringify(value).length;
    const padTo = length => {
      const emptySize = sizeOf({ provided_settings: { note: '' } });
      return { provided_settings: { note: 'a'.repeat(length - emptySize) } };
    };

    it('accepts the largest size', () => {
      const input = padTo(16384);

      expect(sizeOf(input)).toBe(16384);
      expect(readSignInAuthMetadata(input)).toEqual(input);
    });

    it('returns null for one character over', () => {
      expect(sizeOf(padTo(16385))).toBe(16385);
      expect(readSignInAuthMetadata(padTo(16385))).toBeNull();
    });

    it('returns null for ten times the size', () => {
      expect(readSignInAuthMetadata(padTo(163840))).toBeNull();
    });
  });

  describe('types of the allowed keys', () => {
    it.each([
      ['server_url is not a string', withKey('server_url', 5)],
      ['resource_metadata_url is not a string', withKey('resource_metadata_url', ['https://a.example'])],
      ['authorization_servers is a string', withKey('authorization_servers', TENANT)],
      ['authorization_servers holds a non-string', withKey('authorization_servers', [TENANT, 7])],
      ['resource_metadata is an array', withKey('resource_metadata', [])],
      ['resource_metadata is a string', withKey('resource_metadata', 'x')],
      ['provided_settings is an array', withKey('provided_settings', [])],
      ['provided_settings is null', withKey('provided_settings', null)],
    ])('returns null when %s', (_name, input) => {
      expect(readSignInAuthMetadata(input)).toBeNull();
    });
  });

  describe('https only', () => {
    it.each([
      ['server_url', withKey('server_url', 'http://graph.example')],
      ['resource_metadata_url', withKey('resource_metadata_url', 'http://login.example/x')],
      ['authorization_servers', withKey('authorization_servers', ['http://login.example/tenant'])],
      ['authorization_servers in resource_metadata', withResourceServers(['http://login.example/tenant'])],
      ['a javascript URL in server_url', withKey('server_url', 'javascript:alert(1)')],
      ['a relative server_url', withKey('server_url', '/relative')],
      ['authorization_endpoint', withEndpoint('authorization_endpoint', 'http://login.example/a')],
      ['token_endpoint', withEndpoint('token_endpoint', 'http://login.example/t')],
      ['registration_endpoint', withEndpoint('registration_endpoint', 'http://login.example/r')],
      ['a token_endpoint that is not a string', withEndpoint('token_endpoint', 5)],
    ])('returns null for a non-https %s', (_name, input) => {
      expect(readSignInAuthMetadata(input)).toBeNull();
    });

    it('accepts an absent endpoint', () => {
      const metadata = buildMetadata();
      delete metadata.resource_metadata.oauth_authorization_server.token_endpoint;

      expect(readSignInAuthMetadata(metadata)).toEqual(metadata);
    });

    it('accepts the scheme in upper case', () => {
      const input = { server_url: 'HTTPS://graph.example' };

      expect(readSignInAuthMetadata(input)).toEqual(input);
    });
  });

  describe('secret names', () => {
    it.each([
      'access_token',
      'refresh_token',
      'id_token',
      'token',
      'authorization',
      'client_secret',
      'mcp_client_secret',
      'mcp_tokens',
      'password',
    ])('returns null when %s sits in provided_settings', key => {
      expect(readSignInAuthMetadata(withSecret(key, ['provided_settings']))).toBeNull();
    });

    it.each([
      ['resource_metadata', ['resource_metadata']],
      ['the settings in resource_metadata', ['resource_metadata', 'provided_settings']],
      ['the server data in resource_metadata', ['resource_metadata', 'oauth_authorization_server']],
    ])('returns null for a secret name in %s', (_name, path) => {
      expect(readSignInAuthMetadata(withSecret('access_token', path))).toBeNull();
    });

    it.each(['Client_Secret', 'ACCESS_TOKEN'])('returns null for the spelling %s', key => {
      expect(readSignInAuthMetadata(withSecret(key, ['provided_settings']))).toBeNull();
    });

    it('returns null for a secret name inside an array item', () => {
      const metadata = buildMetadata();
      metadata.resource_metadata.provided_settings.list = [{ id_token: 'x' }];

      expect(readSignInAuthMetadata(metadata)).toBeNull();
    });

    it('accepts the flag has_mcp_client_secret', () => {
      expect(readSignInAuthMetadata(buildMetadata()).provided_settings).toEqual({
        oauth_app_id: 'app-1',
        credential_type: 'sharepoint',
        has_mcp_client_secret: true,
      });
    });
  });

  describe('depth', () => {
    // The kept object is level 1, provided_settings is level 2
    it('accepts data nested 8 levels deep', () => {
      const input = { provided_settings: chain(7) };

      expect(readSignInAuthMetadata(input)).toEqual(input);
    });

    it('returns null for data nested 9 levels deep', () => {
      expect(readSignInAuthMetadata({ provided_settings: chain(8) })).toBeNull();
    });
  });
});
