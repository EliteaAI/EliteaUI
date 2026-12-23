import { McpAuthConstants, McpSavedLoginConstants } from '@/[fsd]/features/mcp/lib/constants';

import { triggerProactiveRefresh } from './mcpAuthFlow.helpers';

const REFRESH_CHECK_INTERVAL_MS = 60 * 1000; // Check for refresh needs every 60 seconds
const REFRESH_DELAY_BETWEEN_REQUESTS_MS = 2000; // 2 seconds between refresh requests
const PROACTIVE_REFRESH_THRESHOLD = 0.75; // Refresh at 75% of token lifetime

const pendingRefreshes = new Set();
let lastRefreshCheckTime = 0;
const refreshQueue = [];
let isProcessingRefreshQueue = false;
let tokenSyncChannel = null;
let tokenSyncUserId = null;

const safeParse = value => {
  try {
    return JSON.parse(value || '{}');
  } catch {
    return {};
  }
};

const isStorageAvailable = () => typeof window !== 'undefined' && window.sessionStorage;
const getLocalStorage = () => {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const saveToStorage = (key, data) => {
  if (!isStorageAvailable()) return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(data || {}));
  } catch {
    // Ignore storage errors (quota exceeded, etc.)
  }
};

const stripSessionId = tokenInfo => {
  if (!tokenInfo || typeof tokenInfo !== 'object') return tokenInfo;
  const shareableTokenInfo = { ...tokenInfo };
  delete shareableTokenInfo.session_id;
  return shareableTokenInfo;
};

const stripSessionIds = tokens =>
  Object.fromEntries(
    Object.entries(tokens || {}).map(([key, tokenInfo]) => [key, stripSessionId(tokenInfo)]),
  );

const normalizeList = value => {
  const values = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/\s+/) : [];
  return [...new Set(values.map(item => String(item).trim()).filter(Boolean))].sort();
};

const canonicalizeAuthorizationServer = url => {
  try {
    const parsed = new URL(url);
    const pathname = parsed.pathname.replace(/\/+$/, '');
    return `${parsed.protocol.toLowerCase()}//${parsed.host.toLowerCase()}${pathname}`;
  } catch {
    return String(url || '')
      .trim()
      .replace(/\/+$/, '');
  }
};

const getServerOrigin = url => {
  try {
    return new URL(url).origin.toLowerCase();
  } catch {
    return '';
  }
};

const getAuthFamilyId = (serverUrl, authorizationServer) => {
  const serverOrigin = getServerOrigin(serverUrl);
  const canonicalAuthorizationServer = canonicalizeAuthorizationServer(authorizationServer);
  return serverOrigin && canonicalAuthorizationServer
    ? `${serverOrigin}|${canonicalAuthorizationServer}`
    : null;
};

/**
 * Check if a toolkit type is a pre-built MCP (e.g., mcp_github, mcp_context7)
 * @param {string} toolkitType - The toolkit type to check
 * @returns {boolean} True if it's a pre-built MCP type
 */
export const isPrebuildMcpType = toolkitType => {
  return (
    typeof toolkitType === 'string' &&
    toolkitType.startsWith(McpAuthConstants.MCP_PREBUILD_PREFIX) &&
    toolkitType !== McpSavedLoginConstants.MCP_LOGIN_TYPE &&
    toolkitType !== 'mcp' // 'mcp' alone is remote MCP, not pre-built
  );
};

/**
 * Check if a key is a credential-scoped composite key.
 * Composite keys have the form "<credential_uuid>:<url>" where <url> contains "://".
 * Used to isolate OAuth tokens per credential (e.g. two SharePoint credentials
 * sharing the same oauth_discovery_endpoint / tenant).
 * @param {string} key
 * @returns {boolean}
 */
const isCredentialScopedKey = key => {
  if (!key || !key.includes('://')) return false;
  // Split on the first "://" — if the prefix before it contains ':'
  // then there is a credential UUID before the URL scheme.
  // e.g. "abc-123:https" → prefix has ':', so it's composite.
  // e.g. "https" → no ':', plain URL.
  const prefix = key.split('://')[0];
  return prefix.includes(':');
};

/**
 * Get the storage key for MCP tokens/credentials.
 * For pre-built MCPs (mcp_github, etc.), uses toolkitType as key.
 * For credential-scoped keys (<uuid>:<url>), returns as-is (no canonicalization).
 * For all other MCPs (remote and config OAuth), uses canonicalized serverUrl as key.
 * @param {Object} params - Parameters object
 * @param {string} [params.serverUrl] - The MCP server URL
 * @param {string} [params.toolkitType] - The toolkit type (for pre-built MCPs)
 * @returns {string|null} The storage key or null if none provided
 */
export const getStorageKey = ({ serverUrl, toolkitType } = {}) => {
  // Pre-built MCP: use toolkitType as key (e.g., 'mcp_github')
  if (isPrebuildMcpType(toolkitType)) {
    return toolkitType;
  }
  // Credential-scoped composite key: return as-is so the backend can
  // match it by configuration_uuid:oauth_discovery_endpoint.
  if (serverUrl && isCredentialScopedKey(serverUrl)) {
    return serverUrl;
  }
  // Remote MCP and config OAuth: use canonicalized serverUrl as key
  if (serverUrl) {
    return canonicalizeServerUrl(serverUrl);
  }
  return null;
};

/**
 * Dispatch a custom event to notify components when MCP tokens change.
 * @param {string} keyOrServerUrl - The storage key (toolkitType or serverUrl) that changed
 * @param {'login' | 'logout'} type - The type of change
 */
const dispatchTokenChangeEvent = (keyOrServerUrl, type) => {
  if (typeof window === 'undefined') return;
  // Determine the canonical key: pre-built MCP types and credential-scoped
  // composite keys are used as-is; plain server URLs are canonicalized.
  let key;
  if (isPrebuildMcpType(keyOrServerUrl)) {
    key = keyOrServerUrl;
  } else if (isCredentialScopedKey(keyOrServerUrl)) {
    key = keyOrServerUrl;
  } else {
    key = canonicalizeServerUrl(keyOrServerUrl);
  }
  const event = new CustomEvent(McpAuthConstants.MCP_TOKEN_CHANGE_EVENT, {
    detail: { serverUrl: key, type },
  });
  window.dispatchEvent(event);
};

const loadFromStorage = key => {
  if (!isStorageAvailable()) return {};
  return safeParse(window.sessionStorage.getItem(key));
};

const saveAuthFamilies = families => saveToStorage(McpAuthConstants.MCP_AUTH_FAMILY_STORAGE_KEY, families);
const loadAuthFamilies = () => loadFromStorage(McpAuthConstants.MCP_AUTH_FAMILY_STORAGE_KEY);

const getFamilyStorageKey = ({ serverUrl, tokenStorageKey } = {}) => {
  if (tokenStorageKey && isPrebuildMcpType(tokenStorageKey)) return tokenStorageKey;
  return getStorageKey({ serverUrl: tokenStorageKey || serverUrl });
};

const postTokenSync = message => {
  try {
    tokenSyncChannel?.postMessage({ ...message, userId: tokenSyncUserId });
  } catch {
    // Cross-tab synchronization is best-effort when BroadcastChannel is unavailable.
  }
};

const notifyTokenUpsert = (key, tokenInfo) => {
  // MCP session IDs belong to one transport connection. Sharing them would
  // make two tabs address the same stateful MCP session.
  postTokenSync({ type: 'token_upsert', key, tokenInfo: stripSessionId(tokenInfo) });
  dispatchTokenChangeEvent(key, 'login');
};

const notifyTokenRemoval = key => {
  postTokenSync({ type: 'token_remove', key });
  dispatchTokenChangeEvent(key, 'logout');
};

export const getLogoutMarkerStorageKey = key =>
  key ? `${McpAuthConstants.MCP_LOGOUT_SYNC_STORAGE_KEY}:${key}` : null;

const loadLogoutMarker = key => {
  const storage = getLocalStorage();
  const markerKey = getLogoutMarkerStorageKey(key);
  if (!storage || !markerKey) return 0;
  try {
    const marker = Number(storage.getItem(markerKey));
    return Number.isFinite(marker) && marker > 0 ? marker : 0;
  } catch {
    // Storage access can be denied by browser privacy/security policy.
    return 0;
  }
};

const publishLogout = key => {
  const storage = getLocalStorage();
  const markerKey = getLogoutMarkerStorageKey(key);
  if (!storage || !markerKey) return;
  try {
    const previous = loadLogoutMarker(key);
    // Only logout timestamps are shared between tabs. OAuth tokens remain in
    // sessionStorage and are never copied through cross-tab storage. Each
    // credential has an independent key so concurrent logouts cannot overwrite
    // another credential's marker.
    storage.setItem(markerKey, String(Math.max(Date.now(), previous + 1)));
  } catch {
    // Cross-tab synchronization is best-effort when localStorage is unavailable.
  }
};

// Token storage
const saveTokens = tokens => saveToStorage(McpAuthConstants.MC_TOKENS_STORAGE_KEY, tokens);
export const loadTokens = () => {
  const storedTokens = loadFromStorage(McpAuthConstants.MC_TOKENS_STORAGE_KEY);
  const tokens = Object.fromEntries(
    Object.entries(storedTokens).filter(([key, tokenInfo]) => {
      const loggedOutAt = loadLogoutMarker(key);
      const issuedAt = Number(tokenInfo?.issued_at) || 0;
      return !loggedOutAt || issuedAt > loggedOutAt;
    }),
  );

  if (Object.keys(tokens).length !== Object.keys(storedTokens).length) saveTokens(tokens);
  return tokens;
};

// Credentials storage
const saveCredentials = credentials =>
  saveToStorage(McpAuthConstants.MCP_CREDENTIALS_STORAGE_KEY, credentials);
const loadCredentials = () => loadFromStorage(McpAuthConstants.MCP_CREDENTIALS_STORAGE_KEY);

// Ignored servers storage - servers that user chose to "continue" without auth
const saveIgnoredServers = servers =>
  saveToStorage(McpAuthConstants.MCP_IGNORED_SERVERS_STORAGE_KEY, servers);
const loadIgnoredServers = () => loadFromStorage(McpAuthConstants.MCP_IGNORED_SERVERS_STORAGE_KEY);

export const canonicalizeServerUrl = url => {
  // Credential-scoped composite keys ("<uuid>:<url>") must not be parsed as
  // a URL — the UUID prefix would be misinterpreted as a protocol scheme.
  if (isCredentialScopedKey(url)) return url;
  try {
    const parsed = new URL(url);
    const scheme = parsed.protocol.replace(':', '').toLowerCase();
    const host = parsed.hostname.toLowerCase();
    const port = parsed.port ? `:${parsed.port}` : '';
    // Normalize path: lowercase, collapse double slashes, strip trailing slash
    const rawPath = parsed.pathname || '/';
    const segments = rawPath.split('/').filter((seg, i) => i === 0 || seg !== '');
    const normalizedPath = segments.join('/').toLowerCase();
    const path = normalizedPath === '/' ? '' : normalizedPath;
    const canonical = `${scheme}://${host}${port}${path}`;
    return McpAuthConstants.MCP_DEPRECATED_URL_MAP[canonical] ?? canonical;
  } catch {
    return url.toLowerCase().replace(/\/$/, '');
  }
};

const buildAuthFamilyRegistration = ({
  serverUrl,
  tokenStorageKey,
  authorizationServers,
  resourceScopes,
} = {}) => {
  const authorizationServer = authorizationServers?.[0];
  const key = getFamilyStorageKey({ serverUrl, tokenStorageKey });
  const familyId = getAuthFamilyId(serverUrl, authorizationServer);
  if (!key || !familyId || isCredentialScopedKey(key)) return null;

  return {
    key,
    registration: {
      family_id: familyId,
      authorization_server: canonicalizeAuthorizationServer(authorizationServer),
      server_url: canonicalizeServerUrl(serverUrl),
      resource_scopes: normalizeList(resourceScopes),
    },
  };
};

const saveAuthFamilyRegistration = ({ key, registration }) => {
  const families = loadAuthFamilies();
  const savedRegistration = { ...families[key], ...registration };
  families[key] = savedRegistration;
  saveAuthFamilies(families);
  postTokenSync({ type: 'family_upsert', key, registration: savedRegistration });
  return savedRegistration;
};

const scopesAllowReuse = (sourceScopes, targetScopes) => {
  const required = normalizeList(targetScopes);
  const grantedScopes = normalizeList(sourceScopes);
  // Some same-origin MCP gateways advertise no resource scopes at all. Treat
  // that as compatible only with another unscoped family token; an explicitly
  // scoped token must never be widened to an endpoint with unknown scopes.
  if (required.length === 0) return grantedScopes.length === 0;
  const granted = new Set(grantedScopes);
  return required.every(scope => granted.has(scope));
};

/**
 * Reuse an active token for another MCP endpoint in the same auth family.
 * Families require both the advertised authorization server and MCP origin to
 * match. Endpoint keys remain distinct because the SDK resolves tokens by URL.
 */
export const reuseAuthFamilyToken = ({
  serverUrl,
  tokenStorageKey,
  authorizationServers,
  resourceScopes,
  rejectCurrentToken = true,
} = {}) => {
  const familyCandidate = buildAuthFamilyRegistration({
    serverUrl,
    tokenStorageKey,
    authorizationServers,
    resourceScopes,
  });
  if (!familyCandidate) return false;

  const { key } = familyCandidate;
  let { registration } = familyCandidate;
  const tokens = loadTokens();
  const families = loadAuthFamilies();
  const rejectedToken = tokens[key];

  // A 401 for a previously reused family token must fall back to OAuth instead
  // of copying the same rejected token back and retrying forever.
  if (rejectCurrentToken && rejectedToken?.auth_family_id === registration.family_id) {
    registration.rejected_issued_at = Number(rejectedToken.issued_at) || Date.now();
    families[key] = registration;
    delete tokens[key];
    saveTokens(tokens);
    saveAuthFamilies(families);
    notifyTokenRemoval(key);
  }

  const lastLogout = loadLogoutMarker(key);
  const candidate = Object.entries(tokens).find(([candidateKey, tokenInfo]) => {
    if (candidateKey === key || !tokenInfo?.access_token || isExpired(tokenInfo)) return false;
    if (tokenInfo.access_token === McpAuthConstants.MCP_CONNECTION_VERIFIED) return false;
    if (tokenInfo.auth_family_id !== registration.family_id) return false;
    const issuedAt = Number(tokenInfo.issued_at) || 0;
    if (issuedAt <= lastLogout || issuedAt <= Number(registration.rejected_issued_at || 0)) return false;
    return scopesAllowReuse(tokenInfo.resource_scopes, registration.resource_scopes);
  });
  if (!candidate) return false;

  const [, sourceToken] = candidate;
  // A challenge alone is not enough to persist a family member. Save it only
  // after a compatible token exists and this endpoint is actually reused.
  registration = saveAuthFamilyRegistration({ key, registration });
  const sharedToken = stripSessionId(sourceToken);
  tokens[key] = {
    ...sharedToken,
    resource_server_url: registration.server_url,
    resource_scopes: registration.resource_scopes,
  };
  saveTokens(tokens);
  notifyTokenUpsert(key, tokens[key]);
  return true;
};

const isExpired = tokenInfo => !!tokenInfo?.expires_at && Date.now() > Number(tokenInfo.expires_at);

const needsProactiveRefresh = tokenInfo => {
  if (!tokenInfo?.expires_at || !tokenInfo?.issued_at) return false;

  const expiresAt = Number(tokenInfo.expires_at);
  const issuedAt = Number(tokenInfo.issued_at);
  const totalLifetime = expiresAt - issuedAt;
  const threshold = issuedAt + totalLifetime * PROACTIVE_REFRESH_THRESHOLD;
  return Date.now() > threshold;
};

export const getTokenInfo = (serverUrl, toolkitType) => {
  const tokens = loadTokens();
  const key = getStorageKey({ serverUrl, toolkitType });
  if (!key) return null;
  return tokens[key] || null;
};

export const getSavedCredentials = (serverUrl, toolkitType) => {
  const credentials = loadCredentials();
  const key = getStorageKey({ serverUrl, toolkitType });
  if (!key) return null;
  return credentials[key] || null;
};

export const setSavedCredentials = ({ serverUrl, clientId, clientSecret, toolkitType } = {}) => {
  const credentials = loadCredentials();
  const key = getStorageKey({ serverUrl, toolkitType });
  if (!key) return;
  credentials[key] = { client_id: clientId, client_secret: clientSecret };
  saveCredentials(credentials);
};

export const removeSavedCredentials = (serverUrl, toolkitType) => {
  const credentials = loadCredentials();
  const key = getStorageKey({ serverUrl, toolkitType });
  if (!key) return;
  if (credentials[key]) {
    delete credentials[key];
    saveCredentials(credentials);
  }
};

export const getAccessToken = (serverUrl, toolkitType) => {
  return getAccessTokenFromTokens(loadTokens(), serverUrl, toolkitType);
};

export const getAccessTokenFromTokens = (tokens, serverUrl, toolkitType) => {
  const key = getStorageKey({ serverUrl, toolkitType });
  const tokenInfo = key ? tokens?.[key] : null;
  if (!tokenInfo || isExpired(tokenInfo)) return null;
  return tokenInfo.access_token || null;
};

// Reserve a short-lived check before starting it, so remounted cards do not
// repeatedly probe a server that rejected its configured headers.
export const claimAutomaticHeaderCheck = (projectId, toolkitId, serverUrl) => {
  const key = `${projectId}:${toolkitId}:${getStorageKey({ serverUrl })}`;
  const checks = loadFromStorage(McpAuthConstants.MCP_HEADER_CHECKED_STORAGE_KEY);
  const now = Date.now();
  if (Number(checks[key]) > now) return false;
  Object.entries(checks).forEach(([checkedKey, expiresAt]) => {
    if (Number(expiresAt) <= now) delete checks[checkedKey];
  });
  checks[key] = now + 5 * 60 * 1000;
  saveToStorage(McpAuthConstants.MCP_HEADER_CHECKED_STORAGE_KEY, checks);
  return true;
};

export const getRefreshToken = (serverUrl, toolkitType) => {
  const tokenInfo = getTokenInfo(serverUrl, toolkitType);
  return tokenInfo?.refresh_token || null;
};

export const getSessionId = (serverUrl, toolkitType) => {
  const tokenInfo = getTokenInfo(serverUrl, toolkitType);
  if (!tokenInfo || isExpired(tokenInfo)) return null;
  return tokenInfo.session_id || null;
};

export const needsRefresh = (serverUrl, toolkitType) => {
  const tokenInfo = getTokenInfo(serverUrl, toolkitType);
  if (!tokenInfo) return false;
  return (isExpired(tokenInfo) || needsProactiveRefresh(tokenInfo)) && !!tokenInfo.refresh_token;
};

export const setSessionId = (serverUrl, sessionId, toolkitType) => {
  const tokens = loadTokens();
  const key = getStorageKey({ serverUrl, toolkitType });
  if (!key) return;
  if (tokens[key]) {
    tokens[key].session_id = sessionId;
    saveTokens(tokens);
    notifyTokenUpsert(key, tokens[key]);
  }
};

export const setAccessToken = (
  serverUrl,
  accessToken,
  expiresInSec,
  sessionId,
  idToken,
  refreshToken,
  oauthMeta = {},
  toolkitType,
) => {
  const tokens = loadTokens();
  const key = getStorageKey({ serverUrl, toolkitType });
  if (!key) return;
  const lastLogout = loadLogoutMarker(key);
  const now = Math.max(Date.now(), lastLogout + 1);
  const expiresAt = expiresInSec ? now + Number(expiresInSec) * 1000 : null;

  // Preserve existing metadata for refresh scenarios
  const existingToken = tokens[key] || {};

  // Helper to get value with fallback to existing
  const getOrExisting = field => oauthMeta[field] || existingToken[field];
  const getReference = field => (field in oauthMeta ? oauthMeta[field] : existingToken[field]);

  const authorizationServer = getOrExisting('authorization_server');
  const familyCandidate = authorizationServer
    ? buildAuthFamilyRegistration({
        serverUrl,
        tokenStorageKey: key,
        authorizationServers: [authorizationServer],
        resourceScopes: getOrExisting('resource_scopes'),
      })
    : null;
  // setAccessToken is reached only after a successful OAuth exchange or
  // refresh, so this is the first safe point to persist family membership.
  const familyRegistration = familyCandidate ? saveAuthFamilyRegistration(familyCandidate) : null;

  tokens[key] = {
    // Core token data
    access_token: accessToken,
    issued_at: Math.max(Number(oauthMeta.issued_at) || 0, now),
    expires_at: expiresAt,
    // Optional token data
    ...(sessionId && { session_id: sessionId }),
    ...(idToken && { id_token: idToken }),
    ...(refreshToken && { refresh_token: refreshToken }),
    // OAuth metadata for token refresh
    token_endpoint: getOrExisting('token_endpoint'),
    client_id: getOrExisting('client_id'),
    // The backend holds the secret of a referenced credential, so none from an earlier sign-in stays
    client_secret:
      oauthMeta.configuration_uuid && !oauthMeta.used_dcr ? undefined : getOrExisting('client_secret'),
    // A sign-in that states the reference replaces it (a typed-secret sign-in states none), so an old
    // reference never outlives it; a call that does not mention it keeps the stored one
    configuration_uuid: getReference('configuration_uuid'),
    configuration_project_id: getReference('configuration_project_id'),
    credential_type: getReference('credential_type'),
    project_id: getOrExisting('project_id'),
    toolkit_id: getOrExisting('toolkit_id'),
    used_dcr: getOrExisting('used_dcr'),
    // Store toolkit_type for pre-built MCPs to enable proper refresh
    toolkit_type: toolkitType || getOrExisting('toolkit_type'),
    // Additional OAuth metadata
    authorization_endpoint: getOrExisting('authorization_endpoint'),
    revocation_endpoint: getOrExisting('revocation_endpoint'),
    registration_endpoint: getOrExisting('registration_endpoint'),
    issuer: getOrExisting('issuer'),
    grant_types_supported: getOrExisting('grant_types_supported'),
    code_challenge_methods_supported: getOrExisting('code_challenge_methods_supported'),
    authorization_server: authorizationServer,
    resource_server_url: getOrExisting('resource_server_url') || canonicalizeServerUrl(serverUrl),
    resource_scopes: normalizeList(getOrExisting('resource_scopes')),
    resource: 'resource' in oauthMeta ? oauthMeta.resource : existingToken.resource,
    ...(familyRegistration?.family_id && { auth_family_id: familyRegistration.family_id }),
  };

  saveTokens(tokens);
  notifyTokenUpsert(key, tokens[key]);

  // Remove from ignored servers when a new token is provided.
  // For prebuilt MCPs the token is stored under toolkitType (e.g. 'mcp_github')
  // but addIgnoredServer stores the entry under the canonical server URL.
  // We must remove both keys so the ignored entry is always cleaned up.
  const ignoredServers = loadIgnoredServers();
  let ignoredChanged = false;
  if (ignoredServers[key]) {
    delete ignoredServers[key];
    ignoredChanged = true;
  }
  if (serverUrl) {
    const canonicalKey = canonicalizeServerUrl(serverUrl);
    if (canonicalKey !== key && ignoredServers[canonicalKey]) {
      delete ignoredServers[canonicalKey];
      ignoredChanged = true;
    }
  }
  if (ignoredChanged) {
    saveIgnoredServers(ignoredServers);
  }
};

export const logout = (serverUrl, toolkitType) => {
  const tokens = loadTokens();
  const key = getStorageKey({ serverUrl, toolkitType });
  if (!key) return;
  const familyId = tokens[key]?.auth_family_id;
  const keysToRemove = familyId
    ? Object.entries(tokens)
        .filter(([, tokenInfo]) => tokenInfo?.auth_family_id === familyId)
        .map(([tokenKey]) => tokenKey)
    : [key];

  keysToRemove.forEach(tokenKey => {
    delete tokens[tokenKey];
    publishLogout(tokenKey);
    notifyTokenRemoval(tokenKey);
  });
  saveTokens(tokens);
};

// Drops one key only: unlike logout, no auth-family sweep and no logout marker
export const removeToken = serverUrl => {
  const tokens = loadTokens();
  const key = getStorageKey({ serverUrl });
  if (!key || !tokens[key]) return false;
  delete tokens[key];
  saveTokens(tokens);
  notifyTokenRemoval(key);
  return true;
};

// A sign-in made before the credential existed is keyed by authority only; re-key it to the saved credential
export const moveToken = (fromKey, toKey) => {
  const tokens = loadTokens();
  const from = getStorageKey({ serverUrl: fromKey });
  const to = getStorageKey({ serverUrl: toKey });
  if (!from || !to || from === to || !tokens[from]) return false;
  tokens[to] = tokens[from];
  delete tokens[from];
  saveTokens(tokens);
  notifyTokenRemoval(from);
  notifyTokenUpsert(to, tokens[to]);
  return true;
};

// =============================================================================
// Refresh Queue Management
// =============================================================================

export const markRefreshPending = (serverUrl, toolkitType) => {
  const key = getStorageKey({ serverUrl, toolkitType });
  if (key) pendingRefreshes.add(key);
};

export const clearRefreshPending = (serverUrl, toolkitType) => {
  const key = getStorageKey({ serverUrl, toolkitType });
  if (key) pendingRefreshes.delete(key);
};

export const getServersNeedingRefresh = () => {
  const tokens = loadTokens();
  const serversToRefresh = [];

  Object.entries(tokens).forEach(([storageKey, tokenInfo]) => {
    // For pre-built MCPs, storageKey is the toolkit_type (e.g., 'mcp_github')
    // For remote MCPs, storageKey is the canonical server URL
    const hasRequiredFields =
      tokenInfo?.refresh_token && tokenInfo?.access_token && tokenInfo?.toolkit_id && tokenInfo?.project_id;
    const shouldRefresh = !isExpired(tokenInfo) && needsProactiveRefresh(tokenInfo);
    const notPending = !pendingRefreshes.has(storageKey);

    if (hasRequiredFields && shouldRefresh && notPending) {
      serversToRefresh.push(storageKey);
    }
  });

  return serversToRefresh;
};

const processRefreshQueue = async () => {
  if (isProcessingRefreshQueue || refreshQueue.length === 0) return;

  isProcessingRefreshQueue = true;

  while (refreshQueue.length > 0) {
    const storageKey = refreshQueue.shift();

    // Skip if already being processed
    if (pendingRefreshes.has(storageKey)) continue;

    try {
      triggerProactiveRefresh(storageKey);
    } catch {
      // Ignore errors - refresh is best-effort
    }

    // Delay between requests to avoid traffic storm
    if (refreshQueue.length > 0) {
      await new Promise(resolve => setTimeout(resolve, REFRESH_DELAY_BETWEEN_REQUESTS_MS));
    }
  }

  isProcessingRefreshQueue = false;
};

const addToRefreshQueue = storageKeys => {
  storageKeys.forEach(storageKey => {
    const alreadyQueued = refreshQueue.includes(storageKey);
    if (!alreadyQueued) {
      refreshQueue.push(storageKey);
    }
  });
};

export const getAllTokens = () => {
  const tokens = loadTokens();
  const result = {};

  // Collect tokens - BE expects Dict[str, Dict] (URL -> {access_token, session_id, refresh_token})
  // session_id is important for maintaining stateful MCP connections.
  // Expired tokens that still have a refresh_token are included (access_token: null) so the
  // BE can perform a token refresh before making API calls, without requiring re-authorization.
  Object.entries(tokens).forEach(([key, value]) => {
    if (!value?.access_token || value.access_token === McpAuthConstants.MCP_CONNECTION_VERIFIED) return;
    const expired = isExpired(value);
    // Skip expired tokens that have no refresh_token — BE can't do anything with them
    if (expired && !value.refresh_token) return;
    result[key] = {
      access_token: expired ? null : value.access_token,
      session_id: expired ? null : value.session_id || null,
      ...(value.refresh_token && { refresh_token: value.refresh_token }),
      // Runtime needs this non-secret provenance to validate that a token may
      // be reused for a sibling MCP endpoint before showing an auth guard.
      // The SDK recomputes the family from both URLs and checks resource scopes;
      // the label alone is never trusted.
      ...(value.auth_family_id && { auth_family_id: value.auth_family_id }),
      ...(value.authorization_server && { authorization_server: value.authorization_server }),
      ...(value.resource_server_url && { resource_server_url: value.resource_server_url }),
      ...(value.resource_scopes && { resource_scopes: normalizeList(value.resource_scopes) }),
      // Public client ID the token was issued to: runtime skips a token made with another app (#7149)
      ...(value.client_id && { client_id: value.client_id }),
    };
  });

  // Rate-limited refresh check
  const now = Date.now();
  if (now - lastRefreshCheckTime < REFRESH_CHECK_INTERVAL_MS) {
    return result;
  }
  lastRefreshCheckTime = now;

  // Trigger proactive refresh for near-expiry tokens (fire-and-forget)
  const serversToRefresh = getServersNeedingRefresh();
  if (serversToRefresh.length > 0) {
    addToRefreshQueue(serversToRefresh);

    processRefreshQueue();
  }

  return result;
};

/**
 * Add a server to the ignored list (user chose to continue without auth)
 * The server will be ignored until a valid token is provided
 */
export const addIgnoredServer = serverUrl => {
  const ignoredServers = loadIgnoredServers();
  const key = canonicalizeServerUrl(serverUrl);
  ignoredServers[key] = {
    ignored_at: Date.now(),
    server_url: serverUrl,
  };
  saveIgnoredServers(ignoredServers);
};

/**
 * Remove a server from the ignored list (called when new token is provided)
 */
export const removeIgnoredServer = serverUrl => {
  const ignoredServers = loadIgnoredServers();
  const key = canonicalizeServerUrl(serverUrl);
  if (ignoredServers[key]) {
    delete ignoredServers[key];
    saveIgnoredServers(ignoredServers);
  }
};

/**
 * Check if a server is in the ignored list
 */
export const isServerIgnored = serverUrl => {
  const ignoredServers = loadIgnoredServers();
  const key = canonicalizeServerUrl(serverUrl);
  return !!ignoredServers[key];
};

/**
 * Get all ignored servers
 */
export const getIgnoredServers = () => {
  const ignoredServers = loadIgnoredServers();
  return Object.keys(ignoredServers);
};

/**
 * Get filtered ignored MCP servers list.
 * Returns:
 * 1. All explicitly ignored servers that don't have valid tokens
 * 2. All MCP servers from the provided list that don't have valid tokens
 *
 * @param {string[]} mcpServerUrls - Optional list of MCP server URLs to check for valid tokens
 */
export const getFilteredIgnoredServers = (mcpServerUrls = []) => {
  const tokens = loadTokens();
  const authenticatedServerUrls = Object.keys(tokens);

  // Get all ignored servers from storage
  const ignoredServers = loadIgnoredServers();
  const allIgnoredServerUrls = Object.keys(ignoredServers);
  if (!allIgnoredServerUrls?.length) {
    return [];
  }

  // Filter out servers that now have valid tokens
  const ignoredWithoutTokens = allIgnoredServerUrls.filter(
    serverUrl =>
      !authenticatedServerUrls.some(
        authUrl => canonicalizeServerUrl(authUrl) === canonicalizeServerUrl(serverUrl),
      ),
  );

  // Also include MCP servers from the provided list that don't have valid tokens
  const mcpServersWithoutValidTokens = mcpServerUrls.filter(serverUrl => {
    if (!serverUrl) return false;
    // Check if this server has a valid (non-expired) token
    return getAccessToken(serverUrl) === null;
  });

  // Combine and deduplicate using canonical URLs
  const allIgnored = [...ignoredWithoutTokens];
  mcpServersWithoutValidTokens.forEach(url => {
    const canonicalUrl = canonicalizeServerUrl(url);
    if (!allIgnored.some(existing => canonicalizeServerUrl(existing) === canonicalUrl)) {
      allIgnored.push(url);
    }
  });

  return allIgnored;
};

/**
 * Returns MCP server URLs from the provided list that do not have a valid token.
 * Does NOT include servers from the localStorage ignored list.
 * Use this when you want to skip tools only for servers with no token, without
 * mixing in session-declined servers (which should be tracked separately).
 *
 * @param {string[]} mcpServerUrls - List of MCP server URLs to check
 * @returns {string[]} Server URLs that lack a valid access token
 */
export const getServersWithoutTokens = (mcpServerUrls = []) => {
  return mcpServerUrls.filter(serverUrl => {
    if (!serverUrl) return false;
    return getAccessToken(serverUrl) === null;
  });
};

/**
 * Clear all ignored servers
 */
export const clearIgnoredServers = () => {
  saveIgnoredServers({});
};

/**
 * Remove MCP credentials owned by the current Elitea login from this tab.
 * The owner marker lets a reloaded tab retain its own session while ensuring
 * that a different Elitea user never inherits the previous user's tokens.
 */
export const clearSessionAuthState = () => {
  if (!isStorageAvailable()) return;
  McpAuthConstants.MCP_SESSION_STORAGE_KEYS.forEach(key => window.sessionStorage.removeItem(key));
  pendingRefreshes.clear();
  refreshQueue.splice(0, refreshQueue.length);
  lastRefreshCheckTime = 0;
};

/**
 * Synchronize session-scoped MCP auth state between live same-origin tabs.
 * Tokens remain in sessionStorage and travel only through BroadcastChannel
 * while tabs belonging to the same authenticated Elitea user are open.
 */
export const startTokenSync = userId => {
  const syncUserId = String(userId ?? '').trim();
  if (!syncUserId || typeof window === 'undefined') return () => {};

  const storedOwner = window.sessionStorage.getItem(McpAuthConstants.MCP_TOKEN_OWNER_STORAGE_KEY);
  const hasUnownedAuthState = [
    McpAuthConstants.MC_TOKENS_STORAGE_KEY,
    McpAuthConstants.MCP_CREDENTIALS_STORAGE_KEY,
    McpAuthConstants.MCP_IGNORED_SERVERS_STORAGE_KEY,
    McpAuthConstants.MCP_AUTH_FAMILY_STORAGE_KEY,
  ].some(key => window.sessionStorage.getItem(key));
  if (storedOwner !== syncUserId && (storedOwner || hasUnownedAuthState)) {
    clearSessionAuthState();
  }
  window.sessionStorage.setItem(McpAuthConstants.MCP_TOKEN_OWNER_STORAGE_KEY, syncUserId);

  const BroadcastChannelImpl = window.BroadcastChannel || globalThis.BroadcastChannel;
  if (!BroadcastChannelImpl) return () => {};
  if (tokenSyncChannel && tokenSyncUserId === syncUserId) return () => {};
  tokenSyncChannel?.close();
  tokenSyncChannel = null;
  tokenSyncUserId = syncUserId;

  try {
    tokenSyncChannel = new BroadcastChannelImpl(
      `${McpAuthConstants.MCP_TOKEN_SYNC_CHANNEL}:${encodeURIComponent(syncUserId)}`,
    );
  } catch {
    tokenSyncUserId = null;
    return () => {};
  }

  const channel = tokenSyncChannel;

  tokenSyncChannel.onmessage = event => {
    const message = event?.data || {};
    if (message.userId !== tokenSyncUserId) return;

    if (message.type === 'request_state') {
      postTokenSync({
        type: 'state',
        tokens: stripSessionIds(loadTokens()),
        families: loadAuthFamilies(),
      });
      return;
    }

    if (message.type === 'state') {
      const tokens = loadTokens();
      const changedKeys = [];
      Object.entries(message.tokens || {}).forEach(([key, tokenInfo]) => {
        const shareableTokenInfo = stripSessionId(tokenInfo);
        const incomingIssuedAt = Number(tokenInfo?.issued_at) || 0;
        const currentIssuedAt = Number(tokens[key]?.issued_at) || 0;
        if (incomingIssuedAt > currentIssuedAt && incomingIssuedAt > loadLogoutMarker(key)) {
          tokens[key] = shareableTokenInfo;
          changedKeys.push(key);
        }
      });
      // Persist before notifying React listeners; event dispatch is synchronous
      // and listeners immediately read the token from sessionStorage.
      saveTokens(tokens);
      saveAuthFamilies({ ...loadAuthFamilies(), ...(message.families || {}) });
      changedKeys.forEach(key => dispatchTokenChangeEvent(key, 'login'));
      return;
    }

    if (message.type === 'token_upsert' && message.key && message.tokenInfo) {
      const tokens = loadTokens();
      const incomingIssuedAt = Number(message.tokenInfo.issued_at) || 0;
      const currentIssuedAt = Number(tokens[message.key]?.issued_at) || 0;
      if (incomingIssuedAt >= currentIssuedAt && incomingIssuedAt > loadLogoutMarker(message.key)) {
        tokens[message.key] = stripSessionId(message.tokenInfo);
        saveTokens(tokens);
        dispatchTokenChangeEvent(message.key, 'login');
      }
      return;
    }

    if (message.type === 'token_remove' && message.key) {
      const tokens = loadTokens();
      if (tokens[message.key]) {
        delete tokens[message.key];
        saveTokens(tokens);
      }
      dispatchTokenChangeEvent(message.key, 'logout');
      return;
    }

    if (message.type === 'family_upsert' && message.key && message.registration) {
      const families = loadAuthFamilies();
      families[message.key] = message.registration;
      saveAuthFamilies(families);
    }
  };

  postTokenSync({ type: 'request_state' });

  return () => {
    if (tokenSyncChannel !== channel) return;
    channel.close();
    tokenSyncChannel = null;
    tokenSyncUserId = null;
  };
};

/**
 * Start a background scheduler that proactively refreshes OAuth tokens before they expire.
 *
 * The scheduler runs independently of user activity — tokens are refreshed when they
 * cross the 75% lifetime threshold even when the user is idle (not sending messages).
 * This complements the per-message refresh check in getAllTokens(), which only fires
 * during active use.
 *
 * The interval matches REFRESH_CHECK_INTERVAL_MS (60 s) so both paths share the same
 * cadence. lastRefreshCheckTime is updated on each scheduler tick to prevent getAllTokens()
 * from issuing a duplicate refresh check within the same window.
 *
 * @returns {Function} Cleanup function that clears the interval (call on app unmount).
 */
export const startTokenRefreshScheduler = () => {
  if (!isStorageAvailable()) return () => {};

  const intervalId = setInterval(() => {
    const serversToRefresh = getServersNeedingRefresh();
    if (serversToRefresh.length > 0) {
      addToRefreshQueue(serversToRefresh);
      processRefreshQueue();
    }
    // Keep getAllTokens() rate-limiter in sync so it skips the next check
    // if the scheduler just ran, avoiding a double-refresh burst on message send.
    lastRefreshCheckTime = Date.now();
  }, REFRESH_CHECK_INTERVAL_MS);

  return () => clearInterval(intervalId);
};

/**
 * Mark a server/toolkit as "connection verified" for header-based auth MCP servers
 * that don't require OAuth tokens on the client side.
 * This stores a minimal marker that makes getAccessToken return truthy,
 * triggering UI updates via useMcpTokenChange.
 *
 * @param {string} serverUrl - The MCP server URL (for remote MCPs)
 * @param {string} [toolkitType] - The toolkit type (for pre-built MCPs like mcp_github)
 */
export const setConnectionVerified = (serverUrl, toolkitType) => {
  const tokens = loadTokens();
  const key = getStorageKey({ serverUrl, toolkitType });
  if (!key) return;

  // Only set if no existing token (don't overwrite real OAuth tokens)
  if (getAccessToken(serverUrl, toolkitType)) {
    return;
  }

  const lastLogout = loadLogoutMarker(key);
  const now = Math.max(Date.now(), lastLogout + 1);
  // Store a marker with a long expiry (24 hours) - this is just a "verified" flag
  // The actual auth is handled by backend headers
  tokens[key] = {
    access_token: McpAuthConstants.MCP_CONNECTION_VERIFIED,
    issued_at: now,
    expires_at: now + 24 * 60 * 60 * 1000, // 24 hours
    connection_verified: true,
    // Store toolkit_type for pre-built MCPs
    ...(toolkitType && { toolkit_type: toolkitType }),
  };

  saveTokens(tokens);

  notifyTokenUpsert(key, tokens[key]);

  // Remove from ignored servers
  const ignoredServers = loadIgnoredServers();
  if (ignoredServers[key]) {
    delete ignoredServers[key];
    saveIgnoredServers(ignoredServers);
  }
};
