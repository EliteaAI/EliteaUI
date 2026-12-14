// Toolkit types whose credential keeps a Microsoft login on the server, and how each one's login is keyed.
// Dataverse's 401 carries the Entra authority as server_url; the others use the credential's discovery endpoint.
// After a saved sign-in the browser holds no token for any of them (#7917): runs get it injected server-side.
const authorityFromServerUrl = (_credential, errorData) => errorData.auth_metadata?.server_url;
const authorityFromDiscoveryEndpoint = credential => credential.data?.oauth_discovery_endpoint;

const STORED_LOGIN_TOOLKITS = {
  dataverse: {
    configurationType: 'dataverse',
    settingsKey: 'dataverse_configuration',
    getAuthority: authorityFromServerUrl,
  },
  outlook: {
    configurationType: 'outlook',
    settingsKey: 'outlook_configuration',
    getAuthority: authorityFromDiscoveryEndpoint,
  },
  teams: {
    configurationType: 'teams',
    settingsKey: 'teams_configuration',
    getAuthority: authorityFromDiscoveryEndpoint,
  },
  sharepoint: {
    configurationType: 'sharepoint',
    settingsKey: 'sharepoint_configuration',
    getAuthority: authorityFromDiscoveryEndpoint,
  },
  ms_graph: {
    configurationType: 'ms_graph',
    settingsKey: 'ms_graph_configuration',
    getAuthority: authorityFromDiscoveryEndpoint,
  },
};

export const getStoredLoginConfig = toolkitType => STORED_LOGIN_TOOLKITS[toolkitType] ?? null;

// A chat sign-in is saved only where the run reads the login by credential uuid and tenant authority
const CHAT_SAVED_LOGIN_TOOLKITS = new Set(['dataverse']);

export const getChatStoredLoginConfig = toolkitType =>
  CHAT_SAVED_LOGIN_TOOLKITS.has(toolkitType) ? getStoredLoginConfig(toolkitType) : null;

// Authority a credential's login is keyed by, from its settings alone (no 401 needed). Dataverse has no
// discovery endpoint, so it is built from tenant_id exactly as the SDK builds the 401's server_url.
export const getCredentialAuthority = (type, settings) => {
  if (type === 'dataverse') {
    const tenant = (settings?.tenant_id || '').trim();
    return tenant ? `https://login.microsoftonline.com/${tenant}` : '';
  }
  return settings?.oauth_discovery_endpoint || '';
};

// Validation reports a rejected saved login as a connection error whose message asks the user to log in.
const LOGIN_REQUIRED_PATTERN = /sign in|log in|authori[sz]ation|oauth flow/i;

export const isLoginExpired = errorMessage =>
  typeof errorMessage === 'string' && LOGIN_REQUIRED_PATTERN.test(errorMessage);

// Team credentials are one shared account (a bot login) kept up by project editors and admins; Viewers uses a personal credential
export const MANAGE_LOGIN_HINT = 'Viewers cannot log in or out on a team credential';

// Hover hint for a member who cannot change a team credential's login
export const getLockedLoginHint = isConnected =>
  isConnected
    ? 'Login managed by a project editor or admin'
    : 'Not connected, ask a project editor or admin to log in';

// Reads report a saved login as `saved_login`; the token itself never reaches the browser
export const hasSavedLogin = credential => Boolean(credential?.data?.saved_login);

// The account the saved login was made with, kept by the server next to it
export const getSavedLoginAccount = credential => credential?.meta?.login?.account || '';

// What the auth modal sends so the server exchanges the code and saves the login
export const buildSaveLogin = credential =>
  credential?.uuid ? { configurationUuid: credential.uuid, credentialType: credential.type } : undefined;
