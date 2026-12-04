import { memo, useMemo } from 'react';

import { useFormikContext } from 'formik';

import { Box, Typography } from '@mui/material';

import { ChatButton } from '@/[fsd]/features/chat';
import { McpAuthModal } from '@/[fsd]/features/mcp';
import { ToolkitLayoutConstants } from '@/[fsd]/features/toolkits/lib/constants';
import { useGetCurrentToolkitSchemas, useToolkitTestRunner } from '@/[fsd]/features/toolkits/lib/hooks';
import { getToolkitSchema } from '@/[fsd]/shared/lib/helpers';
import { WELCOME_MESSAGE_ID } from '@/common/constants';

import ToolkitTestEmptyState from './ToolkitTestEmptyState';
import ToolkitTestResults from './ToolkitTestResults';
import ToolkitTestSettings from './ToolkitTestSettings';

const { PANEL_HEADER_HEIGHT } = ToolkitLayoutConstants;

const ToolkitTestPanel = memo(props => {
  const { toolkitId } = props;
  const { values } = useFormikContext();
  const styles = toolkitTestPanelStyles();

  const { toolkitSchemas, mcpSchemas } = useGetCurrentToolkitSchemas();
  const toolGroups =
    getToolkitSchema(values, toolkitSchemas, mcpSchemas)?.properties?.selected_tools?.tool_groups ?? null;

  const {
    selectedTool,
    onChangeTool,
    toolInputVariables,
    onChangeInputVariables,
    selectedToolSchema,
    isValidForm,
    chatHistory,
    isRunning,
    handleRunTool,
    onClearChat,
    modelList,
    selectedModel,
    onSelectModel,
    llmSettings,
    onSetLLMSettings,
    mcpAuthModalProps,
  } = useToolkitTestRunner({ toolkitId, values });

  const hasResults = useMemo(
    () => chatHistory.some(message => message.id !== WELCOME_MESSAGE_ID),
    [chatHistory],
  );

  return (
    <Box sx={styles.root}>
      <Box sx={[styles.column, styles.leftColumn]}>
        <Box sx={styles.columnHeader}>
          <Typography
            variant="headingSmall"
            color="text.secondary"
          >
            Test Settings
          </Typography>
        </Box>
        <Box sx={styles.columnBody}>
          {selectedTool ? (
            <ToolkitTestSettings
              toolkitId={toolkitId}
              selectedTool={selectedTool}
              onChangeTool={onChangeTool}
              toolInputVariables={toolInputVariables}
              onChangeInputVariables={onChangeInputVariables}
              onRunTool={handleRunTool}
              modelList={modelList}
              selectedModel={selectedModel}
              onSelectModel={onSelectModel}
              llmSettings={llmSettings}
              onSetLLMSettings={onSetLLMSettings}
              isRunning={isRunning}
              isValidForm={isValidForm}
              selectedToolSchema={selectedToolSchema}
            />
          ) : (
            <ToolkitTestEmptyState
              toolkitId={toolkitId}
              onChangeTool={onChangeTool}
              toolGroups={toolGroups}
            />
          )}
        </Box>
      </Box>
      <Box sx={styles.column}>
        <Box sx={styles.columnHeader}>
          <Typography
            variant="headingSmall"
            color="text.secondary"
          >
            Results
          </Typography>
          <Box sx={styles.headerActions}>
            <ChatButton.ClearChatButton
              disabled={!hasResults || isRunning}
              onClear={onClearChat}
            />
          </Box>
        </Box>
        <Box sx={styles.columnBody}>
          <ToolkitTestResults chatHistory={chatHistory} />
        </Box>
      </Box>
      <McpAuthModal {...mcpAuthModalProps} />
    </Box>
  );
});

ToolkitTestPanel.displayName = 'ToolkitTestPanel';

/** @type {MuiSx} */
const toolkitTestPanelStyles = () => ({
  root: {
    display: 'flex',
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  column: {
    display: 'flex',
    flexDirection: 'column',
    flex: '1 1 50%',
    minWidth: 0,
    minHeight: 0,
  },
  leftColumn: {
    borderRight: ({ palette }) => `0.0625rem solid ${palette.border.default}`,
  },
  columnHeader: ({ palette }) => ({
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    height: PANEL_HEADER_HEIGHT,
    background: palette.background.default.secondary,
    borderBottom: `0.0625rem solid ${palette.border.default}`,
  }),
  headerActions: {
    position: 'absolute',
    right: '1rem',
    display: 'flex',
    alignItems: 'center',
  },
  columnBody: ({ palette }) => ({
    display: 'flex',
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    background: palette.background.default.tertiary,
  }),
});

export default ToolkitTestPanel;
