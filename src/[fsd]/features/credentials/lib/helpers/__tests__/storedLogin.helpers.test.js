import { describe, expect, it } from 'vitest';

import {
  appsForBaseUrl,
  buildAppSignInOptions,
  buildAppSignInPrompt,
  buildSaveLogin,
  getCardStoredLoginConfig,
  getCredentialAuthority,
  getCredentialFormLoginConfig,
  getLockedLoginHint,
  getSavedLoginAccount,
  getSignInButtonLabel,
  getSignInStatusText,
  getStoredLoginConfig,
  hasSavedLogin,
  isLoginExpired,
  isPatCapableType,
  isSavedLoginExpired,
  isStoredLoginCredential,
} from '../storedLogin.helpers';

describe('storedLogin helpers', () => {
  it('knows the toolkit types whose Microsoft login the server keeps', () => {
    expect(getStoredLoginConfig('dataverse')).toMatchObject({
      settingsKey: 'dataverse_configuration',
    });
    expect(getStoredLoginConfig('outlook')).toMatchObject({
      settingsKey: 'outlook_configuration',
    });
    expect(getStoredLoginConfig('teams')).toMatchObject({
      settingsKey: 'teams_configuration',
    });
    expect(getStoredLoginConfig('sharepoint')).toMatchObject({
      settingsKey: 'sharepoint_configuration',
    });
    expect(getStoredLoginConfig('ms_graph')).toMatchObject({
      configurationType: 'ms_graph',
      settingsKey: 'ms_graph_configuration',
    });
    expect(getStoredLoginConfig('jira')).toBeNull();
    expect(getStoredLoginConfig(undefined)).toBeNull();
  });

  it('takes Dataverse authority from the 401 and the others from the credential discovery endpoint', () => {
    const credential = { data: { oauth_discovery_endpoint: 'https://login.microsoftonline.com/t' } };
    const errorData = { auth_metadata: { server_url: 'https://graph.microsoft.com' } };

    expect(
      getStoredLoginConfig('dataverse').getAuthority(credential, { auth_metadata: { server_url: 'A' } }),
    ).toBe('A');
    expect(getStoredLoginConfig('outlook').getAuthority(credential, errorData)).toBe(
      'https://login.microsoftonline.com/t',
    );
    // EL-7345: SharePoint keys its login by the credential's own endpoint, with or without /v2.0
    const v2 = { data: { oauth_discovery_endpoint: 'https://login.microsoftonline.com/t/v2.0' } };
    expect(getStoredLoginConfig('sharepoint').getAuthority(v2, errorData)).toBe(
      'https://login.microsoftonline.com/t/v2.0',
    );
  });

  it('recognises the login-required wording from the SDK connection errors', () => {
    expect(isLoginExpired('Sign in to Dataverse to connect this credential.')).toBe(true);
    expect(
      isLoginExpired(
        'Outlook requires OAuth authorization. Please complete the OAuth flow to obtain an access token.',
      ),
    ).toBe(true);
    expect(isLoginExpired('The Dataverse login expired or was revoked: log in again.')).toBe(true);
    expect(isLoginExpired('Connection timeout - Microsoft Graph is not responding')).toBe(false);
    expect(isLoginExpired('Teams requires OAuth authorization. Please complete the OAuth flow.')).toBe(true);
    // a message that only mentions authorization or a login is not a rejected saved login
    expect(isLoginExpired('Invalid API key: the Authorization header is missing')).toBe(false);
    expect(isLoginExpired('Authentication failed: log in to the admin console to rotate the secret')).toBe(
      false,
    );
    expect(isLoginExpired('The client secret is wrong or expired.')).toBe(false);
    expect(isLoginExpired(undefined)).toBe(false);
    // the message a tool's validation parses to
    expect(isLoginExpired({ message: 'Sign in to Outlook to connect this credential.' })).toBe(true);
    expect(isLoginExpired({ message: 'Connection timeout' })).toBe(false);
    expect(isLoginExpired({ error_type: 'other' })).toBe(false);
  });

  // #7917: the browser never holds the token; reads report a saved login as `saved_login`
  it('reads the saved login and its account from the credential as the server reports them', () => {
    expect(hasSavedLogin({ data: { saved_login: true } })).toBe(true);
    expect(hasSavedLogin({ data: { saved_login: false, refresh_token: 'old-style' } })).toBe(false);
    expect(hasSavedLogin(undefined)).toBe(false);
    expect(getSavedLoginAccount({ meta: { login: { account: 'bot@x' } } })).toBe('bot@x');
    expect(getSavedLoginAccount({ meta: {} })).toBe('');
  });

  it('asks the server to save the login on exactly this credential', () => {
    expect(buildSaveLogin({ uuid: 'u-1', type: 'outlook' })).toEqual({
      configurationUuid: 'u-1',
      credentialType: 'outlook',
    });
    expect(buildSaveLogin({ type: 'outlook' })).toBeUndefined();
  });

  it('tells a member who manages a team login, connected or not', () => {
    expect(getLockedLoginHint(true)).toBe('Login managed by a project editor or admin');
    expect(getLockedLoginHint(false)).toBe('Not connected, ask a project editor or admin to log in');
  });

  // Dataverse credentials have tenant_id and no oauth_discovery_endpoint, so the credential page built an
  // empty token key: the sign-in token was stored under the bare authority and the save never found it.
  it('builds the Dataverse authority from tenant_id, as the SDK login-required response does', () => {
    expect(getCredentialAuthority('dataverse', { tenant_id: ' tenant-1 ' })).toBe(
      'https://login.microsoftonline.com/tenant-1',
    );
    expect(getCredentialAuthority('dataverse', { tenant_id: '' })).toBe('');
    expect(getCredentialAuthority('dataverse', undefined)).toBe('');
  });

  it('matches the toolkit page key for Dataverse (server_url of the login-required response)', () => {
    const authority = getCredentialAuthority('dataverse', { tenant_id: 'tenant-1' });
    const errorData = { auth_metadata: { server_url: 'https://login.microsoftonline.com/tenant-1' } };
    expect(getStoredLoginConfig('dataverse').getAuthority({}, errorData)).toBe(authority);
  });

  it('uses the discovery endpoint for every other type', () => {
    const settings = { oauth_discovery_endpoint: 'https://login.microsoftonline.com/t', tenant_id: 'x' };
    expect(getCredentialAuthority('teams', settings)).toBe('https://login.microsoftonline.com/t');
    expect(getCredentialAuthority('sharepoint', settings)).toBe('https://login.microsoftonline.com/t');
    expect(getCredentialAuthority('github', {})).toBe('');
  });
});

// #7919: the list follows the provider registry; Jira/Confluence keep a login only in Sign in mode
describe('storedLogin helpers: Sign in option', () => {
  it('toolkit pages still sign in only the Microsoft types', () => {
    expect(getStoredLoginConfig('jira')).toBeNull();
    expect(getStoredLoginConfig('confluence')).toBeNull();
    expect(getStoredLoginConfig('outlook')).toMatchObject({ settingsKey: 'outlook_configuration' });
  });

  it('the credential form keeps a Jira login only when an app is picked', () => {
    expect(getCredentialFormLoginConfig('jira', { token: 't' })).toBeNull();
    expect(getCredentialFormLoginConfig('jira', { oauth_app_id: 'a' })).toMatchObject({
      configurationType: 'jira',
    });
    expect(getCredentialFormLoginConfig('confluence', { oauth_app_id: 'a' })).toMatchObject({
      configurationType: 'confluence',
    });
    // Microsoft types are unchanged: Custom app keeps its saved login too
    expect(getCredentialFormLoginConfig('outlook', {})).toMatchObject({ configurationType: 'outlook' });
    expect(getCredentialFormLoginConfig('github', { access_token: 't' })).toBeNull();
    expect(getCredentialFormLoginConfig('github', { oauth_app_id: 'a' })).toMatchObject({
      configurationType: 'github',
    });
    // #7924: GitLab signs in too; a PAT GitLab credential has no login
    expect(getCredentialFormLoginConfig('gitlab', { oauth_app_id: 'a' })).toMatchObject({
      configurationType: 'gitlab',
    });
    expect(getCredentialFormLoginConfig('gitlab', { private_token: 't' })).toBeNull();
    // #7925: Bitbucket signs in too; a password Bitbucket credential has no login
    expect(getCredentialFormLoginConfig('bitbucket', { oauth_app_id: 'a' })).toMatchObject({
      configurationType: 'bitbucket',
    });
    expect(getCredentialFormLoginConfig('bitbucket', { username: 'u' })).toBeNull();
    // #7926: Figma signs in too; a token Figma credential has no login
    expect(getCredentialFormLoginConfig('figma', { oauth_app_id: 'a' })).toMatchObject({
      configurationType: 'figma',
    });
    expect(getCredentialFormLoginConfig('figma', { token: 't' })).toBeNull();
    expect(getCredentialFormLoginConfig('testrail', { oauth_app_id: 'a' })).toBeNull();
  });

  it('builds the consent prompt from the app row, with no secret', () => {
    const app = {
      client_id: 'cl',
      authorize_endpoint: 'https://auth.atlassian.com/authorize',
      token_endpoint: 'https://auth.atlassian.com/oauth/token',
      authorize_params: { audience: 'api.atlassian.com', prompt: 'consent' },
      sign_in_scopes: ['read:jira-work', 'offline_access'],
      pkce: false,
    };
    const prompt = buildAppSignInPrompt(app);
    const server = prompt.auth_metadata.resource_metadata.oauth_authorization_server;
    // Provider settings travel apart from the metadata, so a server can never set them
    expect(server.authorize_params).toBeUndefined();
    expect(server.pkce).toBeUndefined();
    expect(buildAppSignInOptions(app)).toEqual({
      authorizeParams: { audience: 'api.atlassian.com', prompt: 'consent' },
      pkce: false,
    });
    expect(prompt.auth_metadata.provided_settings).toMatchObject({
      mcp_client_id: 'cl',
      has_mcp_client_secret: true,
    });
    expect(JSON.stringify(prompt)).not.toMatch(/secret"\s*:\s*"/);
    expect(buildAppSignInPrompt({ client_id: 'x' })).toBeNull();
  });

  it('offers a Data Center app only for a base URL under its instance', () => {
    const apps = [
      { id: 'dc', provider: 'atlassian_dc', instance_url: 'https://jira.corp.test/jira' },
      { id: 'cloud', provider: 'atlassian_cloud', instance_url: null },
    ];
    expect(appsForBaseUrl(apps, 'https://jira.corp.test/jira/').map(a => a.id)).toEqual(['dc', 'cloud']);
    expect(appsForBaseUrl(apps, 'https://jira.corp.test/jiraX').map(a => a.id)).toEqual(['cloud']);
    expect(appsForBaseUrl(apps, '').map(a => a.id)).toEqual(['cloud']);
  });

  it('offers a GitHub Enterprise app only under its instance, github.com only for api.github.com (#7923)', () => {
    const apps = [
      { id: 'ghes', provider: 'github_enterprise', instance_url: 'https://ghe.corp.test' },
      { id: 'gh', provider: 'github', instance_url: null },
    ];
    expect(appsForBaseUrl(apps, 'https://ghe.corp.test/api/v3').map(a => a.id)).toEqual(['ghes']);
    expect(appsForBaseUrl(apps, 'https://api.github.com').map(a => a.id)).toEqual(['gh']);
  });

  it('treats GitHub as a PAT-capable sign-in type (#7923)', () => {
    expect(isPatCapableType('github')).toBe(true);
    expect(getStoredLoginConfig('github')).toBeNull();
  });

  it('labels the sign-in states', () => {
    const base = { hasStoredLogin: false, account: '', loginExpired: false, canManageLogin: true };
    expect(getSignInStatusText({ ...base, hasStoredLogin: true, account: 'me' })).toBe('Connected as me');
    expect(getSignInStatusText({ ...base, loginExpired: true })).toMatch(/expired/);
    expect(getSignInStatusText({ ...base, canManageLogin: false })).toMatch(/project editor or admin/);
    expect(getSignInButtonLabel({ ...base, hasStoredLogin: true })).toBe('Re-login');
    expect(getSignInButtonLabel({ ...base, loginExpired: true })).toBe('Sign in again');
    expect(getSignInButtonLabel(base)).toBe('Sign in');
  });

  it('an account without a token means the login was dropped', () => {
    expect(isSavedLoginExpired({ data: {}, meta: { login: { account: 'me' } } })).toBe(true);
    expect(isSavedLoginExpired({ data: { saved_login: true }, meta: { login: { account: 'me' } } })).toBe(
      false,
    );
    expect(isSavedLoginExpired({ data: {} })).toBe(false);
  });
});

describe('card stored login (#7494)', () => {
  it('covers Outlook, MS Teams and Dataverse, with the name the user knows them by', () => {
    expect(getCardStoredLoginConfig('outlook')).toMatchObject({
      label: 'Outlook',
      settingsKey: 'outlook_configuration',
    });
    expect(getCardStoredLoginConfig('teams')).toMatchObject({
      label: 'MS Teams',
      settingsKey: 'teams_configuration',
    });
    expect(getCardStoredLoginConfig('dataverse')).toMatchObject({ label: 'Dataverse' });
    expect(getCardStoredLoginConfig('sharepoint')).toMatchObject({
      label: 'SharePoint',
      settingsKey: 'sharepoint_configuration',
    });
    expect(getCardStoredLoginConfig('jira')).toBeNull();
  });

  it('treats Dataverse as always delegated, Outlook and Teams only with a discovery endpoint', () => {
    expect(isStoredLoginCredential('dataverse', { data: {} })).toBe(true);
    expect(isStoredLoginCredential('dataverse', undefined)).toBe(false);
    expect(isStoredLoginCredential('outlook', { data: { oauth_discovery_endpoint: 'https://x' } })).toBe(
      true,
    );
    expect(isStoredLoginCredential('teams', { data: {} })).toBe(false);
    // an app-only SharePoint credential (no discovery endpoint) needs no login
    expect(isStoredLoginCredential('sharepoint', { data: { site_url: 'https://x.sharepoint.com' } })).toBe(
      false,
    );
  });
});

describe('#7923 D12: github.com apps only for api.github.com', () => {
  const apps = [
    { id: 'o', provider: 'github' },
    { id: 'g', provider: 'github_app' },
    { id: 'e', provider: 'github_enterprise', instance_url: 'https://ghe.corp.test' },
  ];
  it('offers github.com apps for the github.com API and GHES apps under their instance', () => {
    expect(appsForBaseUrl(apps, 'https://api.github.com/').map(a => a.id)).toEqual(['o', 'g']);
    expect(appsForBaseUrl(apps, 'https://ghe.corp.test/api/v3').map(a => a.id)).toEqual(['e']);
  });
  it('offers a GHES app only for its exact /api/v3 base, or a blank base URL', () => {
    expect(appsForBaseUrl(apps, 'https://ghe.corp.test').map(a => a.id)).toEqual([]);
    expect(appsForBaseUrl(apps, 'https://ghe.corp.test/org/repo').map(a => a.id)).toEqual([]);
    expect(appsForBaseUrl(apps, '').map(a => a.id)).toEqual(['o', 'g', 'e']);
  });
});

describe('#7922 Azure DevOps Sign in with Microsoft', () => {
  it('treats ADO as a PAT-capable sign-in type of the Entra provider', () => {
    expect(isPatCapableType('ado')).toBe(true);
    // Toolkit pages and chat do not sign ADO in: its runs read the saved login
    expect(getStoredLoginConfig('ado')).toBeNull();
  });

  it('keeps an ADO login on the credential form only in Sign in mode', () => {
    expect(getCredentialFormLoginConfig('ado', { token: 'pat' })).toBeNull();
    expect(getCredentialFormLoginConfig('ado', { oauth_app_id: 'a' })).toMatchObject({
      configurationType: 'ado',
      settingsKey: 'ado_configuration',
    });
  });

  it('offers Entra apps for any organization URL', () => {
    const apps = [{ id: 'e', provider: 'microsoft_entra' }];
    expect(appsForBaseUrl(apps, 'https://dev.azure.com/acme').map(a => a.id)).toEqual(['e']);
    expect(appsForBaseUrl(apps, undefined).map(a => a.id)).toEqual(['e']);
  });
});

describe('#7925: Bitbucket apps match the credential URL', () => {
  const apps = [
    { id: 'cloud', provider: 'bitbucket_cloud' },
    { id: 'dc', provider: 'atlassian_dc', instance_url: 'https://bitbucket.corp.test' },
  ];
  it('offers the Cloud app for both Bitbucket Cloud addresses and a Data Center app for its own', () => {
    expect(appsForBaseUrl(apps, 'https://bitbucket.org/').map(a => a.id)).toEqual(['cloud']);
    expect(appsForBaseUrl(apps, 'https://api.bitbucket.org').map(a => a.id)).toEqual(['cloud']);
    expect(appsForBaseUrl(apps, 'https://bitbucket.corp.test/').map(a => a.id)).toEqual(['dc']);
    expect(appsForBaseUrl(apps, 'https://bitbucket.org.evil.test')).toEqual([]);
  });
});

describe('#7924: GitLab apps match the credential URL', () => {
  const apps = [
    { id: 'com', provider: 'gitlab' },
    { id: 'sm', provider: 'gitlab_self_managed', instance_url: 'https://gitlab.corp.test/' },
  ];
  it('offers the gitlab.com app for gitlab.com and a self-managed app for its own address', () => {
    expect(appsForBaseUrl(apps, 'https://gitlab.com/').map(a => a.id)).toEqual(['com']);
    expect(appsForBaseUrl(apps, 'https://GitLab.corp.test').map(a => a.id)).toEqual(['sm']);
  });
  it('offers no app for another address and every app for a blank URL', () => {
    expect(appsForBaseUrl(apps, 'https://gitlab.corp.test/group/repo').map(a => a.id)).toEqual([]);
    expect(appsForBaseUrl(apps, '').map(a => a.id)).toEqual(['com', 'sm']);
  });
});
