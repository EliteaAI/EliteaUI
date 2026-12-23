import { describe, expect, it } from 'vitest';

import {
  OAUTH_APP_MODES,
  filterOAuthAppSubsections,
  isOAuthAppCredentialType,
  isOAuthAppSection,
  resolveOAuthAppMode,
} from '@/[fsd]/features/credentials/lib/helpers/oauthApp.helpers';

const SUBSECTIONS = [
  { name: 'Default app', key_fields: ['oauth_app_id'] },
  { name: 'Custom app', key_fields: ['client_id'] },
  { name: 'App-only' },
];
const names = list => list.map(sub => sub.name);

describe('oauthApp.helpers', () => {
  it('a default app leaves only the Default app subsection', () => {
    expect(names(filterOAuthAppSubsections(SUBSECTIONS, OAUTH_APP_MODES.default))).toEqual(['Default app']);
  });

  it('no usable app leaves only the user’s own app subsections', () => {
    expect(names(filterOAuthAppSubsections(SUBSECTIONS, OAUTH_APP_MODES.custom))).toEqual([
      'Custom app',
      'App-only',
    ]);
  });

  it('apps without a default offer every subsection', () => {
    expect(names(filterOAuthAppSubsections(SUBSECTIONS, OAUTH_APP_MODES.choice))).toEqual(names(SUBSECTIONS));
  });

  it('a credential still referencing a removed app keeps the switcher so it can move to Custom app', () => {
    expect(resolveOAuthAppMode({ mode: 'custom' }, { oauth_app_id: 'gone' })).toBe(OAUTH_APP_MODES.choice);
    expect(resolveOAuthAppMode({ mode: 'default' }, { oauth_app_id: 'a' })).toBe(OAUTH_APP_MODES.default);
    expect(resolveOAuthAppMode({ mode: 'custom' }, { client_id: 'own' })).toBe(OAUTH_APP_MODES.custom);
  });

  it('an existing credential with its own app is never switched to the default app', () => {
    expect(resolveOAuthAppMode({ mode: 'default' }, { client_id: 'own' })).toBe(OAUTH_APP_MODES.choice);
    expect(resolveOAuthAppMode({ mode: 'default' }, {})).toBe(OAUTH_APP_MODES.default);
    expect(resolveOAuthAppMode(undefined, {})).toBe(OAUTH_APP_MODES.custom);
  });

  it('the Default app subsection is found by its oauth_app_id key field, not its display name', () => {
    expect(isOAuthAppSection({ name: 'Admin app', key_fields: ['oauth_app_id'] })).toBe(true);
    expect(isOAuthAppSection({ name: 'Default app' })).toBe(false);
    const renamed = [{ name: 'Admin app', key_fields: ['oauth_app_id'] }, { name: 'Custom app' }];
    expect(names(filterOAuthAppSubsections(renamed, OAUTH_APP_MODES.default))).toEqual(['Admin app']);
  });
});

describe('isOAuthAppCredentialType', () => {
  it('covers every Microsoft Entra credential type, Microsoft Graph included', () => {
    ['teams', 'outlook', 'sharepoint', 'ms_graph'].forEach(type =>
      expect(isOAuthAppCredentialType(type)).toBe(true),
    );
    expect(isOAuthAppCredentialType('jira')).toBe(false);
  });
});

// #7919: the PAT-capable types are the Atlassian and GitHub provider types, plus ADO on Entra (#7922)
describe('PAT-capable types', () => {
  it('match the Atlassian, GitHub, GitLab, Bitbucket and Figma provider types, plus ADO on Entra', async () => {
    const { PAT_CAPABLE_TYPES, OAUTH_PROVIDER_CREDENTIAL_TYPES } = await import('../storedLogin.helpers');
    const patFirst = new Set([
      ...OAUTH_PROVIDER_CREDENTIAL_TYPES.atlassian_cloud,
      ...OAUTH_PROVIDER_CREDENTIAL_TYPES.atlassian_dc,
      ...OAUTH_PROVIDER_CREDENTIAL_TYPES.github,
      ...OAUTH_PROVIDER_CREDENTIAL_TYPES.github_enterprise,
      ...OAUTH_PROVIDER_CREDENTIAL_TYPES.gitlab,
      ...OAUTH_PROVIDER_CREDENTIAL_TYPES.bitbucket_cloud,
      ...OAUTH_PROVIDER_CREDENTIAL_TYPES.figma,
      'ado',
    ]);
    expect(patFirst).toEqual(PAT_CAPABLE_TYPES);
    // ADO is the only Entra type with a PAT: the Microsoft types keep their Default/Custom app modes
    expect(OAUTH_PROVIDER_CREDENTIAL_TYPES.microsoft_entra).toContain('ado');
    expect(OAUTH_PROVIDER_CREDENTIAL_TYPES.microsoft_entra.filter(t => PAT_CAPABLE_TYPES.has(t))).toEqual([
      'ado',
    ]);
  });
});

// #7922: ADO keeps its PAT; Sign in is one more choice only when an Entra app is offered
describe('ADO credential modes', () => {
  it('is not a Microsoft Default/Custom app type', () => {
    expect(isOAuthAppCredentialType('ado')).toBe(false);
  });

  it('offers the PAT alone without an app, and the choice once an app exists', () => {
    expect(resolveOAuthAppMode({ apps: [] }, { token: 'pat' }, 'ado')).toBe(OAUTH_APP_MODES.custom);
    expect(resolveOAuthAppMode({ apps: [{ id: 'e', is_default: true }] }, { token: 'pat' }, 'ado')).toBe(
      OAUTH_APP_MODES.choice,
    );
    expect(resolveOAuthAppMode({ apps: [] }, { oauth_app_id: 'gone' }, 'ado')).toBe(OAUTH_APP_MODES.choice);
  });
});
