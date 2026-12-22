import { canonicalizeServerUrl } from './mcpAuth.helpers';

// A saved login only fits the server it was made for
export const isLoginForServer = (credential, serverUrl) =>
  Boolean(credential?.data?.url && serverUrl) &&
  canonicalizeServerUrl(credential.data.url) === canonicalizeServerUrl(serverUrl);

export const hasSavedMcpLogin = credential => Boolean(credential?.data?.saved_login);

export const getToolkitOAuthClient = ({ mcp_login_configuration, client_id, client_secret, scopes } = {}) =>
  mcp_login_configuration?.elitea_title ? {} : { client_id, client_secret, scopes };

// A client the server registered for us (DCR) is not a configured one: each login registers afresh
export const getLoginOAuthClient = credential => {
  const { client_id, client_secret, used_dcr, scopes } = credential?.data ?? {};
  return {
    formClientId: used_dcr ? '' : client_id,
    hasStoredClientSecret: Boolean(!used_dcr && client_secret),
    formScopes: scopes,
  };
};
