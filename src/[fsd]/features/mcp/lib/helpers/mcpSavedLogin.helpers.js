import { canonicalizeServerUrl } from './mcpAuth.helpers';

// A saved login only fits the server it was made for
export const isLoginForServer = (credential, serverUrl) =>
  Boolean(credential?.data?.url && serverUrl) &&
  canonicalizeServerUrl(credential.data.url) === canonicalizeServerUrl(serverUrl);

export const hasSavedMcpLogin = credential => Boolean(credential?.data?.saved_login);

export const hasLinkedMcpLogin = settings => {
  const login = settings?.mcp_login_configuration;
  return Boolean(login?.elitea_title || login?.configuration_uuid);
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
