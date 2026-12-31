import { useCallback, useContext } from 'react';

import { FormikContext } from 'formik';
import { useNavigate } from 'react-router-dom';

import { PrivateApplicationTabs, SearchParams, ViewMode } from '@/common/constants';
import useNavBlocker from '@/hooks/useNavBlocker';

/**
 * What the Build with AI create hooks (agent, pipeline and skill) do once the entity exists:
 * - `releaseCreateForm` clears the create form the user typed into, so leaving it does not show the
 *   unsaved-changes prompt (EL-7637). The form is optional: the Agents, Pipelines and Skills lists have none.
 * - `redirectToEntity` opens the new entity's configuration under `basePath` (agents or pipelines route).
 */
export const useCreateFromDraftNavigation = () => {
  const navigate = useNavigate();
  // Optional: the lists have no create form around the modal
  const formik = useContext(FormikContext);
  const { setBlockNav } = useNavBlocker();

  const releaseCreateForm = useCallback(() => {
    if (formik) formik.resetForm({ values: formik.initialValues });
    setBlockNav(false);
  }, [formik, setBlockNav]);

  const redirectToEntity = useCallback(
    (basePath, entityId, name) => {
      const pathname = `${basePath}/${PrivateApplicationTabs[0]}/${entityId}`;
      const search = `${SearchParams.DestTab}=configuration&name=${encodeURIComponent(name)}&${SearchParams.ViewMode}=${ViewMode.Owner}`;
      setTimeout(() => {
        navigate(
          { pathname, search },
          {
            replace: true,
            state: {
              routeStack: [
                {
                  breadCrumb: name,
                  viewMode: ViewMode.Owner,
                  pagePath: `${pathname}?${search}`,
                },
              ],
            },
          },
        );
      }, 0);
    },
    [navigate],
  );

  return { releaseCreateForm, redirectToEntity };
};
