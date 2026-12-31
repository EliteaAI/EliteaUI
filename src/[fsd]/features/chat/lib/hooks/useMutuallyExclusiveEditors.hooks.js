import { useCallback, useMemo, useState } from 'react';

import useNavBlocker from '@/hooks/useNavBlocker';

export const useMutuallyExclusiveEditors = ({
  //AgentEditor
  onShowAgentEditor,
  onCloseAgentEditor,
  //ToolkitEditor
  onShowToolkitEditor,
  onCloseToolkitEditor,
  //PipelineEditor
  onShowPipelineEditor,
  onClosePipelineEditor,
  //CanvasEditor
  onShowCanvasEditor,
  canvasEditorRef,
  //ArtifactEditor
  onShowArtifactEditor,
  onCloseArtifactEditor,
  // Agent creation
  onShowAgentEditorCreator,
  // Toolkit creation
  onShowToolkitEditorCreator,
  // Pipeline creation
  onShowPipelineEditorCreator,
  //SkillEditor
  onShowSkillEditor,
  onCloseSkillEditor,
  onShowSkillEditorCreator,
  //ProjectContextEditor
  onShowProjectContextEditor,
  onCloseProjectContextEditor,
  // Generated entities tab panel (local state, not Redux)
  isEditingGeneratedEntities = false,
  onCloseGeneratedEntitiesPanel,
  // Artifact preview only counts as an editor to protect once it has unsaved edits
  hasUnsavedArtifactChanges = false,
}) => {
  const [openEditingAlert, setEditingAlert] = useState(false);
  const [newEditingBlockInfo, setNewEditingBlockInfo] = useState();
  const {
    isEditingCanvas,
    isEditingAgent,
    isEditingToolkit,
    isEditingPipeline,
    isEditingArtifact,
    isEditingSkill,
    isEditingProjectContext,
  } = useNavBlocker();

  const isArtifactPreviewClean = isEditingArtifact && !hasUnsavedArtifactChanges;
  const isOtherEditorOpen =
    isEditingCanvas ||
    isEditingAgent ||
    isEditingToolkit ||
    isEditingPipeline ||
    isEditingSkill ||
    isEditingProjectContext;
  // An untouched artifact preview has nothing to discard, so it must not trigger the discard warning
  const isAnyEditorOpen = isOtherEditorOpen || (isEditingArtifact && hasUnsavedArtifactChanges);

  const closeCleanArtifactPreview = useCallback(() => {
    if (isArtifactPreviewClean) onCloseArtifactEditor?.();
  }, [isArtifactPreviewClean, onCloseArtifactEditor]);

  // Single gate for every open/create action: warn when an editor holds unsaved work, otherwise close a clean
  // artifact preview (unless the action replaces it) and open right away
  const openWhenClear = useCallback(
    (blockInfo, open, { shouldCloseCleanPreview = true } = {}) => {
      if (isAnyEditorOpen || isEditingGeneratedEntities) {
        setEditingAlert(true);
        setNewEditingBlockInfo(blockInfo);
        return;
      }

      if (shouldCloseCleanPreview) closeCleanArtifactPreview();
      open();
    },
    [isAnyEditorOpen, isEditingGeneratedEntities, closeCleanArtifactPreview],
  );

  // Enhanced closeHandlers with editor state mapping
  const closeHandlers = useMemo(
    () => ({
      isEditingCanvas: () => {
        canvasEditorRef.current?.save?.();
      },
      isEditingAgent: () => {
        onCloseAgentEditor();
      },
      isEditingToolkit: () => {
        onCloseToolkitEditor();
      },
      isEditingPipeline: () => {
        onClosePipelineEditor();
      },
      isEditingArtifact: () => {
        onCloseArtifactEditor();
      },
      isEditingSkill: () => {
        onCloseSkillEditor();
      },
      isEditingProjectContext: () => {
        onCloseProjectContextEditor();
      },
      isEditingGeneratedEntities: () => {
        onCloseGeneratedEntitiesPanel?.();
      },
      unknown: null,
    }),
    [
      canvasEditorRef,
      onCloseAgentEditor,
      onCloseToolkitEditor,
      onClosePipelineEditor,
      onCloseArtifactEditor,
      onCloseSkillEditor,
      onCloseProjectContextEditor,
      onCloseGeneratedEntitiesPanel,
    ],
  );

  // Enhanced open handlers for new editing actions
  const openHandlers = useMemo(
    () => ({
      forAgentCreation: () => {
        onShowAgentEditorCreator();
      },
      forCanvas: information => {
        onShowCanvasEditor(information);
      },
      forAgent: information => {
        onShowAgentEditor(information);
      },
      forToolkit: information => {
        onShowToolkitEditor(information);
      },
      forToolkitCreation: information => {
        onShowToolkitEditorCreator(information?.isMCP);
      },
      forPipeline: information => {
        onShowPipelineEditor(information);
      },
      forPipelineCreation: () => {
        onShowPipelineEditorCreator();
      },
      forArtifact: information => {
        onShowArtifactEditor(information);
      },
      forSkill: information => {
        onShowSkillEditor(information);
      },
      forSkillCreation: () => {
        onShowSkillEditorCreator();
      },
      forProjectContext: information => {
        onShowProjectContextEditor(information);
      },
    }),
    [
      onShowAgentEditorCreator,
      onShowCanvasEditor,
      onShowAgentEditor,
      onShowToolkitEditor,
      onShowToolkitEditorCreator,
      onShowPipelineEditor,
      onShowPipelineEditorCreator,
      onShowArtifactEditor,
      onShowSkillEditor,
      onShowSkillEditorCreator,
      onShowProjectContextEditor,
    ],
  );

  // Get current editor state for determining which close handler to use
  const getCurrentEditorState = useCallback(() => {
    if (isEditingCanvas) return 'isEditingCanvas';
    if (isEditingAgent) return 'isEditingAgent';
    if (isEditingToolkit) return 'isEditingToolkit';
    if (isEditingPipeline) return 'isEditingPipeline';
    if (isEditingArtifact) return 'isEditingArtifact';
    if (isEditingSkill) return 'isEditingSkill';
    if (isEditingProjectContext) return 'isEditingProjectContext';
    if (isEditingGeneratedEntities) return 'isEditingGeneratedEntities';
    return 'unknown';
  }, [
    isEditingCanvas,
    isEditingAgent,
    isEditingToolkit,
    isEditingPipeline,
    isEditingArtifact,
    isEditingSkill,
    isEditingProjectContext,
    isEditingGeneratedEntities,
  ]);

  const onEditCanvas = useCallback(
    (
      message,
      { rawData, codeBlock, language, isBlock, startPos, endPos, canvasId, messageItemId, blockId, viewOnly },
    ) => {
      const information = {
        message,
        rawData,
        codeBlock,
        language,
        isBlock,
        startPos,
        endPos,
        canvasId,
        messageItemId,
        blockId,
        viewOnly,
      };

      openWhenClear({ forCanvas: true, information }, () => onShowCanvasEditor(information));
    },
    [openWhenClear, onShowCanvasEditor],
  );

  const onCloseEditorAlert = useCallback(() => {
    setEditingAlert(false);
    setNewEditingBlockInfo();
  }, []);

  const onEditToolkit = useCallback(
    theSelectedParticipant =>
      openWhenClear({ forToolkit: true, information: theSelectedParticipant }, () =>
        onShowToolkitEditor(theSelectedParticipant),
      ),
    [openWhenClear, onShowToolkitEditor],
  );

  const onConfirmCloseEditor = useCallback(() => {
    setEditingAlert(false);

    // Use closeHandlers instead of if/else chain
    closeHandlers[getCurrentEditorState()]?.();

    // Handle opening new editor after closing current one
    setTimeout(() => {
      if (!newEditingBlockInfo) return;

      const { information } = newEditingBlockInfo;

      // Find the appropriate open handler and execute it
      openHandlers[Object.keys(openHandlers).find(key => newEditingBlockInfo[key])]?.(information);

      setNewEditingBlockInfo();
    }, 0);
  }, [getCurrentEditorState, closeHandlers, openHandlers, newEditingBlockInfo]);

  const onEditAgent = useCallback(
    theSelectedParticipant =>
      openWhenClear({ forAgent: true, information: theSelectedParticipant }, () =>
        onShowAgentEditor(theSelectedParticipant),
      ),
    [openWhenClear, onShowAgentEditor],
  );

  // Direct agent creation that checks for editor conflicts
  const onCreateAgent = useCallback(
    () => openWhenClear({ forAgentCreation: true }, () => onShowAgentEditorCreator()),
    [openWhenClear, onShowAgentEditorCreator],
  );

  // Direct toolkit creation that checks for editor conflicts
  const onCreateToolkit = useCallback(
    (isMCP = false) =>
      openWhenClear({ forToolkitCreation: true, information: { isMCP } }, () =>
        onShowToolkitEditorCreator(isMCP),
      ),
    [openWhenClear, onShowToolkitEditorCreator],
  );

  const onEditPipeline = useCallback(
    theSelectedParticipant =>
      openWhenClear({ forPipeline: true, information: theSelectedParticipant }, () =>
        onShowPipelineEditor(theSelectedParticipant),
      ),
    [openWhenClear, onShowPipelineEditor],
  );

  // Direct pipeline creation that checks for editor conflicts
  const onCreatePipeline = useCallback(
    () => openWhenClear({ forPipelineCreation: true }, () => onShowPipelineEditorCreator()),
    [openWhenClear, onShowPipelineEditorCreator],
  );

  // Opening an artifact replaces a clean preview in place, so there is nothing to close first
  const onEditArtifact = useCallback(
    artifactData =>
      openWhenClear(
        { forArtifact: true, information: artifactData },
        () => onShowArtifactEditor(artifactData),
        { shouldCloseCleanPreview: false },
      ),
    [openWhenClear, onShowArtifactEditor],
  );

  const onEditSkill = useCallback(
    theSelectedSkill =>
      openWhenClear({ forSkill: true, information: theSelectedSkill }, () =>
        onShowSkillEditor(theSelectedSkill),
      ),
    [openWhenClear, onShowSkillEditor],
  );

  const onCreateSkill = useCallback(
    () => openWhenClear({ forSkillCreation: true }, () => onShowSkillEditorCreator()),
    [openWhenClear, onShowSkillEditorCreator],
  );

  const onEditProjectContext = useCallback(
    theSelectedProjectContext =>
      openWhenClear({ forProjectContext: true, information: theSelectedProjectContext }, () =>
        onShowProjectContextEditor(theSelectedProjectContext),
      ),
    [openWhenClear, onShowProjectContextEditor],
  );

  return {
    openEditingAlert,
    onCloseEditorAlert,
    onConfirmCloseEditor,
    onEditCanvas,
    onEditAgent,
    onEditToolkit,
    onEditPipeline,
    onEditArtifact,
    onCreateAgent,
    onCreateToolkit,
    onCreatePipeline,
    onEditSkill,
    onCreateSkill,
    onEditProjectContext,
  };
};
