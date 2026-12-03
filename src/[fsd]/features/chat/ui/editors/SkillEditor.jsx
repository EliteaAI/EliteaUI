import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Box } from '@mui/material';

import { LATEST_VERSION_NAME } from '@/[fsd]/entities/version/lib/constants';
import { useSkillEditorDetails } from '@/[fsd]/features/chat/lib/hooks/useSkillEditorDetails.hooks';
import { useSkillEditorFiles } from '@/[fsd]/features/chat/lib/hooks/useSkillEditorFiles.hooks';
import BaseEditor from '@/[fsd]/features/chat/ui/editors/BaseEditor';
import EditorTabBar from '@/[fsd]/features/chat/ui/editors/EditorTabBar';
import SkillCanvasModelSelector from '@/[fsd]/features/chat/ui/editors/SkillCanvasModelSelector';
import SkillEditorCreateButton from '@/[fsd]/features/chat/ui/editors/SkillEditorCreateButton';
import SkillEditorSaveButton from '@/[fsd]/features/chat/ui/editors/SkillEditorSaveButton';
import {
  hasSkillChatModelOverride,
  hasSkillVersionMetaChanged,
  withDefaultSkillModel,
  withSkillVersionMeta,
  withoutSkillChatModel,
} from '@/[fsd]/features/skill/lib/helpers';
import { useSkillModels, useSkillValidationSchema } from '@/[fsd]/features/skill/lib/hooks';
import { CreateSkillForm, SkillFilesPane } from '@/[fsd]/features/skill/ui';
import FolderIcon from '@/components/Icons/FolderIcon';
import GearIcon from '@/components/Icons/GearIcon';

const SKILL_EDITOR_TABS = {
  configuration: 0,
  files: 1,
};

const buildInitialValues = (data, defaultModel) => ({
  id: data?.id ?? null,
  name: data?.name || '',
  description: data?.description || '',
  versions: data?.versions || [],
  meta: data?.meta || {},
  version_details: {
    id: data?.version_details?.id ?? null,
    name: data?.version_details?.name || data?.version?.name || LATEST_VERSION_NAME,
    tags: data?.version_details?.tags || data?.tags || [],
    instructions: data?.version_details?.instructions ?? data?.instructions ?? '',
    meta: data?.version_details?.meta || {},
    status: data?.version_details?.status ?? null,
    run_settings: withDefaultSkillModel(data?.version_details?.run_settings ?? null, defaultModel),
  },
});

const SkillEditor = memo(props => {
  const {
    skill,
    onCloseSkillEditor,
    isVisible,
    onDirtyStateChange,
    disableNavBlocking = false,
    onChangeSkillSettings,
    isNewConversation = false,
    isCreateMode = false,
    onSkillCreated,
  } = props;
  const skillId = skill?.entity_meta?.id;
  const [isDirty, setIsDirty] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const { data, error, isPublic } = useSkillEditorDetails(skill);

  const { defaultModel, isLoadingModels } = useSkillModels();
  const validationSchema = useSkillValidationSchema(data?.version_details?.instructions);
  const initialValues = useMemo(() => buildInitialValues(data, defaultModel), [data, defaultModel]);
  const isAwaitingSkillDetails = !!skillId && data?.id !== skillId;
  const pinnedVersionId = skill?.entity_settings?.version_id;
  const isAwaitingPinnedVersion = !!pinnedVersionId && data?.version_details?.id !== pinnedVersionId;
  const {
    files,
    scope,
    readOnly,
    error: filesError,
    isLoading: isLoadingFiles,
  } = useSkillEditorFiles({
    details: isAwaitingSkillDetails || isAwaitingPinnedVersion ? undefined : data,
    detailsError: error,
    isPublic,
  });

  const [activeTab, setActiveTab] = useState(SKILL_EDITOR_TABS.configuration);
  const isFilesTab = !isCreateMode && activeTab === SKILL_EDITOR_TABS.files;
  const onChangeTab = useCallback((_event, nextTab) => setActiveTab(nextTab), []);
  const [openFilePath, setOpenFilePath] = useState(null);
  const onOpenFile = useCallback(path => {
    setOpenFilePath(path);
    setActiveTab(SKILL_EDITOR_TABS.files);
  }, []);
  const tabs = useMemo(
    () => [
      { label: 'Settings', icon: <GearIcon />, testId: 'skill-canvas-tab-configuration' },
      {
        label: filesError || isLoadingFiles ? 'Files' : `Files – ${files.length}`,
        icon: <FolderIcon />,
        testId: 'skill-canvas-tab-files',
      },
    ],
    [files.length, filesError, isLoadingFiles],
  );

  useEffect(() => {
    setActiveTab(SKILL_EDITOR_TABS.configuration);
    setOpenFilePath(null);
  }, [skillId]);

  const styles = skillEditorStyles();

  const onDirtyStateChangeRef = useRef(onDirtyStateChange);

  useEffect(() => {
    onDirtyStateChangeRef.current = onDirtyStateChange;
  }, [onDirtyStateChange]);

  useEffect(() => () => onDirtyStateChangeRef.current?.(false), []);

  const onSkillSaved = useCallback(
    (savedValues, isModelChanged) => {
      if (!onChangeSkillSettings || !skill) return;
      const dropsChatModel = isModelChanged && hasSkillChatModelOverride(skill.entity_settings);
      const savedVersion = savedValues?.version_details;
      const changesVersionMeta =
        savedVersion?.id === skill.entity_settings?.version_id &&
        hasSkillVersionMetaChanged(skill.meta, savedVersion);
      if (!dropsChatModel && !changesVersionMeta) return;
      const participant = dropsChatModel ? withoutSkillChatModel(skill) : skill;
      onChangeSkillSettings(
        changesVersionMeta
          ? { ...participant, meta: withSkillVersionMeta(skill.meta, savedVersion) }
          : participant,
        true,
        { persist: dropsChatModel },
      );
    },
    [onChangeSkillSettings, skill],
  );

  return (
    <BaseEditor
      isVisible={isVisible}
      isDirty={isDirty}
      setIsDirty={setIsDirty}
      onDirtyStateChange={onDirtyStateChange}
      disableNavBlocking={disableNavBlocking}
      onClose={onCloseSkillEditor}
      title={isCreateMode ? 'Create New Skill' : skill?.name || skill?.meta?.name || 'Skill'}
      titleField="name"
      initialValues={initialValues}
      validationSchema={validationSchema}
      error={error}
      isPublic={isPublic}
      formContent={
        isCreateMode ? null : (
          <EditorTabBar
            tabs={tabs}
            value={activeTab}
            onChange={onChangeTab}
            ariaLabel="skill editor tabs"
          />
        )
      }
      contentSX={isFilesTab ? styles.filesContent : undefined}
      saveButton={
        isCreateMode ? (
          <SkillEditorCreateButton
            onSkillCreated={onSkillCreated}
            onCreatingChange={setIsCreating}
          />
        ) : (
          <SkillEditorSaveButton
            isDirty={isDirty}
            onSaved={onSkillSaved}
          />
        )
      }
    >
      {isFilesTab && (
        <SkillFilesPane
          files={files}
          scope={scope}
          readOnly={readOnly}
          error={filesError}
          isLoading={isLoadingFiles}
          selectedPath={openFilePath}
          onSelectPath={setOpenFilePath}
        />
      )}
      <Box
        sx={isFilesTab ? styles.hiddenConfiguration : undefined}
        data-testid="skill-canvas-configuration"
      >
        {!isCreateMode && (
          <SkillCanvasModelSelector
            skill={skill}
            onChangeSkillSettings={onChangeSkillSettings}
            isNewConversation={isNewConversation}
          />
        )}
        {!isLoadingModels && (
          <CreateSkillForm
            disabled={isPublic || isCreating || isAwaitingSkillDetails}
            isCreateMode={isCreateMode}
            files={files}
            onOpenFile={isCreateMode ? undefined : onOpenFile}
          />
        )}
      </Box>
    </BaseEditor>
  );
});

SkillEditor.displayName = 'SkillEditor';

/** @type {MuiSx} */
const skillEditorStyles = () => ({
  filesContent: {
    display: 'flex',
    flexDirection: 'column',
    padding: 0,
    overflow: 'hidden',
  },
  hiddenConfiguration: {
    display: 'none',
  },
});

export default SkillEditor;
