import { describe, expect, it } from 'vitest';

import { hasConfiguredAuthorization } from '../mcpHeaderAuth.helpers';

// Same cases as elitea-sdk test_6691_oauth_header_merge.py and core test_7988 (#7988)
describe('hasConfiguredAuthorization', () => {
  it.each([
    { Authorization: 'Bearer real-token' },
    { authorization: 'ghp_real' },
    { AUTHORIZATION: 'Bearer {{secret.github_pat}}' },
    { Authorization: '{{ secret.pat }}' },
    { Authorization: 'Bearer x}{y' },
    '{"Authorization": "Bearer t"}',
  ])('counts %o as configured', headers => {
    expect(hasConfiguredAuthorization(headers)).toBe(true);
  });

  it.each([
    { Authorization: '' },
    { Authorization: 'Bearer ' },
    { Authorization: '  token ' },
    { Authorization: 'bearer' },
    { Authorization: null },
    { Authorization: 'Bearer {github_token}' },
    { Authorization: '{token}' },
    { 'X-Tenant': 't', 'X-Api-Key': 'k', Accept: 'application/json' },
    {},
    null,
    undefined,
    '',
    'not json',
    '["Authorization"]',
  ])('does not count %o', headers => {
    expect(hasConfiguredAuthorization(headers)).toBe(false);
  });
});
