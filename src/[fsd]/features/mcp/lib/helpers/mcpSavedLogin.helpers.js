import { canonicalizeServerUrl } from './mcpAuth.helpers';

// A saved login only fits the server it was made for
export const isLoginForServer = (credential, serverUrl) =>
  Boolean(credential?.data?.url && serverUrl) &&
  canonicalizeServerUrl(credential.data.url) === canonicalizeServerUrl(serverUrl);

export const hasSavedMcpLogin = credential => Boolean(credential?.data?.saved_login);

export const isMcpLoginRef = loginRef => Boolean(loginRef?.elitea_title || loginRef?.configuration_uuid);

export const hasLinkedMcpLogin = settings => isMcpLoginRef(settings?.mcp_login_configuration);

// A pre-configured server keeps its URL in the admin config, which its schema carries
export const withServerUrl = (toolkit, schema) => {
  const serverUrl = schema?.metadata?.mcp_server_url;
  return serverUrl ? { ...toolkit, settings: { ...toolkit?.settings, url: serverUrl } } : toolkit;
};

export const getToolkitOAuthClient = settings =>
  hasLinkedMcpLogin(settings)
    ? {}
    : {
        client_id: settings?.client_id,
        client_secret: settings?.client_secret,
        scopes: settings?.scopes,
      };

// A client the server registered for us (DCR) is not a configured one: each login registers afresh
export const getLoginOAuthClient = credential => {
  const { client_id, client_secret, used_dcr, scopes } = credential?.data ?? {};
  return {
    formClientId: used_dcr ? '' : client_id,
    hasStoredClientSecret: Boolean(!used_dcr && client_secret),
    formScopes: scopes,
  };
};
