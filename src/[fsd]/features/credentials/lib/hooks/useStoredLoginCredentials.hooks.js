import { useEffect, useMemo } from 'react';

import { useDispatch, useSelector } from 'react-redux';

import { shallowEqual } from '@/[fsd]/shared/lib/utils';
import { configurationsApi } from '@/api/configurations';

const { getConfigurationsByType } = configurationsApi.endpoints;

const EMPTY_LIST = [];

/** Key of a lookup in the result of `useStoredLoginCredentials`. */
export const getStoredLoginLookupKey = ({ projectId, type, title }) => `${projectId}:${type}:${title}`;

/**
 * The credentials an agent, pipeline or toolkit points at, each fetched by its exact title.
 * A project can hold more credentials of a type than the first page of the list, so a lookup through the
 * list could miss the referenced one. The request is the one the credential's login bar makes, so both
 * share one cache entry and refetch together.
 *
 * @param {Array<{ projectId: number, type: string, title: string }>} [lookups]
 * @returns {Object<string, Object|undefined>} credential by `getStoredLoginLookupKey`
 */
export const useStoredLoginCredentials = (lookups = EMPTY_LIST) => {
  const dispatch = useDispatch();

  const requests = useMemo(
    () =>
      lookups.map(lookup => ({
        key: getStoredLoginLookupKey(lookup),
        args: { projectId: lookup.projectId, type: lookup.type, params: { elitea_title: lookup.title } },
        title: lookup.title,
      })),
    [lookups],
  );
  const requestsKey = JSON.stringify(requests.map(request => request.args));

  useEffect(() => {
    const subscriptions = JSON.parse(requestsKey).map(args =>
      dispatch(getConfigurationsByType.initiate(args)),
    );
    return () => subscriptions.forEach(subscription => subscription.unsubscribe());
  }, [dispatch, requestsKey]);

  return useSelector(
    state =>
      Object.fromEntries(
        requests.map(({ key, args, title }) => [
          key,
          getConfigurationsByType
            .select(args)(state)
            .data?.items?.find(item => item.elitea_title === title),
        ]),
      ),
    shallowEqual,
  );
};
