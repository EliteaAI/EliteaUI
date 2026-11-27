import { describe, expect, it } from 'vitest';

import { getProbeConfigurationUuid, getSignInConfigurationUuid } from '../credentialProbe.helpers';

describe('getSignInConfigurationUuid', () => {
  const savedSettings = {
    client_id: 'c',
    client_secret: '{{secret.s}}',
    scopes: ['openid'],
    oauth_discovery_endpoint: 'https://login.example.test/t',
    tenant_id: 'tenant-1',
    name: 'Teams',
  };
  const saved = { uuid: 'uuid-1', settings: savedSettings };
  const withSettings = extra => ({ uuid: 'uuid-1', settings: { ...savedSettings, ...extra } });

  it('signs in by reference with a clean form', () => {
    expect(getSignInConfigurationUuid(saved, false, savedSettings)).toBe('uuid-1');
  });

  it('keeps the reference when only an unrelated field is dirty', () => {
    expect(getSignInConfigurationUuid(withSettings({ name: 'Renamed' }), true, savedSettings)).toBe('uuid-1');
  });

  it.each([
    ['client_id', { client_id: 'other' }],
    ['the discovery endpoint', { oauth_discovery_endpoint: 'https://login.example.test/other' }],
    ['the token endpoint', { token_endpoint: 'https://login.example.test/token' }],
    ['the tenant', { tenant_id: 'tenant-2' }],
    ['the scopes', { scopes: ['openid', 'mail'] }],
    ['the secret', { client_secret: 'typed' }],
  ])('drops the reference of a dirty form with changed %s', (_name, extra) => {
    expect(getSignInConfigurationUuid(withSettings(extra), true, savedSettings)).toBeUndefined();
  });

  it.each([
    ['a cleared secret', { client_secret: '' }, { ...savedSettings, client_secret: '' }],
    ['a non-string secret', { client_secret: ['x'] }, { ...savedSettings, client_secret: ['x'] }],
    ['no saved settings to compare', {}, undefined],
  ])('drops the reference of a dirty form with %s', (_name, extra, compareWith) => {
    expect(getSignInConfigurationUuid(withSettings(extra), true, compareWith)).toBeUndefined();
  });

  it.each([
    ['a credential that is not saved yet', { settings: savedSettings }],
    ['no credential', undefined],
  ])('returns nothing for %s', (_name, details) => {
    expect(getSignInConfigurationUuid(details, false, savedSettings)).toBeUndefined();
  });
});

describe('getProbeConfigurationUuid', () => {
  it('returns the uuid of a saved credential whose form is clean', () => {
    expect(getProbeConfigurationUuid({ uuid: 'uuid-1' }, false)).toBe('uuid-1');
  });

  it('returns nothing once the form has unsaved edits', () => {
    expect(getProbeConfigurationUuid({ uuid: 'uuid-1' }, true)).toBeUndefined();
  });

  it.each([
    ['a credential that is not saved yet', { type: 'github', settings: {} }],
    ['an empty uuid', { uuid: '' }],
    ['a non-string uuid', { uuid: 7 }],
    ['no credential', undefined],
  ])('returns nothing for %s', (_name, credentialDetails) => {
    expect(getProbeConfigurationUuid(credentialDetails, false)).toBeUndefined();
  });
});
