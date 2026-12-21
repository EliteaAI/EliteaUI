import { memo, useMemo } from 'react';

import { useFormikContext } from 'formik';
import { useSelector } from 'react-redux';

import { Box } from '@mui/material';

import { useRefetchAgentDetails } from '@/[fsd]/entities/application-tab-bar/lib/hooks';
import { ApplicationVersionSelect } from '@/[fsd]/entities/application-tab-bar/ui';
import { useHasPendingAiAttachments } from '@/[fsd]/features/agent/lib/hooks/useHasPendingAiAttachments.hooks';
import { TourTargetConstants } from '@/[fsd]/shared/lib/constants';
import {
  useFormDirtyExcluding,
  useIsFromPipelineDetail,
  useIsPipelineLayoutDirty,
  useSelectedProjectId,
  useViewMode,
} from '@/[fsd]/shared/lib/hooks';
import { Button } from '@/[fsd]/shared/ui';
import { PERMISSIONS, ViewMode } from '@/common/constants';
import useFromApplications from '@/hooks/application/useIsFromApplication';
import useCheckPermission from '@/hooks/useCheckPermission';
import ApplicationValidator from '@/pages/Applications/Components/Applications/ApplicationValidator';
import SaveApplicationButton from '@/pages/Applications/Components/Applications/SaveApplicationButton';
import SaveNewVersionButton from '@/pages/Applications/Components/Applications/SaveNewVersionButton';
import useDiscardApplicationChanges from '@/pages/Applications/useDiscardApplicationChanges';
import useIsPipelineYamlCodeDirty from '@/pages/Pipelines/useIsPipelineYamlCodeDirty';

const ApplicationTabBar = memo(props => {
  const { onSuccess, onDiscard } = props;
  const viewMode = useViewMode();

  const projectId = useSelectedProjectId();
  const { personal_project_id } = useSelector(state => state.user);

  const { values } = useFormikContext();
  const isFormDirtyExcluding = useFormDirtyExcluding();

  const styles = applicationTabBarStyles();

  const isYamlCodeDirty = useIsPipelineYamlCodeDirty();
  const isLayoutDirty = useIsPipelineLayoutDirty();
  // Tools and skills Edit with AI attached straight away: not in the form, but not saved yet either
  const hasPendingAttachments = useHasPendingAiAttachments(values?.version_details?.id);
  const isFromApplications = useFromApplications();
  const isFromPipeline = useIsFromPipelineDetail();
  const selectedProjectId = useSelectedProjectId();

  const { discardApplicationChanges } = useDiscardApplicationChanges(onDiscard);

  const { checkPermission } = useCheckPermission();
  const hasEditPermission = useMemo(
    () => checkPermission(PERMISSIONS.applications.update),
    [checkPermission],
  );

  const isPublic = useMemo(() => viewMode === ViewMode.Public, [viewMode]);
  const canEdit = !isPublic && hasEditPermission;

  useRefetchAgentDetails();

  return (
    <>
      <ApplicationValidator
        agentId={values?.id}
        projectId={selectedProjectId}
        isCreateMode={false}
      />
      <Box sx={styles.wrapper}>
        <Box
          sx={styles.centeredBlock}
          data-tour={TourTargetConstants.AGENT_TOUR_TARGET_IDS.versions}
        >
          <ApplicationVersionSelect
            enableVersionListAvatar={isFromApplications && isPublic && projectId !== personal_project_id}
            isFromPipeline={isFromPipeline}
            onSuccess={onSuccess}
          />
        </Box>
        <Box sx={styles.rightBlock}>
          {canEdit && (
            <>
              <SaveApplicationButton onSuccess={onSuccess} />
              <SaveNewVersionButton onSuccess={onSuccess} />
              <Button.DiscardButton
                dataTestId="discard-button"
                modalDataTestId="discard-confirm-modal"
                confirmButtonDataTestId="discard-confirm-button"
                disabled={
                  !isFormDirtyExcluding && !isYamlCodeDirty && !isLayoutDirty && !hasPendingAttachments
                }
                onDiscard={discardApplicationChanges}
              />
            </>
          )}
        </Box>
      </Box>
    </>
  );
});

ApplicationTabBar.displayName = 'ApplicationTabBar';

/** @type {MuiSx} */
const applicationTabBarStyles = () => ({
  wrapper: { display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%', gap: '.5rem' },
  centeredBlock: {
    flex: 1,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '.5rem',
  },
  rightBlock: {
    display: 'flex',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: '.5rem',
  },
});

export default ApplicationTabBar;
