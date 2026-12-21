import { useCallback, useMemo, useState } from 'react';

import { useSelector } from 'react-redux';

import { useImport } from '@/[fsd]/entities/import-wizard/lib/hooks';
import { AiEditPipelineConstants } from '@/[fsd]/features/pipelines/ai-edit-pipeline';
import { useSkillImport } from '@/[fsd]/features/skill/lib/hooks';
import { useProjectType } from '@/[fsd]/shared/lib/hooks';
import {
  BUILD_WITH_AI_KINDS,
  IMPORT_KINDS,
  SECTION_PAGE_CONFIG,
} from '@/[fsd]/widgets/section-page/lib/constants/sectionPage.constants';
import { PERMISSIONS, PUBLIC_PROJECT_ID } from '@/common/constants';
import useCheckPermission from '@/hooks/useCheckPermission';

import { useSectionCreateNavigation } from './useSectionCreateNavigation.hooks';

export const useSectionAddActions = sectionKey => {
  const { checkPermission } = useCheckPermission();
  const { isPublic } = useProjectType();
  const { personal_project_id: personalProjectId } = useSelector(state => state.user);
  const { projects } = useSelector(state => state.settings);
  const { openFileDialog } = useImport();
  const skillImport = useSkillImport();
  const { openFileDialog: openSkillFileDialog } = skillImport;
  const [isBuildWithAiOpen, setIsBuildWithAiOpen] = useState(false);
  const { navigateToCreate } = useSectionCreateNavigation(sectionKey);

  const { createPermission, importKind, importPermission, buildWithAi } = SECTION_PAGE_CONFIG[sectionKey];

  // As the old create button: nothing to create into for a user without a personal project in Public
  const isCreationBlocked = isPublic && !personalProjectId;
  const hasOwnProject = useMemo(
    () => Boolean(projects?.some(({ id }) => id != PUBLIC_PROJECT_ID)),
    [projects],
  );

  const canCreate = !isCreationBlocked && (!createPermission || checkPermission(createPermission));
  const canImport = Boolean(importKind) && hasOwnProject && (isPublic || checkPermission(importPermission));
  const canBuildWithAi =
    Boolean(buildWithAi) && !isCreationBlocked && checkPermission(PERMISSIONS.applications.update);

  const onNew = useCallback(() => navigateToCreate(), [navigateToCreate]);

  const onImport = useCallback(() => {
    if (importKind === IMPORT_KINDS.skill) openSkillFileDialog();
    else openFileDialog();
  }, [importKind, openFileDialog, openSkillFileDialog]);

  const onBuildWithAi = useCallback(() => {
    // The pipeline window writes into the create page's form, so it opens there
    if (buildWithAi === BUILD_WITH_AI_KINDS.pipeline) {
      navigateToCreate({ [AiEditPipelineConstants.OPEN_BUILD_WITH_AI_STATE_KEY]: true });
      return;
    }
    setIsBuildWithAiOpen(true);
  }, [buildWithAi, navigateToCreate]);

  const onCloseBuildWithAi = useCallback(() => setIsBuildWithAiOpen(false), []);

  return {
    canCreate,
    canImport,
    canBuildWithAi,
    onNew,
    onImport,
    onBuildWithAi,
    isBuildWithAiOpen,
    onCloseBuildWithAi,
    skillImport,
  };
};
