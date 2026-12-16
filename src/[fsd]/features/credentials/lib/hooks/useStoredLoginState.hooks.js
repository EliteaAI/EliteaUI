import { useEffect, useMemo, useState } from 'react';

import { useSelector } from 'react-redux';

import { StoredLoginHelpers } from '@/[fsd]/features/credentials/lib/helpers';
import { McpAuthConstants, McpAuthHelpers } from '@/[fsd]/features/mcp';

import { getStoredLoginLookupKey, useStoredLoginCredentials } from './useStoredLoginCredentials.hooks.js';

const EMPTY_LIST = [];

// Browser tokens change without any Redux action: read them again when this or another tab changes one
const useBrowserTokenVersion = keys => {
  const [version, setVersion] = useState(0);
  const hasKeys = keys.length > 0;

  useEffect(() => {
    if (!hasKeys) return undefined;
    const bump = () => setVersion(value => value + 1);
    window.addEventListener(McpAuthConstants.MCP_TOKEN_CHANGE_EVENT, bump);
    window.addEventListener('storage', bump);
    return () => {
      window.removeEventListener(McpAuthConstants.MCP_TOKEN_CHANGE_EVENT, bump);
      window.removeEventListener('storage', bump);
    };
  }, [hasKeys]);

  return version;
};

/**
 * Login state of the Outlook, MS Teams, SharePoint and Dataverse toolkits an agent, pipeline or toolkit uses.
 *
 * "Connected" is the toolkit page's rule: a saved login on the credential that validation did not reject.
 * For Outlook, Teams and SharePoint a browser token of this credential (`<credential uuid>:<oauth_discovery_endpoint>`)
 * counts as well. Dataverse never has one, its browser token is dropped once the login is saved.
 *
 * @param {Object} options
 * @param {Array<{ toolkitType: string, credentialRef: Object, loginExpired?: boolean }>} options.entries -
 *   toolkits to resolve; `credentialRef` is the toolkit setting pointing at the credential ({ elitea_title, private })
 * @param {number} options.projectId - project of the entity the toolkits belong to
 * @returns {{ items: Array<Object>, firstLoggedOut: Object|undefined }} `items` follows `entries`; an item has
 *   `credential`, `label`, `isApplicable` (a delegated credential was found) and `isConnected`
 */
export const useStoredLoginState = ({ entries = EMPTY_LIST, projectId }) => {
  const { personal_project_id } = useSelector(state => state.user);

  // Each credential is fetched by its exact title: a project can hold more of a type than one page of the list
  const entryLookups = useMemo(
    () =>
      entries.map(({ toolkitType, credentialRef }) => ({
        projectId: credentialRef?.private ? personal_project_id : projectId,
        type: StoredLoginHelpers.getCardStoredLoginConfig(toolkitType)?.configurationType ?? toolkitType,
        title: credentialRef?.elitea_title,
      })),
    [entries, personal_project_id, projectId],
  );
  const lookups = useMemo(
    () => entryLookups.filter(lookup => lookup.projectId && lookup.title),
    [entryLookups],
  );
  const credentials = useStoredLoginCredentials(lookups);

  const resolved = useMemo(
    () =>
      entries.map((entry, index) => {
        const credential = credentials[getStoredLoginLookupKey(entryLookups[index])];
        return {
          ...entry,
          credential,
          tokenKey: StoredLoginHelpers.getStoredLoginBrowserTokenKey(entry.toolkitType, credential),
        };
      }),
    [entries, entryLookups, credentials],
  );

  const tokenKeys = useMemo(() => resolved.map(item => item.tokenKey).filter(Boolean), [resolved]);
  const tokenVersion = useBrowserTokenVersion(tokenKeys);

  const items = useMemo(
    () =>
      resolved.map(item => {
        const { toolkitType, credential, tokenKey, loginExpired = false } = item;
        const hasSavedLogin = StoredLoginHelpers.hasSavedLogin(credential) && !loginExpired;
        const hasBrowserToken = Boolean(tokenKey) && McpAuthHelpers.getAccessToken(tokenKey) !== null;
        return {
          ...item,
          label: StoredLoginHelpers.getCardStoredLoginConfig(toolkitType)?.label,
          isApplicable: StoredLoginHelpers.isStoredLoginCredential(toolkitType, credential),
          isConnected: hasSavedLogin || hasBrowserToken,
        };
      }),
    // tokenVersion makes the memo read the browser tokens again after a change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [resolved, tokenVersion],
  );

  const firstLoggedOut = useMemo(() => items.find(item => item.isApplicable && !item.isConnected), [items]);

  return { items, firstLoggedOut };
};
