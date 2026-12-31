import { useCallback } from 'react';

import { useNavigate, useSearchParams } from 'react-router-dom';

import { useCreateFromDraftNavigation } from '@/[fsd]/entities/edit-entity-with-ai/lib/hooks/useCreateFromDraftNavigation.hooks';
import { useSkillCreateMutation } from '@/[fsd]/features/skill/api';
import { buildCreateSkillPayload } from '@/[fsd]/features/skill/lib/helpers';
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
      const result = await createSkill(
        buildCreateSkillPayload({
          projectId,
          name: values.name,
          description: values.description,
          instructions: values.instructions,
          versionDetails: formValues?.version_details,
        }),
      ).unwrap();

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
