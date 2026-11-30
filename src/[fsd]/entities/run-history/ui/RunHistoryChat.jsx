import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Typography } from '@mui/material';

import { RunHistoryApi } from '@/[fsd]/entities/run-history/api';
import { useCopyChatMessage, useIsSmallWindow, useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { useLazyMessageTracesQuery } from '@/api';
import {
  buildTraceListParams,
  convertConversationToChatHistory,
} from '@/common/convertChatConversationMessages';
import { ChatBodyContainer } from '@/components/Chat/StyledComponents';
import { ContentContainer } from '@/pages/Common';

// The decision of Run History resumes a sensitive-action card only (Authorize, Block, Block with Comment). It sends
// no tool ids and no per-tool decisions, so an answer, an edit, a credential form or a parallel card stays off.
const SENSITIVE_TOOL = 'sensitive_tool';

const getPendingInterrupts = message => {
  const interrupts = Array.isArray(message?.hitlInterrupts)
    ? message.hitlInterrupts
    : message?.hitlInterrupt
      ? [message.hitlInterrupt]
      : [];
  return interrupts.filter(interrupt => !interrupt?.decided);
};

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
    { data: conversationDetails, isFetching: isConversationDetailsFetching, reset },
  ] = RunHistoryApi.useLazyGetRunHistoryDetailsQuery();
  const [getMessageTraces] = useLazyMessageTracesQuery();
  const [traceSteps, setTraceSteps] = useState(null);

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
  const conversationUuid = conversationData?.uuid;
  const pausedMessage = chatHistory.at(-1);
  const pausedMessageId = pausedMessage?.id;
  const handleHitlResume = useCallback(
    request => onHitlResume({ ...request, conversationUuid, messageId: pausedMessageId }),
    [onHitlResume, conversationUuid, pausedMessageId],
  );
  const pendingInterrupts = getPendingInterrupts(pausedMessage);
  // Every pending card must be a sensitive action, and the run needs its chat to resume
  const canResume =
    Boolean(onHitlResume) &&
    Boolean(conversationUuid) &&
    pendingInterrupts.length > 0 &&
    pendingInterrupts.every(interrupt => interrupt.guardrail_type === SENSITIVE_TOOL);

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
      <ChatBodyContainer sx={styles.chatContainer}>
        <ChatMessageListComponent
          chat_history={chatHistory}
          activeConversation={conversationData}
          isLoading={isLoadingData}
          isStreaming={false}
          isLoadingMore={false}
          askingQuestionId=""
          lastResponseMinHeight={0}
          questionItemRef={useRef()}
          onRegenerateAnswer={() => null}
          onCopyToClipboard={onCopyToClipboard}
          onHitlResume={canResume ? handleHitlResume : undefined}
        />
      </ChatBodyContainer>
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
});

export default RunHistoryChat;
