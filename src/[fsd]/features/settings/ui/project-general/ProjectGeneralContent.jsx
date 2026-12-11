import { memo, useCallback, useRef } from 'react';

import { Box } from '@mui/material';

import { useCanDeleteProjectData } from '@/[fsd]/features/settings/lib/hooks';
import DrawerPageHeader from '@/[fsd]/features/settings/ui/drawer-page/DrawerPageHeader';
import DefaultModulesSettings from '@/[fsd]/features/settings/ui/project-general/DefaultModulesSettings';
import EvaluationSettings from '@/[fsd]/features/settings/ui/project-general/EvaluationSettings';
import HistoryEvaluationConsent from '@/[fsd]/features/settings/ui/project-general/HistoryEvaluationConsent';
import MonitoredAgentsSummary from '@/[fsd]/features/settings/ui/project-general/MonitoredAgentsSummary';
import WebSearchSettings from '@/[fsd]/features/settings/ui/project-general/WebSearchSettings';
import { ProjectBackupRestore } from '@/[fsd]/features/settings/ui/project-general/backup-restore';
import { ProjectDataDelete } from '@/[fsd]/features/settings/ui/project-general/delete-project-data';
import { ProjectParamsHeader } from '@/[fsd]/features/settings/ui/project-general/general';
import { ProjectAIConfigurations } from '@/[fsd]/features/settings/ui/project-general/project-ai-configurations';
import { AccordionConstants } from '@/[fsd]/shared/lib/constants';
import { useSelectedProjectName } from '@/[fsd]/shared/lib/hooks';
import { BasicAccordion } from '@/[fsd]/shared/ui/accordion';
import { EVAL_PERMISSIONS } from '@/[fsd]/widgets/evaluation/lib/constants';
import { PERMISSIONS } from '@/common/constants';
import useCheckPermission from '@/hooks/useCheckPermission';

import SettingsFormProvider from '../shared/SettingsFormProvider';
import { ChatConfigurationSection } from './chat-configuration';
import { RunWithoutAskingSetting, ScheduleNotificationsSection, WebhookRunCapSetting } from './schedules';

const ProjectGeneralContent = memo(() => {
  const styles = componentStyles();

  const { checkPermission } = useCheckPermission();
  const canViewProjectContext = checkPermission(PERMISSIONS.projectContext.view);
  const canListSchedules = checkPermission(PERMISSIONS.schedules.list);
  const canReadEvalDatasets = checkPermission(EVAL_PERMISSIONS.datasetRead);
  const isBackupRestoreAvailable =
    checkPermission(PERMISSIONS.projectBackup.download) || checkPermission(PERMISSIONS.projectBackup.restore);
  const canDeleteProjectData = useCanDeleteProjectData();
  const projectName = useSelectedProjectName();

  const backupSectionRef = useRef(null);
  const handleOpenBackup = useCallback(() => {
    backupSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  return (
    <Box sx={styles.root}>
      <DrawerPageHeader
        title="General"
        showBorder
      />

      <Box sx={styles.body}>
        <Box sx={styles.inner}>
          <BasicAccordion
            data-testid="project-general-section"
            showMode={AccordionConstants.AccordionShowMode.LeftMode}
            accordionSX={styles.accordionStyles}
            items={[
              {
                title: 'General',
                content: (
                  <Box>
                    <ProjectParamsHeader />
                  </Box>
                ),
              },
            ]}
          />
          <BasicAccordion
            data-testid="ai-configurations"
            showMode={AccordionConstants.AccordionShowMode.LeftMode}
            accordionSX={styles.accordionStyles}
            items={[
              {
                title: 'AI Configurations',
                content: (
                  <Box>
                    <ProjectAIConfigurations />
                  </Box>
                ),
              },
            ]}
          />
          <BasicAccordion
            data-testid="default-modules-section"
            showMode={AccordionConstants.AccordionShowMode.LeftMode}
            accordionSX={styles.accordionStyles}
            items={[
              {
                title: 'Default Modules',
                content: (
                  <Box sx={styles.containerStyles}>
                    <SettingsFormProvider FormContent={DefaultModulesSettings} />
                  </Box>
                ),
              },
            ]}
          />
          {canViewProjectContext && (
            <BasicAccordion
              data-testid="web-search-section"
              showMode={AccordionConstants.AccordionShowMode.LeftMode}
              accordionSX={styles.accordionStyles}
              items={[
                {
                  title: 'Web Search',
                  content: <WebSearchSettings />,
                },
              ]}
            />
          )}
          <BasicAccordion
            data-testid="chat-configuration-section"
            showMode={AccordionConstants.AccordionShowMode.LeftMode}
            accordionSX={styles.accordionStyles}
            items={[
              {
                title: 'Chat configuration',
                content: <ChatConfigurationSection />,
              },
            ]}
          />
          {canListSchedules && (
            <BasicAccordion
              data-testid="schedules-section"
              showMode={AccordionConstants.AccordionShowMode.LeftMode}
              accordionSX={styles.accordionStyles}
              items={[
                {
                  title: 'Schedules',
                  content: (
                    <Box sx={styles.stackedStyles}>
                      <ScheduleNotificationsSection />
                      <RunWithoutAskingSetting />
                      <WebhookRunCapSetting />
                    </Box>
                  ),
                },
              ]}
            />
          )}
          {canReadEvalDatasets && (
            <BasicAccordion
              data-testid="evaluation-section"
              showMode={AccordionConstants.AccordionShowMode.LeftMode}
              accordionSX={styles.accordionStyles}
              items={[
                {
                  title: 'Evaluation',
                  content: (
                    <Box sx={styles.stackedStyles}>
                      <EvaluationSettings />
                      <HistoryEvaluationConsent />
                      <MonitoredAgentsSummary />
                    </Box>
                  ),
                },
              ]}
            />
          )}
          {isBackupRestoreAvailable && (
            <Box ref={backupSectionRef}>
              <BasicAccordion
                data-testid="project-backup-restore-section"
                showMode={AccordionConstants.AccordionShowMode.LeftMode}
                accordionSX={styles.accordionStyles}
                items={[
                  {
                    title: 'Back Up & Restore',
                    content: (
                      <Box sx={styles.containerStyles}>
                        <ProjectBackupRestore />
                      </Box>
                    ),
                  },
                ]}
              />
            </Box>
          )}
          {canDeleteProjectData && (
            <BasicAccordion
              data-testid="project-data-delete-section"
              showMode={AccordionConstants.AccordionShowMode.LeftMode}
              accordionSX={styles.accordionStyles}
              items={[
                {
                  title: 'Delete Project Data',
                  content: (
                    <Box sx={styles.containerStyles}>
                      <ProjectDataDelete
                        projectName={projectName}
                        onOpenBackup={isBackupRestoreAvailable ? handleOpenBackup : undefined}
                      />
                    </Box>
                  ),
                },
              ]}
            />
          )}
        </Box>
      </Box>
    </Box>
  );
});

ProjectGeneralContent.displayName = 'ProjectGeneralContent';
export default ProjectGeneralContent;

/** @type {MuiSx} */
const componentStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    alignItems: 'center',
  },
  accordionStyles: {
    padding: '0 !important',
    background: 'transparent',
  },
  containerStyles: {
    display: 'flex',
    flexDirection: 'column',
  },
  stackedStyles: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  },
  loader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  body: {
    flex: 1,
    overflow: 'auto',
    minHeight: 0,
    width: '100%',
    display: 'flex',
    justifyContent: 'center',
  },
  inner: {
    padding: '1rem 1.5rem',
    paddingBottom: '2.375rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
    width: '100%',
    maxWidth: '46.875rem',
  },
  editorSection: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minHeight: 0,
    marginTop: '0.5rem',
  },
  editorHeader: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: '1rem',
    paddingBottom: '0.75rem',
  },
  editorText: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  toolbar: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    flexShrink: 0,
    alignSelf: 'center',
  },
});
