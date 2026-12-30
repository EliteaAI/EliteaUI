import { useCallback } from 'react';

import { AutoRoutingConstants } from '@/[fsd]/shared/lib/constants';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { defaultModelForSurface } from '@/[fsd]/shared/lib/utils';
import { useLazyListModelsQuery } from '@/api/configurations';

const { MODEL_SURFACES } = AutoRoutingConstants;
const PREFER_CACHED_RESULT = true;

/**
 * Gives a function that reads the project's default model for skills, when it is needed. Unlike `useSkillModels` it
 * waits for the models list, so a caller that loads data once (the compare) never works with a missing default. A list
 * that cannot be read gives `null`: the stored settings are then used as they are.
 */
export const useResolveDefaultSkillModel = () => {
  const projectId = useSelectedProjectId();
  const [fetchModels] = useLazyListModelsQuery();

  return useCallback(async () => {
    if (!projectId) return null;
    try {
      const modelsData = await fetchModels(
        { projectId, include_shared: true },
        PREFER_CACHED_RESULT,
      ).unwrap();
      return defaultModelForSurface(modelsData, MODEL_SURFACES.agent);
    } catch {
      return null;
    }
  }, [fetchModels, projectId]);
};
