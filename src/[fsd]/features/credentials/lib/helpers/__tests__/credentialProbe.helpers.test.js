import { describe, expect, it } from 'vitest';

import { getProbeConfigurationUuid, getSignInConfigurationUuid } from '../credentialProbe.helpers';

describe('getSignInConfigurationUuid', () => {
  const saved = { uuid: 'uuid-1', settings: { client_secret: '{{secret.s}}' } };

  it('signs in by reference with a clean form', () => {
    expect(getSignInConfigurationUuid(saved, false, '{{secret.s}}')).toBe('uuid-1');
  });

  it('keeps the reference of a dirty form whose secret is still the saved one', () => {
    expect(getSignInConfigurationUuid(saved, true, '{{secret.s}}')).toBe('uuid-1');
  });

  it.each([
    ['a typed secret', { uuid: 'uuid-1', settings: { client_secret: 'typed' } }, '{{secret.s}}'],
    ['a cleared secret', { uuid: 'uuid-1', settings: { client_secret: '' } }, ''],
    ['no saved secret to compare', saved, undefined],
    ['a non-string secret', { uuid: 'uuid-1', settings: { client_secret: ['x'] } }, ['x']],
  ])('drops the reference of a dirty form with %s', (_name, details, savedSecret) => {
    expect(getSignInConfigurationUuid(details, true, savedSecret)).toBeUndefined();
  });

  it.each([
    ['a credential that is not saved yet', { settings: { client_secret: 'a' } }],
    ['no credential', undefined],
  ])('returns nothing for %s', (_name, details) => {
    expect(getSignInConfigurationUuid(details, false, 'a')).toBeUndefined();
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
