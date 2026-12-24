import { store } from '@/[fsd]/shared/config';
import { mcpOAuthApi } from '@/api/mcpOAuth';
import { toolkitsApi } from '@/api/toolkits';
import RouteDefinitions, { getBasename } from '@/routes';

import { MCP_OAUTH_ERRORS } from '../constants/mcpAuthFlow.constants';
import * as McpAuthHelpers from './mcpAuth.helpers';
import * as McpAuthWindowHelpers from './mcpAuthWindow.helpers';
import * as McpCryptoHelpers from './mcpCrypto.helpers';
import * as McpDiscoveryHelpers from './mcpDiscovery.helpers';
import * as McpSavedLoginHelpers from './mcpSavedLogin.helpers';

const getRedirectUri = () => {
  const baseUrl = `${window.location.protocol}//${window.location.host}`;
  const basename = getBasename();
  return `${baseUrl}${basename}${RouteDefinitions.McpAuthPage}`;
};

// Detect Microsoft Entra (Azure AD) authorization endpoints across public and sovereign clouds.
// Covers login.microsoftonline.com/.us/.de, login.microsoft.com, and login.windows.net.
// The check runs against the parsed hostname, never a substring of the whole URL, so a
// lookalike such as `login.microsoft.com.attacker.test` or `attacker.test/?login.windows.net`
// cannot pass it.
const ENTRA_HOST_PATTERN = /^login\.microsoftonline\.[a-z]{2,}$/;

const ENTRA_HOSTS = ['login.microsoft.com', 'login.windows.net'];

export const isMicrosoftEntraEndpoint = authorizationEndpoint => {
  let hostname;
  try {
    hostname = new URL(authorizationEndpoint || '').hostname.toLowerCase();
  } catch {
    return false;
  }
  return (
    ENTRA_HOST_PATTERN.test(hostname) ||
    ENTRA_HOSTS.some(host => hostname === host || hostname.endsWith(`.${host}`))
  );
};

// A pre-registered OAuth app is sent no resource, as before #6688: monday.com rejects it from
// non-DCR clients ("Only DCR apps ... can use the resource parameter"), while its DCR clients require it.
const resourceIndicatorFor = ({ resourceMetadata, authorizationEndpoint, usedDCR }) =>
  usedDCR && !isMicrosoftEntraEndpoint(authorizationEndpoint)
    ? resourceMetadata?.resource || undefined
    : undefined;

const VAULT_REFERENCE_PATTERN = /^\{\{secret\.[^}]+\}\}$/;

// The server resolves a vault reference only for a saved toolkit, so the browser never replays one.
// A credential reference (uuid) stands for the stored secret; a DCR client has its own secret to send.
const secretForRefresh = (tokenInfo, clientSecret) => {
  if (tokenInfo?.oauth_app_id) return undefined;
  if (tokenInfo?.configuration_uuid && !tokenInfo?.used_dcr) return undefined;
  if (typeof clientSecret === 'string' && VAULT_REFERENCE_PATTERN.test(clientSecret.trim())) return undefined;
  return clientSecret || undefined;
};

const credentialReferenceOf = tokenInfo =>
  tokenInfo?.configuration_uuid
    ? {
        configuration_uuid: tokenInfo.configuration_uuid,
        configuration_project_id: tokenInfo.configuration_project_id,
        credential_type: tokenInfo.credential_type,
      }
    : {};

const resolveCredentials = (serverUrl, tokenInfo) => {
  const savedCredentials = McpAuthHelpers.getSavedCredentials(serverUrl);
  return {
    clientId: savedCredentials?.client_id || null,
    clientSecret: savedCredentials?.client_secret || null,
    tokenEndpoint: tokenInfo?.token_endpoint || null,
  };
};

const fetchToolkitCredentials = async tokenInfo => {
  try {
    const result = await store.dispatch(
      toolkitsApi.endpoints.toolkitsDetails.initiate({
        projectId: tokenInfo.project_id,
        toolkitId: tokenInfo.toolkit_id,
      }),
    );
    if (!result.error && result.data?.settings) {
      const { settings } = result.data;
      const { client_id, client_secret } = McpSavedLoginHelpers.getToolkitOAuthClient(settings);
      return { clientId: client_id, clientSecret: client_secret, tokenEndpoint: settings.token_endpoint };
    }
  } catch {
    // Ignore errors - credentials fetch is best-effort
  }
  return null;
};

const buildOAuthMetadata = (tokenInfo, clientId, clientSecret, projectId, toolkitId) => ({
  token_endpoint: tokenInfo.token_endpoint,
  client_id: clientId,
  client_secret: clientSecret,
  project_id: projectId || tokenInfo.project_id,
  toolkit_id: toolkitId || tokenInfo.toolkit_id,
  used_dcr: tokenInfo.used_dcr || undefined,
  oauth_app_id: tokenInfo.oauth_app_id,
  credential_type: tokenInfo.credential_type,
  configuration_uuid: tokenInfo.configuration_uuid,
  configuration_project_id: tokenInfo.configuration_project_id,
  authorization_endpoint: tokenInfo.authorization_endpoint,
  revocation_endpoint: tokenInfo.revocation_endpoint,
  registration_endpoint: tokenInfo.registration_endpoint,
  issuer: tokenInfo.issuer,
  grant_types_supported: tokenInfo.grant_types_supported,
  code_challenge_methods_supported: tokenInfo.code_challenge_methods_supported,
  authorization_server: tokenInfo.authorization_server,
  resource_server_url: tokenInfo.resource_server_url,
  resource_scopes: tokenInfo.resource_scopes,
  resource: tokenInfo.resource,
});

// Trigger proactive (fire-and-forget) token refresh for near-expiry tokens
export const triggerProactiveRefresh = serverUrl => {
  // Mark as pending to prevent duplicate refresh attempts
  McpAuthHelpers.markRefreshPending(serverUrl);

  // Get token info to find the token endpoint and toolkit_id
  const tokenInfo = McpAuthHelpers.getTokenInfo(serverUrl);
  if (!tokenInfo?.refresh_token) {
    // Cannot refresh without refresh_token
    McpAuthHelpers.clearRefreshPending(serverUrl);
    return;
  }

  // Fire-and-forget async refresh
  (async () => {
    try {
      const credentials = resolveCredentials(serverUrl, tokenInfo);
      let { clientId, clientSecret, tokenEndpoint } = credentials;

      // When DCR was used, the stored client_id and client_secret are the dynamically
      // registered credentials — never overwrite them with toolkit DB values.
      if (!tokenInfo?.used_dcr) {
        // Try fetching from toolkit API if no credentials found
        if (!clientId && tokenInfo?.toolkit_id && tokenInfo?.project_id) {
          const apiCredentials = await fetchToolkitCredentials(tokenInfo);
          if (apiCredentials) {
            clientId = apiCredentials.clientId;
            clientSecret = apiCredentials.clientSecret;
            tokenEndpoint = apiCredentials.tokenEndpoint || tokenEndpoint;
          }
        }

        // Fallback to stored token info
        if (!clientId && tokenInfo?.client_id) {
          clientId = tokenInfo.client_id;
          clientSecret = clientSecret || tokenInfo.client_secret;
        }
      } else {
        // DCR: always use the stored dynamic credentials — never fall back to the toolkit DB
        // values, because the DB holds the developer-app secret which is a different OAuth client.
        // clientSecret may be null when the DCR client was registered as a true public client.
        clientId = tokenInfo.client_id || clientId;
        clientSecret = tokenInfo.client_secret;
      }

      if (!tokenEndpoint) {
        // eslint-disable-next-line no-console
        console.debug(`Skipping proactive refresh for ${serverUrl}: no token_endpoint`);
        return;
      }

      const refreshSecret = secretForRefresh(tokenInfo, clientSecret);
      const requestBody = {
        projectId: tokenInfo.project_id || 1,
        grant_type: 'refresh_token',
        refresh_token: tokenInfo.refresh_token,
        token_endpoint: tokenEndpoint,
        client_id: clientId || undefined,
        client_secret: refreshSecret,
        oauth_app_id: tokenInfo.oauth_app_id || undefined,
        credential_type: tokenInfo.oauth_app_id ? tokenInfo.credential_type : undefined,
        ...credentialReferenceOf(tokenInfo),
        toolkit_id: tokenInfo.toolkit_id,
        used_dcr: tokenInfo.used_dcr || undefined,
        resource: tokenInfo.resource,
      };

      const tokenResult = await store.dispatch(
        mcpOAuthApi.endpoints.refreshMcpOAuthToken.initiate(requestBody),
      );

      if (tokenResult.error) {
        // eslint-disable-next-line no-console
        console.warn(`Proactive MCP token refresh failed for ${serverUrl}:`, tokenResult.error);
        // Don't logout on proactive refresh failure - token may still be valid
        return;
      }

      const tokenJson = tokenResult.data;
      if (tokenJson?.access_token) {
        const canonicalServer = McpAuthHelpers.canonicalizeServerUrl(serverUrl);
        const sessionId =
          tokenJson.session_id || tokenInfo.session_id || McpCryptoHelpers.generateSessionId();

        McpAuthHelpers.setAccessToken(
          canonicalServer,
          tokenJson.access_token,
          tokenJson.expires_in,
          sessionId,
          tokenJson.id_token,
          tokenJson.refresh_token || tokenInfo.refresh_token,
          buildOAuthMetadata(tokenInfo, clientId, refreshSecret),
        );
        // eslint-disable-next-line no-console
        console.debug(`Proactively refreshed MCP token for ${serverUrl}`);
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.warn(`Proactive MCP token refresh error for ${serverUrl}:`, error.message);
    } finally {
      McpAuthHelpers.clearRefreshPending(serverUrl);
    }
  })();
};

export const refreshAccessToken = async options => {
  const { serverUrl, tokenEndpoint, clientId, clientSecret, projectId, toolkitId, usedDcr } = options;

  const refreshToken = McpAuthHelpers.getRefreshToken(serverUrl);
  if (!refreshToken) {
    throw new Error('No refresh token available');
  }

  const canonicalServer = McpAuthHelpers.canonicalizeServerUrl(serverUrl);
  const storedToken = McpAuthHelpers.getTokenInfo(serverUrl) || {};
  const { oauth_app_id: oauthAppId, credential_type: credentialType, resource } = storedToken;
  const refreshSecret = secretForRefresh(
    { ...storedToken, used_dcr: usedDcr || storedToken.used_dcr },
    clientSecret,
  );
  const credentialReference = credentialReferenceOf(storedToken);

  const requestBody = {
    projectId: projectId || 1,
    token_endpoint: tokenEndpoint,
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: clientId || undefined,
    client_secret: refreshSecret,
    oauth_app_id: oauthAppId || undefined,
    credential_type: oauthAppId ? credentialType : undefined,
    ...credentialReference,
    toolkit_id: toolkitId || undefined,
    used_dcr: usedDcr || undefined,
    resource,
  };

  const tokenResult = await store.dispatch(mcpOAuthApi.endpoints.refreshMcpOAuthToken.initiate(requestBody));

  if (tokenResult.error) {
    const errorData = tokenResult.error.data || tokenResult.error;
    // Clear stored tokens if refresh fails (token may be revoked)
    McpAuthHelpers.logout(serverUrl);
    throw new Error(errorData.error_description || errorData.error || 'Token refresh failed');
  }

  const tokenJson = tokenResult.data;

  if (!tokenJson.access_token) {
    throw new Error('No access token received from token refresh');
  }

  // Get existing session ID or generate new one
  const existingTokenInfo = McpAuthHelpers.getTokenInfo(serverUrl);
  const sessionId =
    tokenJson.session_id || existingTokenInfo?.session_id || McpCryptoHelpers.generateSessionId();

  // Store new tokens (refresh_token may or may not be returned - keep old one if not)
  McpAuthHelpers.setAccessToken(
    canonicalServer,
    tokenJson.access_token,
    tokenJson.expires_in,
    sessionId,
    tokenJson.id_token,
    tokenJson.refresh_token || refreshToken, // Keep old refresh token if not returned
    {
      token_endpoint: tokenEndpoint,
      client_id: clientId,
      client_secret: refreshSecret,
      oauth_app_id: oauthAppId,
      credential_type: oauthAppId ? credentialType : undefined,
      ...credentialReference,
      project_id: projectId,
      toolkit_id: toolkitId,
      used_dcr: usedDcr || undefined,
    },
  );

  return tokenJson;
};

export const getValidAccessToken = async options => {
  const { serverUrl, tokenEndpoint, clientId, clientSecret, projectId, toolkitId, usedDcr } = options;

  // Check if we have a valid token
  const accessToken = McpAuthHelpers.getAccessToken(serverUrl);
  if (accessToken && !McpAuthHelpers.needsRefresh(serverUrl)) {
    return accessToken;
  }

  // Try to refresh if we have a refresh token
  if (McpAuthHelpers.needsRefresh(serverUrl) && tokenEndpoint) {
    try {
      const result = await refreshAccessToken({
        serverUrl,
        tokenEndpoint,
        clientId,
        clientSecret,
        projectId,
        toolkitId,
        usedDcr,
      });
      return result.access_token;
    } catch (error) {
      // eslint-disable-next-line no-console
      console.warn('Failed to refresh MCP OAuth token:', error.message);
      // Return existing token if it hasn't fully expired yet
      const existingToken = McpAuthHelpers.getAccessToken(serverUrl);
      if (existingToken) {
        return existingToken;
      }
      return null;
    }
  }

  return accessToken;
};

// OIDC: re-consent so tokens carry current permissions. Entra: consent shows non-admins the admin screen,
// so offer the account picker instead (otherwise the browser's Microsoft session is reused silently)
export const getAuthorizationPrompt = (authorizationEndpoint, isOIDC) => {
  if (isMicrosoftEntraEndpoint(authorizationEndpoint)) return 'select_account';
  return isOIDC ? 'consent' : undefined;
};

const buildAuthorizationUrl = options => {
  const {
    authorizationEndpoint,
    clientId,
    redirectUri,
    state,
    nonce,
    codeChallenge,
    usePKCE,
    scope,
    isOIDC,
    prompt,
    resource,
    extraParams,
  } = options;

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    state,
  });

  if (usePKCE) {
    params.set('code_challenge', codeChallenge);
    params.set('code_challenge_method', 'S256');
  }

  if (isOIDC) {
    params.set('nonce', nonce);
  }

  if (scope) {
    params.set('scope', scope);
  }

  if (prompt) {
    params.set('prompt', prompt);
  }

  if (resource) {
    params.set('resource', resource);
  }

  if (extraParams) {
    // Provider extras never replace what the flow itself sets (state, PKCE, client, callback)
    Object.entries(extraParams).forEach(([key, value]) => {
      if (!params.has(key) || key === 'prompt') params.set(key, value);
    });
    // Atlassian Cloud rejected '+'-encoded spaces; %20 is valid for every provider
    return `${authorizationEndpoint}?${params.toString().replace(/\+/g, '%20')}`;
  }

  return `${authorizationEndpoint}?${params.toString()}`;
};

const waitForAuthorizationResult = (authWindow, state) => {
  return new Promise((resolve, reject) => {
    // Store cleanup function if needed
    return McpAuthWindowHelpers.createAuthorizationMonitor(authWindow, state, resolve, reject);
  });
};

export const withOfflineAccess = (scope, asMetadata) => {
  const scopes = (scope || '').split(/\s+/).filter(Boolean);
  if (!asMetadata?.scopes_supported?.includes('offline_access') || scopes.includes('offline_access')) {
    return scope;
  }
  return [...scopes, 'offline_access'].join(' ');
};

export const startMcpAuthFlow = async options => {
  const {
    serverUrl,
    resourceMetadata,
    oauthMetadata: providedOauthMetadata,
    clientId: initialClientId,
    clientSecret,
    scope,
    authWindow: initialAuthWindow,
    projectId,
    toolkitId,
    toolkitType, // Pre-built MCP type (e.g., 'mcp_github') - used as storage key
    oauthAppId, // Default app mode (#7149): the backend resolves this admin app's client and secret
    credentialType, // teams/outlook/sharepoint: the backend checks the app serves it
    // #7643/#7917: { configurationUuid, credentialType? } - the backend saves the login and returns no token
    saveLogin,
    // #7919 admin app sign-in only: { authorizeParams, pkce } from the app row, never from server metadata
    appSignIn,
    // { configurationUuid, configurationProjectId, credentialType } of a saved credential: the backend reads
    // its stored secret, so the vault reference of the form never leaves the browser
    credentialRef,
    onAuthCode, // called once the popup has returned the code, before the token exchange
  } = options;
  const signsInWithCredentialRef = Boolean(credentialRef?.configurationUuid) && !saveLogin;

  let clientId = initialClientId;
  let authWindow = initialAuthWindow;

  // Check if this is a pre-built MCP
  const isPrebuildMcp = McpAuthHelpers.isPrebuildMcpType(toolkitType);

  // For pre-built MCPs, serverUrl may not be provided (backend manages it)
  // For remote MCPs and config OAuth, serverUrl is required
  if (!serverUrl && !isPrebuildMcp) {
    throw new Error('Missing MCP server URL');
  }

  let shouldCloseOnError = false;

  // Open popup if not provided
  if (!authWindow) {
    authWindow = McpAuthWindowHelpers.openAuthPopup();
    if (!authWindow) {
      throw new Error(MCP_OAUTH_ERRORS.POPUP_BLOCKED + '. Please allow popups for this site and try again.');
    }
    shouldCloseOnError = true;
  }

  try {
    // Use metadata from mcp_authorization_required message (no frontend discovery)
    // Extract auth server metadata (must be provided by backend)
    const asMetadata = McpDiscoveryHelpers.extractAuthServerMetadata(resourceMetadata);

    const {
      authorization_endpoint: authorizationEndpoint,
      token_endpoint: tokenEndpoint,
      registration_endpoint: registrationEndpoint,
    } = asMetadata;

    // Check if server supports Dynamic Client Registration (DCR)
    const supportsDCR = Boolean(registrationEndpoint);

    // Track if we used DCR (needed for token exchange logic)
    let usedDCR = false;

    // Aha! MCP server categorically requires DCR-issued tokens — pre-registered OAuth
    // app credentials produce REST API tokens that the MCP endpoint will reject.
    const isAhaHost = u => {
      try {
        const h = new URL(u).hostname;
        return h === 'aha.io' || h.endsWith('.aha.io');
      } catch {
        return false;
      }
    };
    const requiresDCR = supportsDCR && (!clientId || [registrationEndpoint, serverUrl].some(isAhaHost));

    // dcrClientSecret holds any secret issued by the DCR registration.
    // Some providers (e.g. Aha!) still issue a client_secret even when
    // token_endpoint_auth_method=none — it must be sent during token exchange.
    let dcrClientSecret = null;

    if (requiresDCR) {
      // Flow 1: Server supports DCR (and either no client_id is set, or the server
      // mandates DCR regardless of pre-configured credentials, e.g. Aha!)
      // → Use Dynamic Client Registration flow via backend proxy
      const redirectUri = getRedirectUri();
      const dcrResult = await McpDiscoveryHelpers.registerDynamicClient(
        registrationEndpoint,
        redirectUri,
        projectId,
      );
      clientId = dcrResult.clientId;
      dcrClientSecret = dcrResult.clientSecret;
      usedDCR = true;
    } else if (!supportsDCR && !clientId) {
      // Flow 2: Server does NOT support DCR and no client credentials provided
      // → Cannot proceed, client must register manually and provide credentials
      // noinspection ExceptionCaughtLocallyJS
      throw new Error(
        MCP_OAUTH_ERRORS.MISSING_CLIENT_ID +
          '. Server does not support Dynamic Client Registration. Please register an OAuth application manually and provide client credentials.',
      );
    }
    // Flow 3: Client credentials provided (with or without DCR support)
    // → Use standard OAuth flow with provided credentials

    // Generate security parameters
    const state = McpCryptoHelpers.randomString(32);
    const nonce = McpCryptoHelpers.randomString(32);
    const redirectUri = getRedirectUri();
    const isOIDC = McpCryptoHelpers.isOIDCFlow(asMetadata);
    const resource = resourceIndicatorFor({ resourceMetadata, authorizationEndpoint, usedDCR });

    // Use PKCE if server supports it (regardless of client secret)
    // Many servers require PKCE even for confidential clients
    // PKCE is only applicable to the code flow
    const serverSupportsPKCE = asMetadata.code_challenge_methods_supported?.includes('S256');
    // An admin app whose provider refuses PKCE (Atlassian Cloud) says so; its secret stays in Main
    const usePKCE = appSignIn?.pkce === false ? false : serverSupportsPKCE || !clientSecret;
    let codeVerifier, codeChallenge;

    if (usePKCE) {
      codeVerifier = McpCryptoHelpers.randomString(64);
      codeChallenge = await McpCryptoHelpers.sha256(codeVerifier);
    }

    // Normalize scope; a saved login needs a refresh token, so ask for offline_access where the server offers it
    const normalizedScope = saveLogin
      ? withOfflineAccess(McpCryptoHelpers.normalizeScope(scope, isOIDC), asMetadata)
      : McpCryptoHelpers.normalizeScope(scope, isOIDC);

    const buildingOptions = {
      authorizationEndpoint,
      clientId,
      redirectUri,
      state,
      nonce,
      codeChallenge,
      usePKCE,
      scope: normalizedScope,
      isOIDC,
      prompt: appSignIn?.authorizeParams?.prompt ?? getAuthorizationPrompt(authorizationEndpoint, isOIDC),
      resource,
      extraParams: appSignIn?.authorizeParams,
    };
    // Build authorization URL
    const authUrl = buildAuthorizationUrl(buildingOptions);

    // Navigate popup to auth URL
    McpAuthWindowHelpers.navigateAuthPopup(authWindow, authUrl);

    // Wait for authorization result (popup will return the authorization code or token via postMessage)
    const result = await waitForAuthorizationResult(authWindow, state);

    // Result should contain the authorization code from the popup
    if (!result.code) {
      // noinspection ExceptionCaughtLocallyJS
      throw new Error('No authorization code received from popup');
    }
    onAuthCode?.();

    // Determine which credentials to send:
    // - If we used DCR: Always send the dynamically registered client_id
    // - If pre-built MCP WITHOUT DCR: Don't send credentials (backend looks them up via toolkit_type)
    // - If remote MCP or a saved login: Send whatever credentials were provided (a saved login's own client wins)
    const shouldSendCredentials = usedDCR || !isPrebuildMcp || Boolean(saveLogin);

    // When DCR was used: send dcrClientSecret (issued during registration, may be null for
    // true public clients). Never fall back to the pre-configured developer-app clientSecret —
    // that secret belongs to a different OAuth client and will cause "unknown client".
    const effectiveClientSecret = usedDCR ? dcrClientSecret : clientSecret;

    // A DCR client has its own secret; the stored secret of a credential is read by the backend
    const keepsClientSecret = !oauthAppId && !(signsInWithCredentialRef && !usedDCR);
    const referencedCredentialType = signsInWithCredentialRef ? credentialRef.credentialType : undefined;

    const requestBody = {
      projectId: projectId || 1,
      token_endpoint: tokenEndpoint,
      grant_type: 'authorization_code',
      code: result.code,
      redirect_uri: redirectUri,
      // Send client_id only if: (1) we used DCR, or (2) it's not a pre-built MCP
      client_id: shouldSendCredentials ? clientId || undefined : undefined,
      // When DCR was used: send the secret issued during DCR (null for true public clients).
      // When DCR was NOT used: send pre-configured clientSecret (if any).
      client_secret:
        shouldSendCredentials && keepsClientSecret ? effectiveClientSecret || undefined : undefined,
      oauth_app_id: saveLogin?.credentialType ? undefined : oauthAppId || undefined,
      credential_type: saveLogin?.credentialType || (oauthAppId ? credentialType : referencedCredentialType),
      code_verifier: usePKCE ? codeVerifier : undefined,
      scope: normalizedScope || undefined,
      toolkit_id: toolkitId || undefined,
      toolkit_type: isPrebuildMcp ? toolkitType : undefined,
      used_dcr: usedDCR || undefined,
      resource,
      save_login: saveLogin ? true : undefined,
      configuration_uuid: saveLogin
        ? saveLogin.configurationUuid
        : signsInWithCredentialRef
          ? credentialRef.configurationUuid
          : undefined,
      configuration_project_id: signsInWithCredentialRef ? credentialRef.configurationProjectId : undefined,
    };
    const tokenResult = await store.dispatch(
      mcpOAuthApi.endpoints.exchangeMcpOAuthToken.initiate(requestBody),
    );

    if (tokenResult.error) {
      const errorData = tokenResult.error.data || tokenResult.error;
      // noinspection ExceptionCaughtLocallyJS
      throw new Error(errorData.error_description || errorData.error || 'Token exchange failed');
    }

    const tokenJson = tokenResult.data;
    // The saved login lives server-side only; nothing about it is kept in browser storage
    if (saveLogin) return tokenJson;

    if (!tokenJson.access_token) {
      // noinspection ExceptionCaughtLocallyJS
      throw new Error('No access token received from token exchange');
    }

    // Store token - don't generate session_id client-side
    // Session IDs should come from the MCP server during initialize, not be generated here
    // For SSE servers, the session_id will be generated when first connecting
    const sessionId = tokenJson.session_id || null;

    // Use storageKey for pre-built MCPs (toolkitType), serverUrl for remote MCPs and config OAuth
    McpAuthHelpers.setAccessToken(
      serverUrl,
      tokenJson.access_token,
      tokenJson.expires_in,
      sessionId,
      tokenJson.id_token,
      tokenJson.refresh_token,
      {
        // Core fields for token refresh
        token_endpoint: tokenEndpoint,
        client_id: clientId,
        client_secret: keepsClientSecret ? effectiveClientSecret : undefined,
        oauth_app_id: oauthAppId || undefined,
        credential_type: oauthAppId ? credentialType : referencedCredentialType,
        configuration_uuid: signsInWithCredentialRef ? credentialRef.configurationUuid : undefined,
        configuration_project_id: signsInWithCredentialRef ? credentialRef.configurationProjectId : undefined,
        project_id: projectId,
        toolkit_id: toolkitId,
        used_dcr: usedDCR || undefined,
        // Additional OAuth metadata from mcp_authorization_required message
        // These are useful for future operations (revocation, re-auth, etc.)
        ...(providedOauthMetadata && {
          authorization_endpoint: providedOauthMetadata.authorization_endpoint,
          revocation_endpoint: providedOauthMetadata.revocation_endpoint,
          registration_endpoint: providedOauthMetadata.registration_endpoint,
          issuer: providedOauthMetadata.issuer,
          grant_types_supported: providedOauthMetadata.grant_types_supported,
          code_challenge_methods_supported: providedOauthMetadata.code_challenge_methods_supported,
        }),
        authorization_server: resourceMetadata?.authorization_servers?.[0],
        resource_server_url: serverUrl,
        resource_scopes: normalizedScope,
        resource,
      },
      toolkitType, // Pass toolkitType for pre-built MCPs
    );

    return tokenJson;
  } catch (error) {
    if (shouldCloseOnError && authWindow && !authWindow.closed) {
      // Optionally close popup on error
    }
    throw error;
  }
};
