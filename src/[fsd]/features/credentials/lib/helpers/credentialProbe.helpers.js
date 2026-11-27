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

/**
 * The saved credential's uuid to sign in with, or undefined. A clean form signs in by reference. A form
 * with other unsaved edits still does when its secret is still the saved one (the vault reference or its
 * mask), because that secret never leaves the browser. A secret the user typed is sent as typed, with no reference.
 *
 * @param {{ uuid?: string, settings?: { client_secret?: string } } | undefined} credentialDetails
 * @param {boolean} isDirty the form has unsaved edits
 * @param {string | undefined} savedClientSecret the client secret of the saved credential
 * @returns {string | undefined}
 */
export const getSignInConfigurationUuid = (credentialDetails, isDirty, savedClientSecret) => {
  const uuid = getProbeConfigurationUuid(credentialDetails, false);
  if (!uuid) return undefined;
  if (!isDirty) return uuid;
  const secret = credentialDetails?.settings?.client_secret;
  return typeof secret === 'string' && secret !== '' && secret === savedClientSecret ? uuid : undefined;
};
