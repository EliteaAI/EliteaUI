// Toolkit types whose credential keeps a Microsoft login in the vault, and how each one's login is keyed.
// Dataverse's 401 carries the Entra authority as server_url; the others use the credential's discovery endpoint.
// Dataverse drops the browser token after saving; the others keep it so chat and the credential page work as before.
const authorityFromServerUrl = (_credential, errorData) => errorData.auth_metadata?.server_url;
const authorityFromDiscoveryEndpoint = credential => credential.data?.oauth_discovery_endpoint;

const STORED_LOGIN_TOOLKITS = {
  dataverse: {
    configurationType: 'dataverse',
    settingsKey: 'dataverse_configuration',
    getAuthority: authorityFromServerUrl,
    keepBrowserToken: false,
  },
  outlook: {
    configurationType: 'outlook',
    settingsKey: 'outlook_configuration',
    getAuthority: authorityFromDiscoveryEndpoint,
    keepBrowserToken: true,
  },
  teams: {
    configurationType: 'teams',
    settingsKey: 'teams_configuration',
    getAuthority: authorityFromDiscoveryEndpoint,
    keepBrowserToken: true,
  },
  sharepoint: {
    configurationType: 'sharepoint',
    settingsKey: 'sharepoint_configuration',
    getAuthority: authorityFromDiscoveryEndpoint,
    keepBrowserToken: true,
  },
  ms_graph: {
    configurationType: 'ms_graph',
    settingsKey: 'ms_graph_configuration',
    getAuthority: authorityFromDiscoveryEndpoint,
    keepBrowserToken: true,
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

// The settings a sign-in was made with: a login made on an unsaved form is kept at Save only if they still match
export const getLoginFingerprint = (type, settings) =>
  JSON.stringify([
    getCredentialAuthority(type, settings),
    settings?.client_id || '',
    settings?.oauth_app_id || '',
    settings?.scopes || [],
  ]);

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

// PUT replaces data wholesale, so leaving refresh_token out is what removes a saved login
export const buildStoredLoginBody = (data, refreshToken) => {
  const nextData = { ...data };
  delete nextData.refresh_token;
  return { data: refreshToken ? { ...nextData, refresh_token: refreshToken } : nextData };
};
