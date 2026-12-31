import { useCallback } from 'react';

import { useNavigate, useSearchParams } from 'react-router-dom';

import { useCreateFromDraftNavigation } from '@/[fsd]/entities/edit-entity-with-ai/lib/hooks/useCreateFromDraftNavigation.hooks';
import { LATEST_VERSION_NAME } from '@/[fsd]/entities/version';
import { useSkillCreateMutation } from '@/[fsd]/features/skill/api';
import { toRunSettingsPayload } from '@/[fsd]/features/skill/lib/helpers';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { SearchParams, SkillsTabs } from '@/common/constants';
import RouteDefinitions from '@/routes';

/**
 * Creates the skill of a Build with AI draft, then either hands it to `onSkillCreated` (chat editor), goes
 * back to the agent that asked for a new skill (`returnUrl`), or opens the new skill.
 *
 * Before leaving the create page the form the user typed into is released, so leaving it does not show
 * the unsaved-changes prompt: the skill is already saved.
 */
export const useCreateSkillFromDraft = ({ onSkillCreated } = {}) => {
  const projectId = useSelectedProjectId();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { releaseCreateForm } = useCreateFromDraftNavigation();

  const [createSkill] = useSkillCreateMutation();

  const redirectToSkill = useCallback(
    (skillId, name) => {
      const pathname = `${RouteDefinitions.Skills}/${SkillsTabs[0]}/${skillId}`;
      setTimeout(() => {
        navigate(pathname, {
          replace: true,
          state: { routeStack: [{ breadCrumb: name, pagePath: pathname }] },
        });
      }, 0);
    },
    [navigate],
  );

  return useCallback(
    async ({ values, formValues }) => {
      // What the user already set on the create page (tags, icon, run settings) is kept
      const formDetails = formValues?.version_details || {};
      const runSettings = toRunSettingsPayload(formDetails.run_settings);

      const result = await createSkill({
        projectId,
        name: (values.name || '').trim(),
        description: (values.description || '').trim(),
        versions: [
          {
            name: LATEST_VERSION_NAME,
            instructions: values.instructions || '',
            tags: formDetails.tags || [],
            meta: formDetails.meta || {},
            ...(runSettings ? { run_settings: runSettings } : {}),
          },
        ],
      }).unwrap();

      // `onSkillCreated` stays the last step: in the chat editor it switches the editor to the new skill
      // and unmounts the caller
      if (onSkillCreated) {
        onSkillCreated(result);
        return;
      }

      releaseCreateForm();

      const returnUrl = searchParams.get(SearchParams.ReturnUrl);
      const sourceApplicationId = searchParams.get(SearchParams.SourceApplicationId);

      if (returnUrl && sourceApplicationId && result?.id) {
        const urlObj = new URL(decodeURIComponent(returnUrl), window.location.origin);
        urlObj.searchParams.set('newSkillId', String(result.id));

        setTimeout(() => {
          navigate({ pathname: urlObj.pathname, search: urlObj.search }, { replace: true });
        }, 0);

        return;
      }

      redirectToSkill(result.id, result.name);
    },
    [createSkill, projectId, releaseCreateForm, onSkillCreated, searchParams, navigate, redirectToSkill],
  );
};
