import { memo, useCallback, useMemo } from 'react';

import * as ChatHelpers from '@/[fsd]/features/chat/lib/helpers/chat.helpers';
import { filterActivePipelineHitlPromptItems } from '@/[fsd]/features/chat/lib/helpers/hitl.helpers.js';
import { hasPendingAuthRequiredAction } from '@/[fsd]/features/chat/lib/helpers/mcpAuthorization.helpers.js';
import { isParticipantStillActive } from '@/[fsd]/features/chat/participants/lib/helpers';
import { ApplicationAnswer, UserMessage } from '@/[fsd]/features/chat/ui/chat-box';
import { ChatParticipantType, ROLES, WELCOME_MESSAGE_ID } from '@/common/constants';

const ChatMessageWrapper = memo(props => {
  const {
    message,
    index,
    chat_history,
    activeConversation,
    askingQuestionId,
    questionItemRef,
    listRefs,
    onClickSentTo,
    onCopyToClipboard,
    canDeleteAllMessage,
    userId,
    onDeleteAnswer,
    getOnSubmit,
    onAddEditAttachment,
    onRemoveAttachment,
    onClickReplyTo,
    onEditCanvas,
    selectedCodeBlockInfo,
    onRegenerateAnswer,
    isLoading,
    isStreaming,
    toolsFromConversation,
    subAgentTypeByName,
    onOpenArtifactPreview,
    onContinueMcpExecution,
    onContinueTokenLimitExecution,
    onHitlResume,
    hideHitlActions,
    hideContinueButton,
    isSpeakingMode,
    onAutoSpeak,
    speakingMessageId,
    speakingSegments,
    spokenRange,
    onEntityCreated,
    onDeleteEntity,
    editable = true,
    mentionContext,
  } = props;

  const isLastMessage = chat_history.length - 1 === index;
  const hasPendingAuth = useMemo(() => hasPendingAuthRequiredAction(message), [message]);
  const displayMessageItems = useMemo(
    () =>
      filterActivePipelineHitlPromptItems(message.message_items, [
        message.hitlInterrupt,
        ...(message.hitlInterrupts || []),
      ]),
    [message.hitlInterrupt, message.hitlInterrupts, message.message_items],
  );

  const messageParticipant = useMemo(
    () =>
      message.role !== ROLES.User
        ? ChatHelpers.getParticipantById(activeConversation, message.participant_id)
        : { entity_meta: {}, meta: {} },
    [activeConversation, message.participant_id, message.role],
  );

  // Imported chats and deleted participants hand their messages to the default participant; keep the original author
  const importedParticipantName =
    messageParticipant?.entity_name === ChatParticipantType.Dummy ? message.importedAuthorName : undefined;
  const importedAuthorParticipant =
    messageParticipant?.entity_name === ChatParticipantType.Dummy
      ? message.importedAuthorParticipant
      : undefined;
  const importedSentToName =
    message.sentTo?.entity_name === ChatParticipantType.Dummy ? message.importedSentToName : undefined;

  const shouldDisableRegenerate = useMemo(
    () =>
      isLoading ||
      isStreaming ||
      Boolean(message.isLoading) ||
      !messageParticipant?.entity_name ||
      message.id === WELCOME_MESSAGE_ID,
    [isLoading, isStreaming, message?.isLoading, messageParticipant?.entity_name, message?.id],
  );

  const onCopy = useCallback(
    format => {
      onCopyToClipboard(message.id, format);
    },
    [message?.id, onCopyToClipboard],
  );

  const onSendToClick = useCallback(() => {
    onClickSentTo(message.sentTo);
  }, [message?.sentTo, onClickSentTo]);

  const onDelete = useCallback(() => {
    onDeleteAnswer(message.id);
  }, [message?.id, onDeleteAnswer]);

  const onReplyTo = useCallback(() => {
    onClickReplyTo(message.replyTo);
  }, [message?.replyTo, onClickReplyTo]);

  const onRegenerate = useCallback(() => {
    onRegenerateAnswer(message.id, messageParticipant);
  }, [message?.id, messageParticipant, onRegenerateAnswer]);

  const onCanvasEdit = useCallback(
    data => {
      onEditCanvas?.(message, data);
    },
    [message, onEditCanvas],
  );

  if (message.role === ROLES.User)
    return (
      <UserMessage
        verticalMode
        ref={ref => {
          if (message.id === askingQuestionId) questionItemRef.current = ref;

          listRefs.current[index] = ref;
        }}
        messageId={message.id}
        name={message.name}
        avatar={message.avatar}
        content={message.content}
        message_items={message.message_items}
        created_at={message.created_at}
        sentTo={message.sentTo}
        sentToName={importedSentToName}
        onClickSentTo={onSendToClick}
        onCopy={onCopyToClipboard ? onCopy : undefined}
        onDelete={
          isLastMessage && (canDeleteAllMessage || message.user_id === userId) && onDeleteAnswer
            ? onDelete
            : undefined
        }
        onSubmit={getOnSubmit}
        onAddEditAttachment={onAddEditAttachment}
        onRemoveAttachment={onRemoveAttachment}
        inputGuardrail={message.inputGuardrail}
        mentionContext={mentionContext}
      />
    );

  return (
    <ApplicationAnswer
      verticalMode
      ref={ref => (listRefs.current[index] = ref)}
      answer={message.content}
      message_items={displayMessageItems}
      created_at={message.created_at}
      participant={messageParticipant}
      participantName={importedParticipantName}
      importedAuthorParticipant={importedAuthorParticipant}
      onClickReplyTo={onReplyTo}
      onCopy={onCopyToClipboard ? onCopy : undefined}
      onDelete={
        isLastMessage &&
        !hasPendingAuth &&
        !message.archivedFromHitl &&
        !message.isSummarized &&
        message.id !== WELCOME_MESSAGE_ID &&
        (canDeleteAllMessage || ChatHelpers.canDeleteThisAIMessage(chat_history, message, userId)) &&
        onDeleteAnswer
          ? onDelete
          : undefined
      }
      onEdit={editable ? onCanvasEdit : undefined}
      selectedCodeBlockInfo={
        selectedCodeBlockInfo?.selectedMessage?.id === message.id ? selectedCodeBlockInfo : undefined
      }
      onRegenerate={
        !message.archivedFromHitl &&
        !hasPendingAuth &&
        !message.isSummarized &&
        isLastMessage &&
        isParticipantStillActive(messageParticipant) &&
        !message.isLoading &&
        !message.isRegenerating &&
        ChatHelpers.canDeleteThisAIMessage(chat_history, message, userId)
          ? onRegenerate
          : undefined
      }
      isRegenerating={message.isRegenerating}
      shouldDisableRegenerate={shouldDisableRegenerate}
      references={message.references}
      exception={message.exception}
      inputGuardrail={message.inputGuardrail}
      budgetErrorCode={message.budgetErrorCode}
      continuationError={message.continuationError}
      subAgentErrors={message.subAgentErrors}
      toolActions={message.toolActions || []}
      tools={messageParticipant?.meta?.tools || toolsFromConversation}
      subAgentTypeByName={subAgentTypeByName}
      isLoading={Boolean(message.isLoading)}
      isStreaming={message.isStreaming}
      userId={userId}
      messageId={message.id}
      likes={message.likes}
      interaction_uuid={message.internal_id}
      conversation_uuid={activeConversation?.uuid}
      onRemoveAttachment={onRemoveAttachment}
      onOpenArtifactPreview={onOpenArtifactPreview}
      onContinueMcpExecution={isLastMessage && onContinueMcpExecution ? onContinueMcpExecution : undefined}
      onContinueTokenLimitExecution={
        isLastMessage && onContinueTokenLimitExecution ? onContinueTokenLimitExecution : undefined
      }
      requiresConfirmation={message.requiresConfirmation}
      hitlInterrupt={hideHitlActions ? null : message.hitlInterrupt}
      hitlInterrupts={hideHitlActions ? null : message.hitlInterrupts}
      resumingAgentPaths={message.resumingAgentPaths}
      onHitlResume={!hideHitlActions && isLastMessage && onHitlResume ? onHitlResume : undefined}
      hideContinueButton={hideContinueButton}
      // Swarm mode props
      isSwarmChild={message.isSwarmChild}
      swarmAgentName={message.swarmAgentName}
      parentMessageId={message.parentMessageId}
      // Speaking mode TTS
      isSpeakingMode={isSpeakingMode}
      isLastMessage={isLastMessage}
      onAutoSpeak={onAutoSpeak}
      speakingMessageId={speakingMessageId}
      speakingSegments={speakingSegments}
      spokenRange={spokenRange}
      created_entities={message.created_entities}
      onEntityCreated={onEntityCreated}
      onDeleteEntity={onDeleteEntity}
    />
  );
});

ChatMessageWrapper.displayName = 'ChatMessageWrapper';

export default ChatMessageWrapper;
