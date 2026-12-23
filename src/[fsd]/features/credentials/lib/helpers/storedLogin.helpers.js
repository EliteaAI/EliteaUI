// Credential types whose login the server keeps, and how each one's login is keyed.
// Dataverse's 401 carries the Entra authority as server_url; the others use the credential's discovery endpoint.
// After a saved sign-in the browser holds no token for any of them (#7917): runs get it injected server-side.
const authorityFromServerUrl = (_credential, errorData) => errorData.auth_metadata?.server_url;
const authorityFromDiscoveryEndpoint = credential => credential.data?.oauth_discovery_endpoint;

// Credential types each OAuth provider signs in (mirrors the configurations provider registry)
export const OAUTH_PROVIDER_CREDENTIAL_TYPES = {
  microsoft_entra: ['outlook', 'teams', 'sharepoint', 'ms_graph', 'ado'],
  atlassian_cloud: ['jira', 'confluence'],
  atlassian_dc: ['jira', 'confluence', 'bitbucket'],
  github: ['github'],
  github_enterprise: ['github'],
  github_app: ['github'],
  github_enterprise_app: ['github'],
  gitlab: ['gitlab'],
  gitlab_self_managed: ['gitlab'],
  bitbucket_cloud: ['bitbucket'],
  figma: ['figma'],
};
// These keep their PAT options: the saved login applies only once the user picks Sign in (oauth_app_id)
export const PAT_CAPABLE_TYPES = new Set([
  'jira',
  'confluence',
  'github',
  'gitlab',
  'ado',
  'bitbucket',
  'figma',
]);

const buildStoredLoginToolkits = () => {
  const toolkits = {
    dataverse: {
      configurationType: 'dataverse',
      settingsKey: 'dataverse_configuration',
      getAuthority: authorityFromServerUrl,
    },
  };
  Object.values(OAUTH_PROVIDER_CREDENTIAL_TYPES)
    .flat()
    .forEach(type => {
      toolkits[type] ??= {
        configurationType: type,
        settingsKey: `${type}_configuration`,
        getAuthority: authorityFromDiscoveryEndpoint,
        patCapable: PAT_CAPABLE_TYPES.has(type),
      };
    });
  return toolkits;
};

const STORED_LOGIN_TOOLKITS = buildStoredLoginToolkits();

// Toolkit pages, chat and schedules sign in only the Microsoft types; Jira/Confluence runs read the login from #7920
const toolkitPageConfig = config => (config && !config.patCapable ? config : null);

export const getStoredLoginConfig = toolkitType => toolkitPageConfig(STORED_LOGIN_TOOLKITS[toolkitType]);

export const isPatCapableType = type => PAT_CAPABLE_TYPES.has(type);

// Credential form: a PAT-capable credential keeps a server-side login only in its Sign in mode
export const getCredentialFormLoginConfig = (type, settings) => {
  const config = STORED_LOGIN_TOOLKITS[type];
  if (!config) return null;
  return config.patCapable && !settings?.oauth_app_id ? null : config;
};

// Toolkits that show their login state on the agent / pipeline card and in the chat participants panel.
// The label is how the user knows the toolkit in those messages.
const CARD_STORED_LOGIN_LABELS = {
  outlook: 'Outlook',
  teams: 'MS Teams',
  sharepoint: 'SharePoint',
  dataverse: 'Dataverse',
};

const CARD_STORED_LOGIN_TOOLKITS = Object.fromEntries(
  Object.entries(CARD_STORED_LOGIN_LABELS).map(([toolkitType, label]) => [
    toolkitType,
    { ...STORED_LOGIN_TOOLKITS[toolkitType], toolkitType, label },
  ]),
);

export const getCardStoredLoginConfig = toolkitType => CARD_STORED_LOGIN_TOOLKITS[toolkitType] ?? null;

// Dataverse has no app-only mode; the others are delegated only once the credential has a discovery endpoint
// (a SharePoint credential without one is app-only and needs no login)
export const isStoredLoginCredential = (toolkitType, credential) =>
  toolkitType === 'dataverse' ? Boolean(credential) : Boolean(credential?.data?.oauth_discovery_endpoint);

// A chat sign-in is saved only where the 401 names the credential's project (configuration_project_id), so the
// server can save the login there, and the resumed run reads it back by credential uuid and authority
const CHAT_SAVED_LOGIN_TOOLKITS = new Set(['dataverse', 'outlook', 'teams', 'sharepoint']);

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

// Validation reports a rejected saved login as a connection error. These are the SDK's own sentences for it:
// "<Toolkit> requires OAuth authorization. Please complete the OAuth flow ..." (Outlook, Teams, SharePoint, MS Graph,
// OpenAPI) and "Sign in to <Toolkit> to connect this credential." / "... log in again." (Dataverse).
// A bare "authorization" is not enough: a bad API key can mention an Authorization header, and a login will not fix it.
const LOGIN_REQUIRED_PATTERN =
  /requires OAuth authori[sz]ation|complete the OAuth flow|sign in to .+ to connect|log in again/i;

// Takes the message as the form errors keep it (text) or as the tool validation parses it ({ message })
export const isLoginExpired = errorMessage => {
  const text = typeof errorMessage === 'string' ? errorMessage : errorMessage?.message;
  return typeof text === 'string' && LOGIN_REQUIRED_PATTERN.test(text);
};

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

// The provider dropped the login (account kept in meta, token cleared): the user signs in again
export const isSavedLoginExpired = credential =>
  !hasSavedLogin(credential) && Boolean(getSavedLoginAccount(credential));

// What the auth modal sends so the server exchanges the code and saves the login
export const buildSaveLogin = credential =>
  credential?.uuid ? { configurationUuid: credential.uuid, credentialType: credential.type } : undefined;

// The sign-in prompt the config OAuth modal expects, built from an admin app row (#7919).
// Main exchanges the code with the app's own client secret and endpoint; the browser only opens consent.
// Provider settings of an admin app's consent; passed to the flow apart from any server metadata
export const buildAppSignInOptions = app => ({
  authorizeParams: app?.authorize_params || {},
  pkce: app?.pkce !== false,
});

export const buildAppSignInPrompt = app => {
  if (!app?.authorize_endpoint || !app?.token_endpoint) return null;
  return {
    auth_metadata: {
      server_url: app.authorize_endpoint,
      resource_metadata: {
        authorization_servers: [app.authorize_endpoint],
        oauth_authorization_server: {
          authorization_endpoint: app.authorize_endpoint,
          token_endpoint: app.token_endpoint,
          code_challenge_methods_supported: app.pkce === false ? [] : ['S256'],
        },
      },
      provided_settings: {
        mcp_client_id: app.client_id,
        has_mcp_client_secret: true,
        scopes: app.sign_in_scopes || [],
        provider_label: app.provider_label,
        uses_scopes: app.uses_scopes,
      },
    },
  };
};

const normalizeUrl = url => (url || '').trim().replace(/\/+$/, '').toLowerCase();

const isUnderInstance = (baseUrl, instanceUrl) => {
  const base = normalizeUrl(baseUrl);
  const instance = normalizeUrl(instanceUrl);
  return Boolean(instance) && (base === instance || base.startsWith(`${instance}/`));
};

// A self-hosted app (Data Center, GitHub Enterprise) signs in only at its own instance, so it is offered only for a matching base URL
const SELF_HOSTED_PROVIDERS = new Set(['atlassian_dc', 'github_enterprise', 'github_enterprise_app']);
// github.com and gitlab.com apps work with one address only (GitHub: API host, GitLab: web address); Main refuses others
const FIXED_API_BASE = {
  github: 'https://api.github.com',
  github_app: 'https://api.github.com',
  gitlab: 'https://gitlab.com',
};
// GitHub Enterprise apps sign in for <instance>/api/v3 only; Main sets it for a blank base URL
const GITHUB_ENTERPRISE_PROVIDERS = new Set(['github_enterprise', 'github_enterprise_app']);
const ghesApiBase = app => `${normalizeUrl(app.instance_url)}/api/v3`;
const sameBase = (baseUrl, fixed) => normalizeUrl(baseUrl) === normalizeUrl(fixed);
// Main rewrites the web address to the API host, the only one that takes signed-in calls
const BITBUCKET_CLOUD_URLS = ['https://bitbucket.org', 'https://api.bitbucket.org'];
export const appsForBaseUrl = (apps = [], baseUrl) =>
  apps.filter(app => {
    if (FIXED_API_BASE[app.provider]) return !baseUrl || sameBase(baseUrl, FIXED_API_BASE[app.provider]);
    if (GITHUB_ENTERPRISE_PROVIDERS.has(app.provider)) return !baseUrl || sameBase(baseUrl, ghesApiBase(app));
    if (app.provider === 'bitbucket_cloud')
      return !baseUrl || BITBUCKET_CLOUD_URLS.includes(normalizeUrl(baseUrl));
    // A self-managed GitLab app signs in at its own web address only; Main sets it for a blank URL
    if (app.provider === 'gitlab_self_managed') return !baseUrl || sameBase(baseUrl, app.instance_url);
    return !SELF_HOSTED_PROVIDERS.has(app.provider) || isUnderInstance(baseUrl, app.instance_url);
  });

// Status line of a Sign in mode credential: connected account, expired, or not signed in yet
export const getSignInStatusText = ({ hasStoredLogin, account, loginExpired, canManageLogin }) => {
  if (hasStoredLogin) return account ? `Connected as ${account}` : 'Connected';
  if (loginExpired) return 'The login expired or was revoked';
  return canManageLogin ? 'Not signed in' : getLockedLoginHint(false);
};

export const getSignInButtonLabel = ({ hasStoredLogin, loginExpired }) => {
  if (hasStoredLogin) return 'Re-login';
  return loginExpired ? 'Sign in again' : 'Sign in';
};
