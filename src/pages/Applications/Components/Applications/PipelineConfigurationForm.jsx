import { memo, useMemo } from 'react';

import { useFormikContext } from 'formik';

import { Box } from '@mui/material';

import { AgentInput } from '@/[fsd]/features/agent/ui/agent-details/configurations';
import ApplicationAdvanceSettings from '@/[fsd]/features/agent/ui/agent-details/configurations/ApplicationAdvanceSettings';
import ApplicationEditorNotes from '@/[fsd]/features/agent/ui/agent-details/configurations/ApplicationEditorNotes';
import PipelineToolsSection from '@/[fsd]/features/pipelines/tool-picker/ui/PipelineToolsSection';
import { EntitySchedulesSection } from '@/[fsd]/widgets/entity-schedules-section';
import { PERMISSIONS, ViewMode } from '@/common/constants.js';
import ConversationStarters from '@/components/ConversationStarters';
import useCheckPermission from '@/hooks/useCheckPermission';
import ApplicationEditForm from '@/pages/Applications/Components/Applications/ApplicationEditForm';
import ApplicationInformation from '@/pages/Applications/Components/Applications/ApplicationInformation';

// PipelineToolsSection by file: the tool-picker barrel also exports the node pickers, which reach this form back

const PipelineConfigurationForm = memo(props => {
  const {
    applicationId,
    viewMode,
    containerStyle = {},
    isChatView = false,
    isCreateMode = false,
    entityProjectId,
    onSelectNode,
  } = props;
  // The saved name, not an unsaved edit, names the entity chip on the Schedules page
  const { initialValues, values } = useFormikContext();
  const { checkPermission } = useCheckPermission();
  const isDisabled = useMemo(
    () =>
      isCreateMode
        ? !checkPermission(PERMISSIONS.applications.create)
        : viewMode !== ViewMode.Owner || !checkPermission(PERMISSIONS.applications.update),
    [isCreateMode, viewMode, checkPermission],
  );

  const styles = useMemo(() => pipelineConfigurationFormStyles(isChatView), [isChatView]);

  return (
    <Box sx={containerStyle}>
      {!isChatView && <ApplicationEditForm disabled={isDisabled} />}
      <PipelineToolsSection
        style={styles.applicationTools}
        disabled={isDisabled}
        applicationId={applicationId}
        entityProjectId={entityProjectId}
        onSelectNode={onSelectNode}
      />
      <AgentInput.WelcomeMessageInput disabled={isDisabled} />
      <ConversationStarters
        disabled={isDisabled}
        style={styles.conversationStarters}
      />
      <EntitySchedulesSection
        style={styles.information}
        entityType="pipeline"
        entityId={applicationId}
        entityName={initialValues?.name}
        versionId={values?.version_details?.id}
        versionName={values?.version_details?.name}
        isChatView={isChatView}
      />
      <EntitySchedulesSection
        kind="webhook"
        style={styles.information}
        entityType="pipeline"
        entityId={applicationId}
        entityName={initialValues?.name}
        versionId={values?.version_details?.id}
        versionName={values?.version_details?.name}
        isChatView={isChatView}
      />
      <ApplicationAdvanceSettings
        style={styles.advanceSettings}
        disabled={isDisabled}
        stepLimitTestId="pipeline-step-limit-input"
      />
      <ApplicationEditorNotes
        style={styles.editorNotes}
        disabled={isDisabled}
        sectionTestId="pipeline-editor-notes-section"
        notesInputTestId="pipeline-editor-notes-input"
      />
      {!isCreateMode && (
        <ApplicationInformation
          style={styles.information}
          showPipeline
        />
      )}
    </Box>
  );
});

PipelineConfigurationForm.displayName = 'PipelineConfigurationForm';

/** @type {MuiSx} */
const pipelineConfigurationFormStyles = isChatView => ({
  applicationTools: {
    marginTop: !isChatView ? '1rem' : 0,
  },
  conversationStarters: {
    marginTop: '1rem',
  },
  advanceSettings: {
    marginTop: '1rem',
  },
  editorNotes: {
    marginTop: '1rem',
  },
  information: {
    marginTop: '1rem',
  },
});

export default PipelineConfigurationForm;
