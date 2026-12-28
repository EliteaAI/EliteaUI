import { convertToValidEliteaTitle } from '@/common/configrationTitleUtils';

import { canonicalizeServerUrl } from './mcpAuth.helpers';

// A saved login only fits the server it was made for
export const isLoginForServer = (credential, serverUrl) =>
  Boolean(credential?.data?.url && serverUrl) &&
  canonicalizeServerUrl(credential.data.url) === canonicalizeServerUrl(serverUrl);

export const hasSavedMcpLogin = credential => Boolean(credential?.data?.saved_login);

export const findLoginForServer = (logins, serverUrl) => {
  const fitting = logins.filter(login => isLoginForServer(login, serverUrl));
  return fitting.find(hasSavedMcpLogin) ?? fitting[0];
};

export const getLoginName = serverName => (serverName ? `${serverName} login` : 'MCP login');

export const nameNewLogin = (serverName, logins) => {
  const taken = new Set(logins.map(login => login.elitea_title));
  const base = getLoginName(serverName);
  let label = base;
  for (let n = 2; taken.has(convertToValidEliteaTitle(label)); n += 1) label = `${base} ${n}`;
  return { label, elitea_title: convertToValidEliteaTitle(label) };
};

export const toLoginRef = (login, isPrivate, projectId) => ({
  private: isPrivate,
  elitea_title: login.elitea_title,
  configuration_uuid: login.uuid,
  configuration_project_id: login.project_id ?? projectId,
});

// The sign-in itself stores a registered client and the scopes, so only what the user typed counts
export const hasOwnOAuthSettings = settings =>
  !settings?.used_dcr &&
  Boolean(settings?.client_id || settings?.client_secret || (settings?.scopes && !settings?.saved_login));

export const isMcpLoginRef = loginRef => Boolean(loginRef?.elitea_title || loginRef?.configuration_uuid);

// A colleague's private reference stands for this user's own login of the same name
export const isColleaguesLogin = (loginRef, personalProjectId) =>
  Boolean(loginRef?.private && loginRef.configuration_project_id && personalProjectId) &&
  String(loginRef.configuration_project_id) !== String(personalProjectId);

// Runs find a login by uuid, so one re-created under the same name is not the linked one
export const findLinkedLogin = (logins, loginRef, personalProjectId) =>
  loginRef?.configuration_uuid && !isColleaguesLogin(loginRef, personalProjectId)
    ? logins?.find(login => login.uuid === loginRef.configuration_uuid)
    : logins?.find(login => login.elitea_title === loginRef?.elitea_title);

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
