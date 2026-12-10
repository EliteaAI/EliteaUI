import { describe, expect, it } from 'vitest';

import { readSignInAuthMetadata } from '../appSignIn.helpers';

const TENANT = 'https://login.example/tenant';

// The sign-in address of the credential: the data must come from the same origin
const read = (value, discoveryEndpoint = TENANT) => readSignInAuthMetadata(value, discoveryEndpoint);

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

const withResource = value => {
  const metadata = buildMetadata();
  metadata.resource_metadata.resource = value;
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
    expect(read(buildMetadata())).toEqual(buildMetadata());
  });

  it('keeps the allowed keys only', () => {
    const result = read({
      ...buildMetadata(),
      message: 'text',
      tool_name: 'tool',
      chat_project_id: 3,
    });

    expect(result).toEqual(buildMetadata());
  });

  it('does not copy a key named __proto__', () => {
    const polluted = JSON.parse('{"__proto__":{"polluted":true},"server_url":"https://graph.example"}');

    const result = read(polluted);

    expect(result).toEqual({ server_url: 'https://graph.example' });
    expect({}.polluted).toBeUndefined();
  });

  it('does not change its input', () => {
    const input = { ...buildMetadata(), message: 'text' };
    const before = JSON.stringify(input);

    read(input);

    expect(JSON.stringify(input)).toBe(before);
  });

  it('accepts text that is not ASCII', () => {
    const input = { provided_settings: { scopes: ['Сайт İ'] } };

    expect(read(input)).toEqual(input);
  });

  it('ignores a secret name in a key that is dropped', () => {
    expect(read({ ...buildMetadata(), access_token: 'x' })).toEqual(buildMetadata());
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
    expect(read(value)).toBeNull();
  });

  it.each([
    ['server_url', { server_url: undefined }],
    [
      'resource_metadata and provided_settings',
      { resource_metadata: undefined, provided_settings: undefined },
    ],
  ])('returns null when the only allowed keys have no value: %s', (_name, input) => {
    expect(read(input)).toBeNull();
  });

  it('drops an allowed key that has no value and keeps the rest', () => {
    expect(read({ server_url: undefined, provided_settings: { scopes: ['a'] } })).toEqual({
      provided_settings: { scopes: ['a'] },
    });
  });

  it('returns null for data that cannot be serialized', () => {
    const cyclic = buildMetadata();
    cyclic.resource_metadata.self = cyclic;

    expect(read(cyclic)).toBeNull();
    expect(read(withKey('provided_settings', { count: 1n }))).toBeNull();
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
      expect(read(input)).toEqual(input);
    });

    it('returns null for one character over', () => {
      expect(sizeOf(padTo(16385))).toBe(16385);
      expect(read(padTo(16385))).toBeNull();
    });

    it('returns null for ten times the size', () => {
      expect(read(padTo(163840))).toBeNull();
    });
  });

  describe('types of the allowed keys', () => {
    it.each([
      ['server_url is not a string', withKey('server_url', 5)],
      [
        'resource_metadata_url is not a string',
        withKey('resource_metadata_url', ['https://login.example/x']),
      ],
      ['authorization_servers is a string', withKey('authorization_servers', TENANT)],
      ['authorization_servers holds a non-string', withKey('authorization_servers', [TENANT, 7])],
      ['resource_metadata is an array', withKey('resource_metadata', [])],
      ['resource_metadata is a string', withKey('resource_metadata', 'x')],
      ['provided_settings is an array', withKey('provided_settings', [])],
      ['provided_settings is null', withKey('provided_settings', null)],
    ])('returns null when %s', (_name, input) => {
      expect(read(input)).toBeNull();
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
      ['issuer', withEndpoint('issuer', 'http://login.example/tenant')],
      ['userinfo_endpoint', withEndpoint('userinfo_endpoint', 'http://login.example/userinfo')],
      ['resource in resource_metadata', withResource('http://graph.example')],
      ['a javascript URL in the resource of resource_metadata', withResource('javascript:alert(1)')],
      ['a resource that is not a string', withResource(5)],
    ])('returns null for a non-https %s', (_name, input) => {
      expect(read(input)).toBeNull();
    });

    it.each([
      ['server_url', withKey('server_url', 'https://')],
      ['an item of authorization_servers', withKey('authorization_servers', ['https://'])],
      ['an item of authorization_servers in resource_metadata', withResourceServers(['https://'])],
      ['resource_metadata_url', withKey('resource_metadata_url', 'https://')],
      ['token_endpoint', withEndpoint('token_endpoint', 'https://')],
      ['resource in resource_metadata', withResource('https://')],
    ])('returns null when %s is only the scheme', (_name, input) => {
      expect(read(input)).toBeNull();
    });

    it('accepts an absent endpoint', () => {
      const metadata = buildMetadata();
      delete metadata.resource_metadata.oauth_authorization_server.token_endpoint;

      expect(read(metadata)).toEqual(metadata);
    });

    it('accepts the scheme and the host in upper case', () => {
      const input = {
        server_url: 'HTTPS://graph.example',
        authorization_servers: ['HTTPS://LOGIN.EXAMPLE/t'],
      };

      expect(read(input)).toEqual(input);
    });
  });

  describe('origin of the credential', () => {
    it.each([
      ['an authorization server', withKey('authorization_servers', ['https://evil.example/tenant'])],
      [
        'one of two authorization servers',
        withKey('authorization_servers', [TENANT, 'https://evil.example/t']),
      ],
      ['an authorization server in resource_metadata', withResourceServers(['https://evil.example/tenant'])],
      ['resource_metadata_url', withKey('resource_metadata_url', 'https://evil.example/.well-known/x')],
      ['authorization_endpoint', withEndpoint('authorization_endpoint', 'https://evil.example/authorize')],
      ['token_endpoint', withEndpoint('token_endpoint', 'https://evil.example/token')],
      ['registration_endpoint', withEndpoint('registration_endpoint', 'https://evil.example/register')],
      ['revocation_endpoint', withEndpoint('revocation_endpoint', 'https://evil.example/revoke')],
      ['issuer', withEndpoint('issuer', 'https://evil.example/tenant')],
      ['userinfo_endpoint', withEndpoint('userinfo_endpoint', 'https://evil.example/userinfo')],
      [
        'a host that starts with the host of the credential',
        withEndpoint('token_endpoint', 'https://login.example.evil.example/t'),
      ],
      [
        'a subdomain of the host of the credential',
        withEndpoint('token_endpoint', 'https://a.login.example/t'),
      ],
      ['another port', withEndpoint('token_endpoint', 'https://login.example:8443/t')],
      [
        'a host hidden behind a user name',
        withEndpoint('token_endpoint', 'https://login.example@evil.example/t'),
      ],
    ])('returns null for %s on another origin', (_name, input) => {
      expect(read(input)).toBeNull();
    });

    it('accepts another path on the same origin', () => {
      const input = withKey('authorization_servers', ['https://login.example/another-tenant']);

      expect(read(input)).toEqual(input);
    });

    it('accepts the host of the credential in another letter case', () => {
      const input = withEndpoint('token_endpoint', 'https://LOGIN.example/t');

      expect(read(input)).toEqual(input);
    });

    it('does not pin server_url, which is the resource and not a sign-in address', () => {
      const input = withKey('server_url', 'https://other.example');

      expect(read(input)).toEqual(input);
    });

    it('accepts userinfo_endpoint on the origin of the credential', () => {
      const input = withEndpoint('userinfo_endpoint', `${TENANT}/userinfo`);

      expect(read(input)).toEqual(input);
    });

    it('accepts an issuer or a userinfo_endpoint that is null', () => {
      expect(read(withEndpoint('issuer', null))).toEqual(withEndpoint('issuer', null));
      expect(read(withEndpoint('userinfo_endpoint', null))).toEqual(withEndpoint('userinfo_endpoint', null));
    });

    it('does not pin the resource of resource_metadata, which is the resource and not a sign-in address', () => {
      const input = withResource('https://other.example');

      expect(read(input)).toEqual(input);
    });

    it('accepts resource_metadata with no resource or a null resource', () => {
      const metadata = buildMetadata();
      delete metadata.resource_metadata.resource;

      expect(read(metadata)).toEqual(metadata);
      expect(read(withResource(null))).toEqual(withResource(null));
    });

    it('accepts an endpoint that is null', () => {
      expect(read(withEndpoint('token_endpoint', null))).toEqual(withEndpoint('token_endpoint', null));
    });

    it('accepts data that holds no address', () => {
      const input = { provided_settings: { scopes: ['a'] } };

      expect(read(input)).toEqual(input);
    });

    it.each([
      ['undefined', undefined],
      ['null', null],
      ['an empty string', ''],
      ['a number', 5],
      ['a list', [TENANT]],
      ['an address that is not https', 'http://login.example/tenant'],
      ['only the scheme', 'https://'],
      ['text that is no address', 'not an address'],
    ])('returns null when the sign-in address of the credential is %s', (_name, endpoint) => {
      expect(readSignInAuthMetadata(buildMetadata(), endpoint)).toBeNull();
    });

    it('returns null when the sign-in address of the credential is left out', () => {
      expect(readSignInAuthMetadata(buildMetadata())).toBeNull();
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
      expect(read(withSecret(key, ['provided_settings']))).toBeNull();
    });

    it.each([
      'clientSecret',
      'client-secret',
      'accessToken',
      'refreshToken',
      'idToken',
      'apiKey',
      'api_key',
      'secret',
      'private_key',
      'userPassword',
    ])('returns null for the spelling %s in provided_settings', key => {
      expect(read(withSecret(key, ['provided_settings']))).toBeNull();
    });

    it.each([
      ['resource_metadata', ['resource_metadata']],
      ['the settings in resource_metadata', ['resource_metadata', 'provided_settings']],
      ['the server data in resource_metadata', ['resource_metadata', 'oauth_authorization_server']],
    ])('returns null for a secret name in %s', (_name, path) => {
      expect(read(withSecret('access_token', path))).toBeNull();
    });

    it.each(['Client_Secret', 'ACCESS_TOKEN'])('returns null for the spelling %s', key => {
      expect(read(withSecret(key, ['provided_settings']))).toBeNull();
    });

    it('returns null for a secret name inside an array item', () => {
      const metadata = buildMetadata();
      metadata.resource_metadata.provided_settings.list = [{ id_token: 'x' }];

      expect(read(metadata)).toBeNull();
    });

    it.each([
      'x-api-key',
      'my_private_key',
      'bearer_token',
      'oauth_token',
      'auth_token',
      'session_token',
      'credentials',
      'auth_tokens',
      'X-Api-Key',
    ])('returns null for the prefixed name %s in provided_settings', key => {
      expect(read(withSecret(key, ['provided_settings']))).toBeNull();
    });

    it('returns null for a prefixed secret name in the server data', () => {
      expect(
        read(withSecret('bearer_token', ['resource_metadata', 'oauth_authorization_server'])),
      ).toBeNull();
    });

    it.each([
      'token_endpoint',
      'token_endpoint_auth_methods_supported',
      'id_token_signing_alg_values_supported',
      'credential_type',
      'authorization_servers',
      'authorization_endpoint',
    ])('accepts the discovery name %s in provided_settings', key => {
      const metadata = buildMetadata();
      metadata.provided_settings[key] = 'x';

      expect(read(metadata)).toEqual(metadata);
    });

    it.each([
      ['a string', 's3cr3t'],
      ['the text true', 'true'],
      ['a number', 1],
      ['null', null],
      ['an object', { value: true }],
      ['a list', [true]],
    ])('returns null when has_mcp_client_secret is %s', (_name, value) => {
      const metadata = buildMetadata();
      metadata.provided_settings.has_mcp_client_secret = value;

      expect(read(metadata)).toBeNull();
    });

    it('accepts the flag has_mcp_client_secret set to false', () => {
      const metadata = buildMetadata();
      metadata.provided_settings.has_mcp_client_secret = false;

      expect(read(metadata)).toEqual(metadata);
    });

    it('accepts the flag has_mcp_client_secret', () => {
      expect(read(buildMetadata()).provided_settings).toEqual({
        oauth_app_id: 'app-1',
        credential_type: 'sharepoint',
        has_mcp_client_secret: true,
      });
    });

    it('accepts the names of the discovery document that hold the word token', () => {
      const metadata = buildMetadata();
      Object.assign(metadata.resource_metadata.oauth_authorization_server, {
        id_token_signing_alg_values_supported: ['RS256'],
        token_endpoint_auth_methods_supported: ['client_secret_post'],
      });

      expect(read(metadata)).toEqual(metadata);
    });
  });

  describe('depth', () => {
    // The kept object is level 1, provided_settings is level 2
    it('accepts data nested 8 levels deep', () => {
      const input = { provided_settings: chain(7) };

      expect(read(input)).toEqual(input);
    });

    it('returns null for data nested 9 levels deep', () => {
      expect(read({ provided_settings: chain(8) })).toBeNull();
    });
  });
});
