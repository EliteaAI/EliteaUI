import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { Box, CircularProgress, Typography } from '@mui/material';

import { RunHistoryApi } from '@/[fsd]/entities/run-history/api';
import { HitlGuardrailConstants } from '@/[fsd]/shared/lib/constants';
import { HitlInterruptHelpers } from '@/[fsd]/shared/lib/helpers';
import { useCopyChatMessage, useIsSmallWindow, useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { useLazyMessageTracesQuery } from '@/api';
import {
  buildTraceListParams,
  convertConversationToChatHistory,
} from '@/common/convertChatConversationMessages';
import { ChatBodyContainer } from '@/components/Chat/StyledComponents';
import { ContentContainer } from '@/pages/Common';

const RunHistoryChat = memo(props => {
  const {
    selectedHistoryItem,
    prettifyChat,
    ChatMessageListComponent,
    prettifyConversation,
    onHitlResume,
    hitlNote,
  } = props;
  const { isSmallWindow } = useIsSmallWindow();

  const projectId = useSelectedProjectId();

  const [
    fetchConversationDetails,
    {
      data: conversationDetails,
      currentData: currentConversation,
      originalArgs: detailsArgs,
      isFetching: isConversationDetailsFetching,
      isError: isDetailsError,
      reset,
    },
  ] = RunHistoryApi.useLazyGetRunHistoryDetailsQuery();
  const [getMessageTraces] = useLazyMessageTracesQuery();
  const [traceSteps, setTraceSteps] = useState(null);
  const questionItemRef = useRef();

  useEffect(() => {
    if (selectedHistoryItem) {
      fetchConversationDetails({
        projectId,
        conversationId: selectedHistoryItem,
      });
    } else {
      reset();
      setTraceSteps(null);
    }
  }, [fetchConversationDetails, getMessageTraces, projectId, reset, selectedHistoryItem]);

  useEffect(() => {
    if (!selectedHistoryItem || !conversationDetails) return;
    getMessageTraces({
      projectId,
      conversationId: selectedHistoryItem,
      params: buildTraceListParams(conversationDetails.message_groups),
    }).then(r => setTraceSteps(r.data || null));
  }, [conversationDetails, getMessageTraces, projectId, selectedHistoryItem]);

  const styles = runHistoryChatStyles(isSmallWindow);

  const { isLoadingData, chatHistory, conversationData } = useMemo(() => {
    const conversation = selectedHistoryItem ? (conversationDetails ?? null) : null;

    const currentConversationMessages = conversation
      ? convertConversationToChatHistory(conversation, traceSteps)
      : [];

    return {
      isLoadingData: isConversationDetailsFetching,
      chatHistory:
        prettifyChat && prettifyConversation
          ? prettifyConversation(currentConversationMessages)
          : currentConversationMessages,
      conversationData: conversation,
    };
  }, [
    selectedHistoryItem,
    conversationDetails,
    traceSteps,
    isConversationDetailsFetching,
    prettifyChat,
    prettifyConversation,
  ]);

  const onCopyToClipboard = useCopyChatMessage(chatHistory);

  // The run detail has no active chat, so the handler gets the conversation and the paused message.
  // `data` and `currentData` can still hold the run opened before. Trust the detail only when the last request
  // was for the open run and project.
  const isOpenRunLoaded =
    Boolean(selectedHistoryItem) &&
    detailsArgs?.conversationId === selectedHistoryItem &&
    detailsArgs?.projectId === projectId &&
    Boolean(currentConversation);
  const conversationUuid = isOpenRunLoaded ? currentConversation.uuid : undefined;
  // Nothing of the open run is there to show yet. Loading the same run again keeps the chat on screen. A run
  // that failed to load shows the empty chat, not a spinner that never ends.
  const isOpenRunFailed =
    isDetailsError &&
    detailsArgs?.conversationId === selectedHistoryItem &&
    detailsArgs?.projectId === projectId;
  const isRunLoading = Boolean(selectedHistoryItem) && !isOpenRunLoaded && !isOpenRunFailed;
  const pausedMessage = chatHistory.at(-1);
  const pausedMessageId = pausedMessage?.id;
  // The pause the buttons belong to: the run, and the message that waits in it
  const pauseKey =
    selectedHistoryItem && pausedMessageId ? `${selectedHistoryItem}:${pausedMessageId}` : null;
  // The pause that has a decision on its way. It stays set until the run detail has loaded again, so the old card
  // cannot send a second decision; another run or message has another key and is not held.
  const [decidingKey, setDecidingKey] = useState(null);
  // The run that is open now. The handler of an earlier click must not load a run the user has left.
  const openRunRef = useRef(selectedHistoryItem);
  // Layout effect: the ref is set before paint, so a click never sees the run of the render before
  useLayoutEffect(() => {
    openRunRef.current = selectedHistoryItem;
  }, [selectedHistoryItem]);
  const handleHitlResume = useCallback(
    async request => {
      setDecidingKey(pauseKey);
      try {
        await onHitlResume({ ...request, conversationUuid, messageId: pausedMessageId });
        // Loads the detail again, also after a refused decision, so the card shows what the server has
        if (openRunRef.current === selectedHistoryItem) {
          await fetchConversationDetails({ projectId, conversationId: selectedHistoryItem });
        }
      } finally {
        setDecidingKey(current => (current === pauseKey ? null : current));
      }
    },
    [
      onHitlResume,
      conversationUuid,
      pausedMessageId,
      pauseKey,
      fetchConversationDetails,
      projectId,
      selectedHistoryItem,
    ],
  );
  const pendingInterrupts = HitlInterruptHelpers.getPendingInterrupts(pausedMessage);
  // The decision of Run History resumes one sensitive-action card (Authorize, Block, Block with Comment). It sends
  // no tool ids and no per-tool decisions, so an answer, an edit, a credential form or a parallel card stays off.
  // A message with several cards needs a decision for each tool call, which one action cannot give. The run also
  // needs its chat to resume.
  const canResume =
    Boolean(onHitlResume) &&
    Boolean(conversationUuid) &&
    (decidingKey === null || decidingKey !== pauseKey) &&
    pendingInterrupts.length === 1 &&
    pendingInterrupts[0]?.guardrail_type === HitlGuardrailConstants.HITL_GUARDRAIL_TYPES.SENSITIVE_TOOL;

  return (
    <ContentContainer sx={styles.wrapper}>
      {hitlNote && (
        <Typography
          data-testid="run-history-hitl-note"
          variant="bodySmall"
          color="text.secondary"
          sx={styles.note}
        >
          {hitlNote}
        </Typography>
      )}
      {isRunLoading ? (
        <Box
          data-testid="run-history-chat-loading"
          sx={styles.loading}
        >
          <CircularProgress
            size={24}
            aria-label="Loading the run"
          />
        </Box>
      ) : (
        <ChatBodyContainer sx={styles.chatContainer}>
          <ChatMessageListComponent
            chat_history={chatHistory}
            activeConversation={conversationData}
            isLoading={isLoadingData}
            isStreaming={false}
            isLoadingMore={false}
            askingQuestionId=""
            lastResponseMinHeight={0}
            questionItemRef={questionItemRef}
            onRegenerateAnswer={() => null}
            onCopyToClipboard={onCopyToClipboard}
            onHitlResume={canResume ? handleHitlResume : undefined}
            editable={false}
          />
        </ChatBodyContainer>
      )}
    </ContentContainer>
  );
});

RunHistoryChat.displayName = 'RunHistoryChat';

/** @type {MuiSx} */
const runHistoryChatStyles = isSmallWindow => ({
  wrapper: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    gap: '.75rem',

    ...(isSmallWindow ? { paddingLeft: '1.5rem', minHeight: '40rem', paddingBottom: '1.5rem' } : {}),
  },
  note: {
    flexShrink: 0,
  },
  loading: {
    flex: 1,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    padding: '2rem 0',
  },
});

export default RunHistoryChat;
