import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useDispatch, useSelector } from 'react-redux';

import { Box, Skeleton } from '@mui/material';

import { getPendingHitlMessage } from '@/[fsd]/features/chat/lib/helpers/hitl.helpers.js';
import { ChatParticipantsWelcome } from '@/[fsd]/features/chat/ui/chat-participants-welcome';
import { PendingInjectionList } from '@/[fsd]/features/chat/ui/pending-injection';
import { ScrollableContainer } from '@/[fsd]/shared/ui';
import HeadingChip, { HEADING_CHIP_VARIANTS } from '@/[fsd]/shared/ui/chip/HeadingChip';
import { ChatParticipantType, ROLES } from '@/common/constants';
import { MessageList } from '@/components/Chat/StyledComponents';
import { actions as chatActions, selectMessageIdToView } from '@/slices/chat';

import ChatMessageWrapper from './ChatMessageWrapper';

const ChatMessageList = memo(props => {
  const {
    sx,
    chat_history,
    activeConversation,
    suggestions,
    onSelectSuggestion,
    onSubmitEditedMessage,
    onAddEditAttachment,
    onDeleteAnswer,
    onEditCanvas,
    selectedCodeBlockInfo,
    onRegenerateAnswer,
    onContinueMcpExecution,
    onContinueTokenLimitExecution,
    onHitlResume,
    onCopyToClipboard,
    onSelectParticipant,
    onScrollToTop,
    isLoading,
    isStreaming,
    isLoadingMore,
    askingQuestionId,
    questionItemRef,
    externalEndRef,
    onRemoveAttachment,
    hideContinueButton,
    hideHitlActions,
    onOpenArtifactPreview,
    isSpeakingMode = false,
    onAutoSpeak,
    speakingMessageId,
    speakingSegments,
    spokenRange,
    onEntityCreated,
    onDeleteEntity,
    pendingInjections = [],
    onRemovePendingInjection,
    showParticipantsWelcome = false,
    activeParticipant,
    editable,
    mentionContext,
  } = props;
  const dispatch = useDispatch();
  const listRef = useRef();
  const listRefs = useRef([]);
  const messagesEndRef = useRef();
  const messageIdToView = useSelector(selectMessageIdToView);

  // Simplified autoscroll: scroll new message to top of viewport
  const [bottomSpacer, setBottomSpacer] = useState(0);
  const { id: userId } = useSelector(state => state.user);

  const canDeleteAllMessage = useMemo(
    () => activeConversation?.author_id === userId,
    [activeConversation?.author_id, userId],
  );

  const lastUserMessageIndex = useMemo(
    () => chat_history.reduce((last, msg, i) => (msg.role === ROLES.User ? i : last), -1),
    [chat_history],
  );

  const lastUserMessageId = useMemo(() => {
    const lastUserMessage = chat_history[lastUserMessageIndex];
    return lastUserMessage ? lastUserMessage.id || lastUserMessage.internal_id : undefined;
  }, [chat_history, lastUserMessageIndex]);

  const onClickSentTo = useCallback(
    participant => {
      if (participant && onSelectParticipant) onSelectParticipant(participant);
    },
    [onSelectParticipant],
  );

  const onClickReplyTo = useCallback(
    replyTo => {
      const index = chat_history.findIndex(
        message => message.id === replyTo?.uuid || message.id === replyTo?.id,
      );
      listRefs.current[index]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
      dispatch(
        chatActions.setMessageIdToView({
          messageIdToView: replyTo?.uuid ?? replyTo?.id ?? '',
        }),
      );
    },
    [chat_history, dispatch],
  );

  useEffect(() => {
    const myElement = listRef.current?.getScrollElement();
    const handleScroll = event => {
      const { scrollTop } = event.target;
      // Check if scrolled to top
      if (scrollTop <= 20) {
        const currentScrollHeight = myElement.scrollHeight;
        onScrollToTop &&
          onScrollToTop(() =>
            setTimeout(() => {
              const el = listRef.current?.getScrollElement();
              if (el) el.scrollTop = myElement.scrollHeight - currentScrollHeight;
            }, 0),
          );
      }
    };
    if (myElement) {
      myElement.addEventListener('scroll', handleScroll);
    }

    return () => {
      if (myElement) {
        myElement.removeEventListener('scroll', handleScroll);
      }
    };
  }, [onScrollToTop]);

  useEffect(() => {
    // Only scroll to bottom if we're not auto-scrolling to a specific question
    if (!askingQuestionId) {
      messagesEndRef.current?.scrollIntoView({ block: 'end' });
    }
  }, [activeConversation?.id, askingQuestionId]);

  useEffect(() => {
    if (!messageIdToView || !chat_history?.length) return;
    const index = chat_history.findIndex(msg => msg.id === messageIdToView || msg.uuid === messageIdToView);
    if (index !== -1) {
      listRefs.current[index]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      dispatch(chatActions.setMessageIdToView({ messageIdToView: '' }));
    }
  }, [messageIdToView, chat_history, dispatch]);

  useEffect(() => {
    if (!isStreaming) setBottomSpacer(0);
  }, [isStreaming]);

  useEffect(() => {
    const scrollEl = listRef.current?.getScrollElement();
    if (!askingQuestionId || !questionItemRef.current || !scrollEl) {
      setBottomSpacer(0);
      return;
    }

    const list = scrollEl;
    const targetEl = questionItemRef.current;

    // Simple approach: try to scroll, add spacer if needed
    const scrollToTop = () => {
      const desired = targetEl.offsetTop;
      const maxScroll = list.scrollHeight - list.clientHeight;

      if (maxScroll >= desired) {
        // Can reach target, scroll to it
        list.scrollTop = desired;
        setBottomSpacer(0);
      } else {
        // Need more space, add spacer
        const spacerHeight = desired - maxScroll + 50;
        setBottomSpacer(spacerHeight);

        // Scroll after spacer is applied
        if (typeof window !== 'undefined') {
          window.requestAnimationFrame(() => {
            const el = listRef.current?.getScrollElement();
            if (el) el.scrollTop = desired;
          });
        }
      }
    };

    // Small delay to ensure DOM is updated
    const timeoutId = setTimeout(scrollToTop, 50);

    return () => clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askingQuestionId]);

  const toolsFromConversation = useMemo(
    () => activeConversation?.participants?.filter(p => p.entity_name === ChatParticipantType.Toolkits) || [],
    [activeConversation?.participants],
  );
  const pendingHitlMessageId = useMemo(() => getPendingHitlMessage(chat_history)?.id, [chat_history]);

  // Authoritative sub-agent kind (pipeline vs agent) keyed by display name, built
  // once from the conversation's added participants. A participant's meta.name is
  // the delegated sub-agent's display name (== parent_agent_name) and
  // meta.agent_type is its real kind (e.g. 'pipeline' vs 'openai'). Available from
  // page load — unlike the invocation chip's agent_type='pipeline', which the SDK
  // only emits on the LAST chip of a fan-out, so mid-stream the thinking-view
  // header has no other pipeline signal (in ad-hoc mode the participant `tools`
  // list is empty too). Lets the sub-agent header/HITL icons resolve correctly in
  // real time, not just after the run finishes (#4993). Computed here (not per
  // message) so the map is built once and shared across every message row.
  const subAgentTypeByName = useMemo(() => {
    const map = {};
    (activeConversation?.participants || []).forEach(p => {
      const name = p?.meta?.name;
      const agentType = p?.meta?.agent_type;
      if (name && agentType) map[name] = agentType;
    });
    return map;
  }, [activeConversation?.participants]);

  const styles = chatMessageListStyles(bottomSpacer);

  return (
    <ScrollableContainer
      ref={listRef}
      testId="chat-messages-scroll-container"
    >
      <MessageList
        data-testid="chat-message-list"
        sx={sx}
      >
        {/* Loading older messages skeleton */}
        {isLoadingMore && (
          <Box sx={styles.loadingMoreContainer}>
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton
                key={index}
                animation="wave"
                variant="rounded"
                sx={styles.loadingSkeleton}
              />
            ))}
          </Box>
        )}
        {showParticipantsWelcome && (
          <ChatParticipantsWelcome
            conversationId={activeConversation?.id}
            participants={activeConversation?.participants}
            activeParticipant={activeParticipant}
            lastUserMessageId={lastUserMessageId}
          />
        )}
        {/* Messages */}
        {chat_history.map((message, index) => (
          <ChatMessageWrapper
            key={message.id || message.internal_id}
            message={message}
            index={index}
            chat_history={chat_history}
            activeConversation={activeConversation}
            askingQuestionId={askingQuestionId}
            questionItemRef={questionItemRef}
            listRefs={listRefs}
            onClickSentTo={onClickSentTo}
            onCopyToClipboard={onCopyToClipboard}
            canDeleteAllMessage={canDeleteAllMessage}
            userId={userId}
            onDeleteAnswer={onDeleteAnswer}
            getOnSubmit={
              userId === message.user_id && index === lastUserMessageIndex && !isLoading && !isStreaming
                ? onSubmitEditedMessage
                : undefined
            }
            mentionContext={mentionContext}
            onAddEditAttachment={
              userId === message.user_id && index === lastUserMessageIndex && !isLoading && !isStreaming
                ? onAddEditAttachment
                : undefined
            }
            onRemoveAttachment={onRemoveAttachment}
            onClickReplyTo={onClickReplyTo}
            onEditCanvas={onEditCanvas}
            selectedCodeBlockInfo={selectedCodeBlockInfo}
            onRegenerateAnswer={onRegenerateAnswer}
            isLoading={isLoading}
            isStreaming={isStreaming}
            toolsFromConversation={toolsFromConversation}
            subAgentTypeByName={subAgentTypeByName}
            onOpenArtifactPreview={onOpenArtifactPreview}
            onContinueMcpExecution={onContinueMcpExecution}
            onContinueTokenLimitExecution={onContinueTokenLimitExecution}
            onHitlResume={onHitlResume}
            hideHitlActions={hideHitlActions || message.id !== pendingHitlMessageId}
            hideContinueButton={hideContinueButton}
            isSpeakingMode={isSpeakingMode}
            onAutoSpeak={onAutoSpeak}
            speakingMessageId={speakingMessageId}
            speakingSegments={speakingSegments}
            spokenRange={spokenRange}
            onEntityCreated={onEntityCreated}
            onDeleteEntity={onDeleteEntity}
            editable={editable}
          />
        ))}
        <PendingInjectionList
          items={pendingInjections}
          onRemove={onRemovePendingInjection}
        />
        {/* Spacer placed AFTER messages to create extra scrollable area below target */}
        {bottomSpacer > 0 && (
          <Box
            aria-hidden="true"
            data-testid="chat-bottom-spacer"
            sx={styles.bottomSpacer}
          />
        )}
        {suggestions?.length > 0 && (
          <Box sx={styles.suggestionsContainer}>
            {suggestions.map((text, index) => (
              <HeadingChip
                key={index}
                label={text}
                variant={HEADING_CHIP_VARIANTS.suggestion}
                onClick={() => onSelectSuggestion?.(index)}
              />
            ))}
          </Box>
        )}
        <Box ref={messagesEndRef} />
        {externalEndRef && <Box ref={externalEndRef} />}
      </MessageList>
    </ScrollableContainer>
  );
});

ChatMessageList.displayName = 'ChatMessageList';

/** @type {MuiSx} */
const chatMessageListStyles = bottomSpacer => ({
  loadingMoreContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  loadingSkeleton: {
    width: '100%',
    height: '3rem',
  },
  bottomSpacer: {
    height: bottomSpacer,
    width: '0.0625rem',
    margin: 0,
    padding: 0,
    visibility: 'hidden',
  },
  suggestionsContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: '0.5rem',
    padding: '0.75rem',
  },
});

export default ChatMessageList;
