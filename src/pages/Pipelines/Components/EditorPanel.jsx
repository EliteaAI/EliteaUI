import {
  Suspense,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';

import { ErrorBoundary } from 'react-error-boundary';
import { useDispatch, useSelector } from 'react-redux';

import { Box, Typography, useTheme } from '@mui/material';

import StyledTooltip from '@/ComponentsLib/Tooltip.jsx';
import { AIEditPipelineButton } from '@/[fsd]/features/pipelines/ai-edit-pipeline';
import {
  DumpYamlHelpers,
  NodeRenameSyncHelpers,
  PipelineReadinessHelpers,
} from '@/[fsd]/features/pipelines/flow-editor/lib/helpers';
import { YamlCodeEditor } from '@/[fsd]/features/pipelines/yaml-editor/ui';
import { ChunkHelpers, FunctionHelpers, PipelineNodeIdHelpers } from '@/[fsd]/shared/lib/helpers';
import { useIsFrom, useIsPipelineLayoutDirty, useIsSmallWindow, useToast } from '@/[fsd]/shared/lib/hooks';
import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import { CanvasToolbar } from '@/[fsd]/widgets/pipeline-canvas-toolbar';
import RefreshIcon from '@/assets/refresh-icon.svg?react';
import { PipelineEditorMode } from '@/common/constants.js';
import { ContentContainer } from '@/pages/Common/index.js';
import RouteDefinitions from '@/routes.js';
import { actions, selectActivePipeline } from '@/slices/pipeline.js';

import useIsPipelineYamlCodeDirty from '../useIsPipelineYamlCodeDirty.js';

const FlowWrapper = ChunkHelpers.lazyWithRetry(() => import('./FlowWrapper.jsx'));

// Optimized comparison for yamlJsonObject to prevent unnecessary updates during drag operations
const areYamlObjectsEqual = (obj1, obj2) => {
  // Quick reference check
  if (obj1 === obj2) return true;

  // Basic checks
  if (!obj1 || !obj2) return obj1 === obj2;
  if (typeof obj1 !== 'object' || typeof obj2 !== 'object') return obj1 === obj2;

  // For performance during drag operations, use JSON.stringify for deep comparison
  // This is acceptable since yamlJsonObject structure is typically not too large
  return JSON.stringify(obj1) === JSON.stringify(obj2);
};

const EditorPanel = forwardRef((props, ref) => {
  const {
    setYamlDirty,
    stopRun,
    display,
    sx,
    disabled: disabledProp,
    isVisible = true,
    onTestPipeline,
    testDisabledReason,
    isTestPanelOpen = false,
    onCanvasNodeInteraction,
    isCreateMode = false,
    // The editor as a view or a sub-editor (the AI wizard): a read-only editor cannot be changed at all,
    // hideTestAndAi leaves out the buttons that would open another window over it, miniCardsOnly keeps the
    // canvas on the compact cards
    readOnly = false,
    // Only the Flow canvas is read only (nodes cannot be moved, connected, selected or opened; zoom and fit work),
    // the Yaml view stays as editable as `disabled` and `readOnly` allow
    flowReadOnly = false,
    hideTestAndAi = false,
    miniCardsOnly = false,
  } = props;
  const disabled = disabledProp || readOnly;
  const isFlowReadOnly = readOnly || flowReadOnly;
  const isFlowDisabled = disabled || isFlowReadOnly;
  const dispatch = useDispatch();
  const { isSmallWindow } = useIsSmallWindow();
  const theme = useTheme();
  const isFromChat = useIsFrom(RouteDefinitions.Chat);
  const [mode, setMode] = useState(PipelineEditorMode.Flow);
  const [isYamlFullScreen, setIsYamlFullScreen] = useState(false);
  const flowEditorRef = useRef();
  const isYamlCodeDirty = useIsPipelineYamlCodeDirty();
  const isLayoutDirty = useIsPipelineLayoutDirty();
  const { toastError } = useToast();
  useEffect(() => {
    setYamlDirty(isYamlCodeDirty || isLayoutDirty);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isYamlCodeDirty, isLayoutDirty]);

  const { yamlJsonObject, yamlCode } = useSelector(selectActivePipeline);
  const duplicateNodeError = useMemo(
    () => PipelineNodeIdHelpers.getYamlDuplicateNodeIdError(yamlCode),
    [yamlCode],
  );
  // "Not configured" issues reported by the node cards
  const [nodeIssuesById, setNodeIssuesById] = useState({});
  const flowTestDisabledReason = useMemo(
    () => (onTestPipeline ? PipelineReadinessHelpers.getTestBlockReason(yamlJsonObject, nodeIssuesById) : ''),
    [nodeIssuesById, onTestPipeline, yamlJsonObject],
  );
  const setYamlCode = useCallback(
    code => {
      dispatch(actions.setYamlCode(code));
    },
    [dispatch],
  );

  const setYamlJsonObject = useCallback(
    param => {
      const newYamlJsonObject = FunctionHelpers.isFunction(param) ? param(yamlJsonObject) : param;
      // Use optimized comparison to prevent unnecessary Redux updates
      if (areYamlObjectsEqual(newYamlJsonObject, yamlJsonObject)) {
        return; // No change detected, skip update
      }
      dispatch(actions.setYamlJsonObject({ yamlJsonObject: newYamlJsonObject }));

      const yamlString = DumpYamlHelpers.dumpYaml(newYamlJsonObject);

      if (Object.keys(newYamlJsonObject).length && yamlString !== yamlCode) {
        setYamlCode(yamlString);
      }
    },
    [dispatch, setYamlCode, yamlCode, yamlJsonObject],
  );

  const onParseCodeToJson = useCallback(
    code => {
      // A node renamed in the YAML keeps its references (targets, routes, entry point) like a rename in the flow does
      const { yamlJson: syncedYamlJson } =
        NodeRenameSyncHelpers.parseYamlCodeWithRenames(code, yamlJsonObject) || {};
      // Nodes sharing a name would collapse into one card, so the canvas keeps the last valid pipeline
      if (PipelineNodeIdHelpers.getDuplicateNodeIdError(syncedYamlJson?.nodes)) return;
      if (syncedYamlJson && !areYamlObjectsEqual(syncedYamlJson, yamlJsonObject)) {
        setYamlJsonObject(syncedYamlJson);
        flowEditorRef.current?.calculateLayoutNodes?.(syncedYamlJson, true, false);
      }
    },
    [setYamlJsonObject, yamlJsonObject],
  );

  const onChangeCode = useCallback(
    code => {
      setYamlCode(code);
    },
    [setYamlCode],
  );

  const onRcvAgentEvent = useCallback(event => {
    flowEditorRef.current?.onRcvAgentEvent?.(event);
  }, []);

  const deleteAllRunNodes = useCallback(() => {
    flowEditorRef.current?.deleteAllRunNodes?.();
  }, []);

  const fitView = useCallback(() => {
    flowEditorRef.current?.fitView?.();
  }, []);

  const onSelectChatMode = useCallback(
    e => {
      const newMode = e?.target?.value;
      if (mode !== newMode) {
        if (newMode === PipelineEditorMode.Flow && duplicateNodeError) {
          toastError(duplicateNodeError);
          return;
        }
        setMode(newMode);
        if (newMode === PipelineEditorMode.Flow) {
          onParseCodeToJson(yamlCode);
        } else {
          const yamlString = DumpYamlHelpers.dumpYaml(yamlJsonObject);
          if (Object.keys(yamlJsonObject).length && yamlString !== yamlCode) {
            setYamlCode(yamlString);
          }
        }
      }
    },
    [duplicateNodeError, mode, onParseCodeToJson, setYamlCode, toastError, yamlCode, yamlJsonObject],
  );

  useImperativeHandle(ref, () => ({
    onRcvAgentEvent,
    deleteAllRunNodes,
    fitView,
    onStopRun: (...args) => flowEditorRef.current?.stopCurrentRun?.(...args),
    hasRunsInProgress: () => flowEditorRef.current?.hasRunsInProgress?.(),
    panBy: (dx, dy) => flowEditorRef.current?.panBy?.(dx, dy),
    selectNode: nodeId => {
      if (mode !== PipelineEditorMode.Flow) onSelectChatMode({ target: { value: PipelineEditorMode.Flow } });
      // The canvas re-reads the YAML when leaving the YAML view, so select once that is done
      setTimeout(() => flowEditorRef.current?.selectNode?.(nodeId), 0);
    },
  }));

  const onAddNode = useCallback(type => {
    flowEditorRef.current?.onAddNode?.(type);
  }, []);

  // Shown under the editor, or under the full screen editor while it is open
  const duplicateNodeErrorText = duplicateNodeError ? (
    <Typography
      role="alert"
      variant="bodySmall"
      sx={styles.yamlError}
      data-testid="pipeline-yaml-duplicate-node-error"
    >
      {duplicateNodeError}
    </Typography>
  ) : null;

  useEffect(() => {
    if (yamlJsonObject.nodes?.find(node => node.decision)) {
      onParseCodeToJson(DumpYamlHelpers.dumpYaml(yamlJsonObject));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yamlJsonObject]);

  return (
    <ContentContainer
      flex={1}
      display={display || 'flex'}
      flexDirection="column"
      height="100% !important"
      sx={sx}
    >
      <CanvasToolbar
        mode={mode}
        onModeChange={onSelectChatMode}
        onAddNode={onAddNode}
        onTestPipeline={isTestPanelOpen ? undefined : onTestPipeline}
        testDisabledReason={testDisabledReason || flowTestDisabledReason}
        disabled={isFlowDisabled}
        isCompact={isFromChat}
        extraActions={
          !isFromChat && !hideTestAndAi ? (
            <AIEditPipelineButton
              label={isCreateMode ? 'Build with AI' : 'Edit with AI'}
              isCreateMode={isCreateMode}
            />
          ) : undefined
        }
      />
      <Box sx={styles.editorContainer}>
        {
          <ErrorBoundary
            style={{ display: mode === PipelineEditorMode.Flow ? undefined : 'none' }}
            fallback={
              <Box sx={styles.errorFallback(mode, theme)}>
                <Typography
                  variant="headingSmall"
                  color={theme.palette.text.warning}
                  sx={styles.errorTitle}
                >
                  Failed to load the flow editor
                </Typography>
                <Typography
                  variant="bodyMedium"
                  color="text.primary"
                  sx={styles.errorMessage}
                >
                  The visual flow editor may have been updated or encountered an error and could not be
                  loaded. Please try reloading the page or switch to YAML mode.
                </Typography>
                <Box sx={styles.errorActionsContainer}>
                  <StyledTooltip
                    title="Reload page"
                    placement="top"
                  >
                    <Button.BaseBtn
                      variant={BUTTON_VARIANTS.elitea}
                      color={BUTTON_COLORS.secondary}
                      onClick={() => window.location.reload()}
                    >
                      <RefreshIcon sx={styles.refreshIcon} />
                      <Typography
                        variant="labelSmall"
                        color="text.secondary"
                      >
                        Reload the page
                      </Typography>
                    </Button.BaseBtn>
                  </StyledTooltip>
                </Box>
              </Box>
            }
          >
            <Suspense fallback={<Box flex={1}>Preparing the flow editor...</Box>}>
              <FlowWrapper
                stopRun={stopRun}
                mode={mode}
                ref={flowEditorRef}
                setYamlJsonObject={setYamlJsonObject}
                noBorder={isFromChat}
                disabled={isFlowDisabled}
                isVisible={isVisible}
                onNodeIssuesChange={setNodeIssuesById}
                onCanvasNodeInteraction={onCanvasNodeInteraction}
                readOnly={isFlowReadOnly}
                miniCardsOnly={miniCardsOnly}
              />
            </Suspense>
          </ErrorBoundary>
        }
        {mode === PipelineEditorMode.Yaml && (
          <Box sx={styles.yamlEditorContainer(isFromChat, theme, isSmallWindow)}>
            <Box sx={styles.yamlEditor}>
              <YamlCodeEditor
                code={yamlCode || ''}
                onChangeCode={onChangeCode}
                isDarkMode={theme.palette.mode === 'dark'}
                disabled={disabled}
                fullScreenAfterContent={duplicateNodeErrorText}
                onFullScreenChange={setIsYamlFullScreen}
              />
            </Box>
            {!isYamlFullScreen && duplicateNodeErrorText}
          </Box>
        )}
      </Box>
    </ContentContainer>
  );
});

EditorPanel.displayName = 'EditorPanel';
/** @type {MuiSx} */
const styles = {
  editorContainer: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
    overflow: 'hidden',
  },

  errorFallback: (mode, theme) => ({
    display: mode === PipelineEditorMode.Flow ? 'flex' : 'none',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    flex: 1,
    padding: '2rem',
    backgroundColor: theme.palette.background.paper,
    border: `0.0625rem solid ${theme.palette.border.lines}`,
    borderRadius: '0.5rem',
    gap: '1rem',
  }),

  errorTitle: {
    textAlign: 'center',
  },

  errorMessage: {
    textAlign: 'center',
    maxWidth: '25rem',
  },

  errorActionsContainer: {
    display: 'flex',
    gap: '0.5rem',
    alignItems: 'center',
  },

  refreshIcon: {
    fontSize: '1rem',
  },

  yamlEditorContainer: (isFromChat, theme, isSmallWindow) => ({
    width: '100%',
    padding: '0.125rem',
    boxSizing: 'border-box',
    flex: 1,
    border: isFromChat ? 'none' : `0.0625rem  solid ${theme.palette.border.lines}`,
    borderTop: isFromChat ? `0.0625rem  solid ${theme.palette.border.lines}` : undefined,
    borderRadius: isFromChat ? '0' : '0.5rem',
    height: 'calc(100% - 2.5rem)',
    minHeight: isSmallWindow ? 'calc(100vh - 13.75rem)' : undefined,
    display: 'flex',
    flexDirection: 'column',
  }),

  yamlEditor: {
    flex: 1,
    minHeight: 0,
  },

  yamlError: ({ palette }) => ({
    flexShrink: 0,
    padding: '0.25rem 0.5rem',
    color: palette.text.error,
  }),
};

export default EditorPanel;
