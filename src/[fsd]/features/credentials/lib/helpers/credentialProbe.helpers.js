/**
 * The saved credential's uuid to send with a test-connection request, or undefined. It is sent only
 * for a credential that is saved (has a uuid) and whose form has no unsaved edits, so the backend
 * tests the stored credential; a new or edited form is tested from the typed values as before.
 *
 * @param {{ uuid?: string } | undefined} credentialDetails
 * @param {boolean} isDirty the form has unsaved edits
 * @returns {string | undefined}
 */
export const getProbeConfigurationUuid = (credentialDetails, isDirty) => {
  const uuid = credentialDetails?.uuid;
  return typeof uuid === 'string' && uuid && !isDirty ? uuid : undefined;
};

// Every setting the sign-in reads. The server signs in with the saved credential's values, so the browser may
// name the credential only while all of these equal the saved ones; otherwise two apps would be mixed.
export const SIGN_IN_SETTING_KEYS = [
  'client_id',
  'client_secret',
  'scopes',
  'scope',
  'oauth_app_id',
  'oauth_discovery_endpoint',
  'tenant_id',
  'token_url',
  'token_endpoint',
];

const sameSetting = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * The saved credential's uuid to sign in with, or undefined. A clean form signs in by reference. A form
 * with unsaved edits still does when every sign-in setting equals the saved one (the secret is the vault
 * reference or its mask, so it never leaves the browser). A changed sign-in setting, or a secret the user
 * typed, sends the form's own values with no reference.
 *
 * @param {{ uuid?: string, settings?: Object } | undefined} credentialDetails
 * @param {boolean} isDirty the form has unsaved edits
 * @param {Object | undefined} savedSettings the settings of the saved credential
 * @returns {string | undefined}
 */
export const getSignInConfigurationUuid = (credentialDetails, isDirty, savedSettings) => {
  const uuid = getProbeConfigurationUuid(credentialDetails, false);
  if (!uuid) return undefined;
  if (!isDirty) return uuid;
  const settings = credentialDetails?.settings;
  const secret = settings?.client_secret;
  if (typeof secret !== 'string' || secret === '') return undefined;
  return SIGN_IN_SETTING_KEYS.every(key => sameSetting(settings?.[key], savedSettings?.[key]))
    ? uuid
    : undefined;
};
