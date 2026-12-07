import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useSelector } from 'react-redux';
import Split from 'react-split';

import { Typography } from '@mui/material';
import { Box, useTheme } from '@mui/system';

import { useTrackEvent } from '@/GA';
import { extraCodeFromBlock } from '@/[fsd]/features/chat/lib/helpers';
import { AnalyticConstants } from '@/[fsd]/shared/lib/constants';
import {
  useIsSmallWindow,
  useLanguageLinter,
  useMermaidQuickFix,
  useSelectedProjectId,
  useToast,
} from '@/[fsd]/shared/lib/hooks';
import { Field } from '@/[fsd]/shared/ui';
import { useEditCanvasMutation } from '@/api';
import { CANVAS_ADMIN_USER, CANVAS_SYSTEM_USER } from '@/common/constants';
import { buildErrorMessage, handleCopy, isNullOrUndefined } from '@/common/utils';
import MarkdownTableEditor, { parseMarkdownTable } from '@/components/MarkdownTableEditor';
import MermaidDiagramOutput from '@/components/MermaidDiagramOutput/DiagramOutput';
import {
  useCanvasDetailSocket,
  useCanvasEditSocket,
  useCanvasEditorsChangeSocket,
  useCanvasErrorSocket,
  useCanvasSyncSocket,
  useJoinCanvasSocket,
  useLeaveCanvasRoomSocket,
} from '@/hooks/chat/useCanvasSocket';

import CanvasEditHeader from './CanvasEditHeader';

const { GA_EVENT_NAMES, GA_EVENT_PARAMS } = AnalyticConstants;

// Component styles
/** @type {MuiSx} */
const componentStyles = (theme, isSmallWindow) => ({
  statusContainer: ({ palette }) => ({
    flex: 1,
    width: '100%',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: '0.5rem',
    border: `0.0625rem solid ${palette.border.lines};`,
    boxSizing: 'border-box;',
  }),
  errorStatusContainer: ({ palette }) => ({
    flex: 1,
    width: '100%',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: '0.5rem',
    paddingInline: '1.25rem',
    border: `0.0625rem solid ${palette.border.lines};`,
    boxSizing: 'border-box;',
  }),
  // react-split only accepts `style`.
  split: {
    flex: 1,
    height: isSmallWindow ? 'max-content' : '100%',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
  },
  mainContainer: {
    flexDirection: 'column',
    height: '100%',
    maxHeight: '100%',
    minHeight: '100%',
    overflow: 'scroll',
    width: '100%',
    gap: '0.5rem',
    justifyContent: 'flex-start',
    minWidth: isSmallWindow ? '100%' : '15rem',
    '& .gutter': {
      backgroundRepeat: 'no-repeat',
      backgroundPosition: '50%',
      width: isSmallWindow ? '100% !important' : undefined,
      '&.gutter-vertical': {
        minHeight: '1.5rem;',
        backgroundImage:
          "url('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAB4AAAAFAQMAAABo7865AAAABlBMVEVHcEzMzMzyAv2sAAAAAXRSTlMAQObYZgAAABBJREFUeF5jOAMEEAIEEFwAn3kMwcB6I2AAAAAASUVORK5CYII=');",
        cursor: 'row-resize;',
      },
    },
  },
  loadingContainer: {
    background: `${theme.palette.background.default.primary};`,
  },
  errorContainer: {
    background: `${theme.palette.background.default.primary};`,
  },
  codeEditorContainer: {
    [theme.breakpoints.down('lg')]: {
      height: '31.25rem',
    },
    overflow: 'scroll',
    minWidth: '100%',
    width: '100%',
    flex: 1,
    borderRadius: '0.5rem',
    border: `0.0625rem solid ${theme.palette.border.lines};`,
    background: `${theme.palette.background.default.primary};`,
    boxSizing: 'border-box;',
  },
  mermaidCodeEditorContainer: {
    [theme.breakpoints.down('lg')]: {
      minHeight: '31.25rem',
    },
    overflow: 'scroll',
    minWidth: '100%',
    width: '100%',
    flex: 1,
    borderRadius: '0.5rem',
    border: `0.0625rem solid ${theme.palette.border.lines};`,
    background: `${theme.palette.background.default.primary};`,
    boxSizing: 'border-box;',
  },
});

const CanvasEditor = memo(
  forwardRef((props, ref) => {
    const {
      selectedCodeBlockInfo,
      onCloseCanvasEditor,
      onRegenerate,
      onDelete,
      interaction_uuid,
      conversation_uuid,
      viewOnly = false,
    } = props;

    const trackEvent = useTrackEvent();

    const { name: userName } = useSelector(state => state.user);
    const { isSmallWindow } = useIsSmallWindow();
    const { toastInfo, toastError } = useToast();
    const theme = useTheme();
    const styles = useMemo(() => componentStyles(theme, isSmallWindow), [theme, isSmallWindow]);
    const editorRef = useRef();
    const projectId = useSelectedProjectId();
    const [editCanvas, { isError, error }] = useEditCanvasMutation();
    const [tableId, setTableId] = useState();
    const [canUndo, setCanUndo] = useState(false); // State for Undo button
    const [canRedo, setCanRedo] = useState(false); // State for Redo button
    const [readOnly, setReadOnly] = useState(viewOnly);
    const [hasSelectedRowsColumns, setHasSelectedRowsColumns] = useState({
      hasSelectedRows: false,
      hasSelectedColumns: false,
    });
    const [code, setCode] = useState(selectedCodeBlockInfo?.codeBlock);
    const { joinTheCanvasRoom } = useJoinCanvasSocket();
    const { leaveTheCanvasRoom } = useLeaveCanvasRoomSocket();
    const { sendChangeToRemote } = useCanvasEditSocket();
    const hasJoinedTheCanvas = useRef(false);
    // Always holds the latest content, so the delayed leave-room emit never uses a stale closure value
    const codeRef = useRef(code);

    useEffect(() => {
      codeRef.current = code;
    }, [code]);

    const onCopy = useCallback(() => {
      handleCopy(editorRef.current?.getCode?.());

      const contentType =
        selectedCodeBlockInfo?.language === 'mermaid'
          ? 'diagram'
          : selectedCodeBlockInfo?.language === 'markdownTable'
            ? 'table'
            : 'code_block';
      trackEvent(GA_EVENT_NAMES.CANVAS_CONTENT_COPIED, {
        [GA_EVENT_PARAMS.CONTENT_TYPE]: contentType,
        [GA_EVENT_PARAMS.FILE_TYPE]: selectedCodeBlockInfo?.language || 'text',
        [GA_EVENT_PARAMS.TIMESTAMP]: new Date().toISOString(),
      });

      toastInfo('The code has been copied to the clipboard.');
    }, [selectedCodeBlockInfo?.language, trackEvent, toastInfo]);

    const onUndo = useCallback(() => {
      editorRef.current?.undo?.();
    }, []);

    const onRedo = useCallback(() => {
      editorRef.current?.redo?.();
    }, []);

    const onImportTableData = useCallback(tableInfo => {
      editorRef.current?.resetTable?.(tableInfo);
    }, []);

    const onClickAddColumn = useCallback(() => {
      editorRef.current?.addColumn?.();
    }, []);

    const onClickAddRow = useCallback(() => {
      editorRef.current?.addRow?.();
    }, []);

    const onDeleteSelectedRowsOrColumns = useCallback(() => {
      editorRef.current?.delete?.();
    }, []);

    const onCanvasSync = useCallback(
      content => {
        const extractedCode = extraCodeFromBlock(content);
        if (code !== extractedCode) {
          setCode(extractedCode);
          editorRef.current?.setCode?.(extractedCode);
          if (selectedCodeBlockInfo?.language === 'markdownTable') {
            onImportTableData(parseMarkdownTable(extractedCode));
          }
        }
      },
      [code, onImportTableData, selectedCodeBlockInfo?.language],
    );

    const { listenCanvasSyncEvent, stopListenCanvasSyncEvent } = useCanvasSyncSocket({ onCanvasSync });

    const { listenCanvasDetailEvent, stopListenCanvasDetailEvent } = useCanvasDetailSocket({
      onCanvasDetail: onCanvasSync,
    });
    const onCanvasError = useCallback(
      message => {
        toastError(message.error);
      },
      [toastError],
    );
    const { listenCanvasErrorEvent, stopListenCanvasErrorEvent } = useCanvasErrorSocket({ onCanvasError });
    const onCanvasEditorsChange = useCallback(
      message => {
        const { editors, canvas_uuid, message_group_uuid } = message;
        if (
          (selectedCodeBlockInfo?.canvasId === canvas_uuid &&
            selectedCodeBlockInfo?.selectedMessage?.id === message_group_uuid) ||
          (!canvas_uuid && !message_group_uuid)
        ) {
          const realEditors = editors.filter(
            editor => editor.user_name !== CANVAS_ADMIN_USER && editor.user_name !== CANVAS_SYSTEM_USER,
          );
          if (!realEditors.length) {
            setReadOnly(false);
          } else {
            if (!realEditors.find(editor => editor.user_name == userName)) {
              setReadOnly(true);
            } else {
              setReadOnly(false);
            }
          }
        }
      },
      [selectedCodeBlockInfo?.canvasId, selectedCodeBlockInfo?.selectedMessage?.id, userName],
    );
    const { listenCanvasEditorsChangeEvent, stopListenCanvasEditorsChangeEvent } =
      useCanvasEditorsChangeSocket({ onCanvasEditorsChange });

    // console.log('codeBlock=====>\n', selectedCodeBlockInfo)

    const notifyChange = useCallback(
      newCode => {
        if (code !== newCode) {
          setCode(newCode);
          sendChangeToRemote(selectedCodeBlockInfo?.canvasId, newCode);
        }
      },
      [code, selectedCodeBlockInfo?.canvasId, sendChangeToRemote],
    );

    const onQuickFixed = useCallback(
      newCode => {
        editorRef.current?.setCode?.(newCode);
        notifyChange(newCode);
      },
      [notifyChange],
    );

    const { handleQuickFix, isQuickFixLoading, quickFixTooltip } = useMermaidQuickFix({
      readOnly,
      onFixed: onQuickFixed,
    });

    const { extensions, onChangeLanguage, language } = useLanguageLinter(
      selectedCodeBlockInfo?.language !== 'markdownTable'
        ? selectedCodeBlockInfo?.language || 'markdown'
        : 'markdown',
      editorRef.current?.view,
    );
    const title = useMemo(
      () =>
        !selectedCodeBlockInfo?.isBlock
          ? 'Edit response'
          : selectedCodeBlockInfo?.language === 'markdownTable'
            ? 'Edit table'
            : selectedCodeBlockInfo?.language === 'mermaid'
              ? 'Edit diagram'
              : 'Edit code',
      [selectedCodeBlockInfo?.isBlock, selectedCodeBlockInfo?.language],
    );
    const handlerChangeLanguage = newLanguage => {
      editCanvas({
        projectId,
        canvasUUID: selectedCodeBlockInfo?.canvasId,
        code_language: newLanguage,
        canvas_type: 'code',
        name: title,
      });
      onChangeLanguage(newLanguage);
    };

    useEffect(() => {
      if (isError) {
        toastError(buildErrorMessage(error));
      }
    }, [error, isError, toastError]);

    const doLeaveCanvasRoom = useCallback(() => {
      if (selectedCodeBlockInfo?.canvasId) {
        leaveTheCanvasRoom({
          canvas_uuid: selectedCodeBlockInfo?.canvasId,
          project_id: projectId,
          canvas_content: codeRef.current,
          code_language: selectedCodeBlockInfo?.language === 'markdownTable' ? 'markdown' : language,
        });
      }
    }, [
      language,
      leaveTheCanvasRoom,
      projectId,
      selectedCodeBlockInfo?.canvasId,
      selectedCodeBlockInfo?.language,
    ]);
    const doLeaveCanvasRoomRef = useRef(doLeaveCanvasRoom);

    useEffect(() => {
      doLeaveCanvasRoomRef.current = doLeaveCanvasRoom;
    }, [doLeaveCanvasRoom]);

    useEffect(() => {
      return () => {
        doLeaveCanvasRoomRef?.current();
      };
    }, []);

    const onCloseEditor = () => {
      if (canUndo) {
        const contentLanguage = selectedCodeBlockInfo?.language;
        if (contentLanguage === 'mermaid')
          trackEvent(GA_EVENT_NAMES.CANVAS_DIAGRAM_MODIFIED, {
            [GA_EVENT_PARAMS.DIAGRAM_TYPE]: 'mermaid',
            [GA_EVENT_PARAMS.FILE_TYPE]: contentLanguage,
            [GA_EVENT_PARAMS.TIMESTAMP]: new Date().toISOString(),
          });
        else if (contentLanguage === 'markdownTable')
          trackEvent(GA_EVENT_NAMES.CANVAS_TABLE_MODIFIED, {
            [GA_EVENT_PARAMS.FILE_TYPE]: 'markdown',
            [GA_EVENT_PARAMS.TIMESTAMP]: new Date().toISOString(),
          });
        else
          trackEvent(GA_EVENT_NAMES.CANVAS_FILE_MODIFIED, {
            [GA_EVENT_PARAMS.FILE_TYPE]: contentLanguage || 'text',
            [GA_EVENT_PARAMS.TIMESTAMP]: new Date().toISOString(),
          });
      }

      // The table editor may still hold a cell value that was typed but not committed yet (the cell never lost
      // focus), and its debounced change has not been reported. Flush it now, before the room is left, otherwise
      // the leave event carries the old content and no content change is broadcast for the new one.
      let finalCode = code;
      if (!readOnly && selectedCodeBlockInfo?.language === 'markdownTable') {
        const latestTableCode = editorRef.current?.getCode?.();
        if (typeof latestTableCode === 'string' && latestTableCode !== code) {
          finalCode = latestTableCode;
          codeRef.current = latestTableCode;
          setCode(latestTableCode);
          sendChangeToRemote(selectedCodeBlockInfo?.canvasId, latestTableCode);
        }
      }

      hasJoinedTheCanvas.current = false;
      onCloseCanvasEditor(canUndo || finalCode !== code, finalCode, language);
      setCanUndo(false);
      setCanRedo(false);
      stopListenCanvasSyncEvent();
      stopListenCanvasDetailEvent();
      stopListenCanvasErrorEvent();
      stopListenCanvasEditorsChangeEvent();
    };

    useImperativeHandle(ref, () => ({
      save: () => onCloseEditor(),
    }));

    useEffect(() => {
      editorRef.current?.setCode?.(selectedCodeBlockInfo?.codeBlock);
      setCode(selectedCodeBlockInfo?.codeBlock);
      setTableId(`table-${new Date().getTime()}`);
    }, [selectedCodeBlockInfo?.codeBlock]);

    useEffect(() => {
      setReadOnly(selectedCodeBlockInfo?.viewOnly);
    }, [selectedCodeBlockInfo?.viewOnly]);

    useEffect(() => {
      if (selectedCodeBlockInfo?.canvasId && !hasJoinedTheCanvas.current) {
        hasJoinedTheCanvas.current = true;
        joinTheCanvasRoom(selectedCodeBlockInfo?.canvasId);
        setTimeout(() => {
          listenCanvasDetailEvent();
          listenCanvasSyncEvent();
          listenCanvasErrorEvent();
          listenCanvasEditorsChangeEvent();
        }, 0);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedCodeBlockInfo?.canvasId]);

    return (
      <Box
        sx={{
          display: !isNullOrUndefined(selectedCodeBlockInfo?.codeBlock) ? 'flex' : 'none',
          ...styles.mainContainer,
        }}
      >
        <CanvasEditHeader
          onClose={onCloseEditor}
          onCopy={onCopy}
          onRegenerate={onRegenerate}
          onDelete={onDelete}
          onRedo={onRedo}
          disableRedo={!canRedo}
          onUndo={onUndo}
          disableUndo={!canUndo}
          title={title}
          showLangSelect={selectedCodeBlockInfo?.language !== 'markdownTable'}
          onChangeLanguage={handlerChangeLanguage}
          language={language}
          disableLanguageSelect={selectedCodeBlockInfo?.language === 'mermaid'}
          isThisWholeMessage={!selectedCodeBlockInfo?.isBlock}
          isTableEditing={selectedCodeBlockInfo?.language === 'markdownTable'}
          onImportTableData={onImportTableData}
          onClickAddColumn={onClickAddColumn}
          onClickAddRow={onClickAddRow}
          hasSelectedRowsColumns={hasSelectedRowsColumns}
          onDeleteSelectedRowsOrColumns={onDeleteSelectedRowsOrColumns}
          disabledAll={
            readOnly || selectedCodeBlockInfo?.isCreatingCanvas || selectedCodeBlockInfo?.createCanvasError
          }
        />
        {selectedCodeBlockInfo?.isCreatingCanvas ? (
          <Box sx={[styles.statusContainer, styles.loadingContainer]}>
            <Typography variant="labelMedium">Loading the canvas...</Typography>
          </Box>
        ) : selectedCodeBlockInfo?.createCanvasError ? (
          <Box sx={[styles.errorStatusContainer, styles.errorContainer]}>
            <Typography
              variant="labelMedium"
              color={theme.palette.status.rejected}
            >
              {buildErrorMessage(selectedCodeBlockInfo?.createCanvasError)}
            </Typography>
          </Box>
        ) : selectedCodeBlockInfo ? (
          selectedCodeBlockInfo?.language !== 'mermaid' ? (
            selectedCodeBlockInfo?.language !== 'markdownTable' ? (
              <Box sx={styles.codeEditorContainer}>
                <Field.CodeMirrorEditor
                  height="100%"
                  minHeight="100%"
                  width="100%"
                  ref={editorRef}
                  value={selectedCodeBlockInfo?.codeBlock}
                  extensions={extensions}
                  notifyChange={notifyChange}
                  onCanUndo={setCanUndo}
                  onCanRedo={setCanRedo}
                  readOnly={readOnly}
                />
              </Box>
            ) : (
              <MarkdownTableEditor
                initialMarkdown={selectedCodeBlockInfo?.codeBlock}
                onChange={notifyChange}
                onCanUndo={setCanUndo}
                onCanRedo={setCanRedo}
                onRowsColumnsSelected={setHasSelectedRowsColumns}
                tableId={tableId}
                interaction_uuid={interaction_uuid}
                conversation_uuid={conversation_uuid}
                ref={editorRef}
                readOnly={readOnly}
              />
            )
          ) : (
            <Split
              sizes={[30, 70]}
              minSize={100}
              // expandToMin={true}
              gutterSize={24}
              gutterAlign="center"
              snapOffset={30}
              dragInterval={1}
              direction={'vertical'}
              style={styles.split}
            >
              <Box
                data-testid="chat-canvas-mermaid-editor-content"
                sx={styles.mermaidCodeEditorContainer}
              >
                <Field.CodeMirrorEditor
                  height="100%"
                  minHeight="100%"
                  width="100%"
                  ref={editorRef}
                  value={selectedCodeBlockInfo?.codeBlock}
                  extensions={extensions}
                  notifyChange={notifyChange}
                  onCanUndo={setCanUndo}
                  onCanRedo={setCanRedo}
                  readOnly={readOnly}
                />
              </Box>
              <MermaidDiagramOutput
                code={code}
                onQuickFix={readOnly ? undefined : handleQuickFix}
                isQuickFixLoading={isQuickFixLoading}
                quickFixTooltip={quickFixTooltip}
              />
            </Split>
          )
        ) : null}
      </Box>
    );
  }),
);

CanvasEditor.displayName = 'CanvasEditor';

export default CanvasEditor;
