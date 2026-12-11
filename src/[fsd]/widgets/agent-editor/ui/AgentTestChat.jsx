import { Suspense, forwardRef, memo } from 'react';

import { Box, Typography } from '@mui/material';

import { ChatBox } from '@/[fsd]/features/chat/ui';
import { EditorLoading } from '@/[fsd]/features/chat/ui/editors';
import { ChunkHelpers } from '@/[fsd]/shared/lib/helpers';
import { useIsSmallWindow } from '@/[fsd]/shared/lib/hooks';

const CanvasEditor = ChunkHelpers.lazyWithRetry(
  () => import('@/[fsd]/features/chat/ui/editors/CanvasEditor'),
);

const AgentTestChat = memo(
  forwardRef((props, ref) => {
    const { settings, canvas } = props;
    const { activeConversation, activeParticipant } = settings;
    const { selectedCodeBlockInfo, onCloseCanvasEditor, canvasEditorRef, interaction_uuid } = canvas;

    const { isSmallWindow } = useIsSmallWindow();

    const styles = agentTestChatStyles(isSmallWindow);

    if (!activeConversation || !activeParticipant) {
      return (
        <Box sx={styles.initializing}>
          <Typography
            variant="bodyMedium"
            color="text.secondary"
          >
            Initializing chat...
          </Typography>
        </Box>
      );
    }

    return (
      <Box sx={styles.root}>
        {/* Stays mounted while a canvas is open, so streaming and the conversation are not interrupted */}
        <Box sx={styles.chat}>
          <ChatBox
            {...settings}
            ref={ref}
            inputPlaceholder="Type your message..."
            allowEditingChatMessages
          />
        </Box>
        {selectedCodeBlockInfo && (
          <Box sx={styles.canvas}>
            <Suspense fallback={<EditorLoading fullCover />}>
              <CanvasEditor
                key={selectedCodeBlockInfo.blockId}
                ref={canvasEditorRef}
                selectedCodeBlockInfo={selectedCodeBlockInfo}
                onCloseCanvasEditor={onCloseCanvasEditor}
                interaction_uuid={interaction_uuid}
                conversation_uuid={activeConversation.uuid}
              />
            </Suspense>
          </Box>
        )}
      </Box>
    );
  }),
);

AgentTestChat.displayName = 'AgentTestChat';

/** @type {MuiSx} */
const agentTestChatStyles = isSmallWindow => ({
  initializing: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    height: '12.5rem',
  },
  // Chat on the left, canvas on the right while one is open
  root: {
    display: 'flex',
    flexDirection: isSmallWindow ? 'column' : 'row',
    flex: 1,
    minHeight: 0,
    gap: '1rem',
  },
  chat: {
    display: 'flex',
    flex: 1,
    minWidth: 0,
    minHeight: 0,
  },
  canvas: {
    display: 'flex',
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    position: 'relative',
  },
});

export default AgentTestChat;
