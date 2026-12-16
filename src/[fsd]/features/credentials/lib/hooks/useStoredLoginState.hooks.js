import { useMemo } from 'react';

import { useSelector } from 'react-redux';

import { StoredLoginHelpers } from '@/[fsd]/features/credentials/lib/helpers';

import { getStoredLoginLookupKey, useStoredLoginCredentials } from './useStoredLoginCredentials.hooks.js';

const EMPTY_LIST = [];

/**
 * Login state of the Outlook, MS Teams, SharePoint and Dataverse toolkits an agent, pipeline or toolkit uses.
 *
 * "Connected" is the toolkit page's rule, `useStoredOAuthLogin`'s: a saved login on the credential that
 * validation did not reject (`loginExpired`). A login kept only in the browser is not one: it serves no
 * scheduled run, so the card offers the login that saves it on the credential.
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

  const items = useMemo(
    () =>
      entries.map((entry, index) => {
        const { toolkitType, loginExpired = false } = entry;
        const credential = credentials[getStoredLoginLookupKey(entryLookups[index])];
        return {
          ...entry,
          credential,
          label: StoredLoginHelpers.getCardStoredLoginConfig(toolkitType)?.label,
          isApplicable: StoredLoginHelpers.isStoredLoginCredential(toolkitType, credential),
          isConnected: StoredLoginHelpers.hasSavedLogin(credential) && !loginExpired,
        };
      }),
    [entries, entryLookups, credentials],
  );

  const firstLoggedOut = useMemo(() => items.find(item => item.isApplicable && !item.isConnected), [items]);

  return { items, firstLoggedOut };
};
