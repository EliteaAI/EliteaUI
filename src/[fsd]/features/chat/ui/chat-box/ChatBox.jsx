import {
  forwardRef,
  memo,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useDispatch, useSelector } from 'react-redux';
import { v4 as uuidv4 } from 'uuid';

import { Box } from '@mui/system';

import { LATEST_VERSION_NAME } from '@/[fsd]/entities/version';
import { useSocket } from '@/[fsd]/features/auth/lib/hooks';
import { SelectedChatModelContext } from '@/[fsd]/features/chat/lib/context/SelectedChatModelContext';
import * as ChatHelpers from '@/[fsd]/features/chat/lib/helpers/chat.helpers';
import { applyInputGuardrailBlocked } from '@/[fsd]/features/chat/lib/helpers/chatSocket.helpers.js';
import { buildEntityParticipant } from '@/[fsd]/features/chat/lib/helpers/entityParticipant.helpers.js';
import {
  actionBelongsToInvocationSet,
  getActionOwnerPath,
} from '@/[fsd]/features/chat/lib/helpers/executionHierarchy.helpers.js';
import {
  completeRootHitlDecision,
  getHitlResumeGroup,
  getHitlResumeThreadId,
  getInterruptIdentity,
  getPendingHitlMessage,
  hasRootHitlTurnEnded,
  hitlResumeValue,
  isPipelineHitlHistoryInterrupt,
  isPipelineHitlNodeInterrupt,
  scheduleRootHitlDecision,
} from '@/[fsd]/features/chat/lib/helpers/hitl.helpers.js';
import {
  hasPendingAuthRequiredAction,
  shouldQueueRootAuthorizationWithHitl,
} from '@/[fsd]/features/chat/lib/helpers/mcpAuthorization.helpers.js';
import * as NewConversationHelpers from '@/[fsd]/features/chat/lib/helpers/newConversation.helpers';
import {
  useBudgetWarning,
  useChatRecap,
  useChatRights,
  useChatSkillMention,
  useDeleteMessageAlert,
  useEveryoneMentionIds,
  useIsMidturnInjectionEnabled,
  useNewInputKeyDownHandler,
  useNextInputSuggestion,
  useReadAloud,
  useRejectedSendRecovery,
  useSelectedChatModel,
  useSlashMention,
} from '@/[fsd]/features/chat/lib/hooks';
import { sendFailuresActions } from '@/[fsd]/features/chat/model';
import {
  MENTION_EVERYONE_USER,
  areDetailsOfParticipant,
  areSameMentionSelections,
  buildMentionableUsers,
  getSkillUnavailableReason,
  isSavedConversation,
} from '@/[fsd]/features/chat/participants/lib/helpers';
import {
  useFetchParticipantDetails,
  useWholeTeamMentionMembers,
} from '@/[fsd]/features/chat/participants/lib/hooks';
import {
  BudgetWarningBanner,
  ChatStatusPill,
  SlashSuggestionList,
  VoiceMiniPlayer,
  WebSearchBudgetWarning,
} from '@/[fsd]/features/chat/ui';
import { ChatMessageList } from '@/[fsd]/features/chat/ui/chat-box';
import ChatConversationStarters from '@/[fsd]/features/chat/ui/chat-conversation-starters/ChatConversationStarters';
import NewChatInput from '@/[fsd]/features/chat/ui/chat-input/NewChatInput';
import { ChatRecapBar } from '@/[fsd]/features/chat/ui/chat-recap-bar';
import RecommendationList from '@/[fsd]/features/chat/ui/recommendations/RecommendationList';
import SearchResultList from '@/[fsd]/features/chat/ui/recommendations/SearchResultList';
import { ScheduleRunNotice } from '@/[fsd]/features/chat/ui/schedule-run-notice';
import { UserMentionList } from '@/[fsd]/features/chat/ui/user-mention-list';
import { CHAT_TOUR_TARGET_IDS } from '@/[fsd]/features/interactive-tours';
import { MentionSkillList } from '@/[fsd]/features/skill';
import { useDeleteSkillMutation } from '@/[fsd]/features/skill/api';
import { withSkillVersionMeta } from '@/[fsd]/features/skill/lib/helpers';
import {
  InputGuardrailConstants,
  LLMSettingsConstants,
  MentionConstants,
} from '@/[fsd]/shared/lib/constants';
import { SocketContext } from '@/[fsd]/shared/lib/context';
import { useCopyChatMessage, useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import {
  cleanLLMSettings,
  defaultReasoningEffortFor,
  isAutoSelection,
  isLLMSettingsFamilyConflict,
  modelsWithAuto,
  readRefusal,
  resetLLMSettingsForModel,
  resolveModelSurface,
  selectionFields,
} from '@/[fsd]/shared/lib/utils';
import { Modal } from '@/[fsd]/shared/ui';
import {
  useConversationEditMutation,
  useEditMessageMutation,
  useInjectMessageMutation,
  useRegenerateMutation,
  useRemoveAttachmentsMutation,
  useUpdateMessageMetaMutation,
  useUpdateParticipantLlmSettingsMutation,
} from '@/api';
import { useDeleteApplicationMutation } from '@/api/applications';
import { useListModelsQuery } from '@/api/configurations.js';
import { apis as projectContextApis, useDeleteProjectContextMutation } from '@/api/projectContext';
import { useToolkitDeleteMutation } from '@/api/toolkits';
import {
  ChatParticipantType,
  PROMPT_PAYLOAD_KEY,
  PUBLIC_PROJECT_ID,
  ROLES,
  TOOL_ACTION_TYPES,
  ToolActionStatus,
  WELCOME_MESSAGE_ID,
  sioEvents,
} from '@/common/constants';
import { initializeNewMessages } from '@/common/initializeNewMessages';
import {
  generateApplicationStreamingPayload,
  generateChatContinuePayload,
  generateMcpContinuePayload,
  generateMessagePayload,
} from '@/common/messagePayloadUtils';
import { buildErrorMessage } from '@/common/utils';
import { ChatBodyContainer } from '@/components/Chat/StyledComponents';
import { useChatSocket, useStopStreaming } from '@/components/Chat/hooks';
import useChatStreaming from '@/hooks/chat/useChatStreaming';
import useLoadMoreMessages from '@/hooks/chat/useLoadMoreMessages';
import { actions as chatActions } from '@/slices/chat';

import { getSavedEditContent, resolveMessageMentions, saveChatEdit } from './chatEdit.helpers';

const { DEFAULT_MAX_TOKENS, DEFAULT_STEPS_LIMIT, DEFAULT_TEMPERATURE } = LLMSettingsConstants;

const EMPTY_LLM_SETTINGS = Object.freeze({});
const EMPTY_USERS = [];

const ChatBox = memo(
  forwardRef((props, boxRef) => {
    const {
      fromTheChat,
      hidden = false,
      messageListSX,
      activeParticipant,
      onChangeParticipantSettings,
      onSelectThisParticipant,
      onClearActiveParticipant,
      activeConversation,
      setActiveConversation,
      setChatHistory,
      setIsStreaming,
      isLoadingConversation,
      onDeleteMessage,
      onDeleteAllMessages,
      conversationStarters,
      onEditCanvas,
      selectedCodeBlockInfo,
      interaction_uuid,
      enableMentions = true,
      isAgentsPage = false,
      showParticipantsWelcome = false,
      isEditingAgent,
      onShowAgentEditor,
      onShowPipelineEditor,
      onShowSkillEditor,
      onCloseSkillEditor,
      editingSkill,
      onShowProjectContextEditor,
      onShowToolkitEditor,
      onCloseAgentEditor,
      onClosePipelineEditor,
      activeParticipantDetails,
      isEditorDirty,
      onShowVersionChangeAlert,
      onRefreshParticipantDetails,
      newConversationQuestion,

      // LLM Settings props for modal dialog
      llmSettings = EMPTY_LLM_SETTINGS,
      onSetLLMSettings,
      showWebhookSecret = false,
      onSend = () => true,
      inputPlaceholder = '',
      sendBlockedReason = '',

      // For pipeline running
      onRcvAgentEvent,
      deleteAllRunNodes,
      onHandleAttachment,
      onStopRun,

      //Attachment
      onAttachFiles,
      attachments,
      onDeleteAttachment,
      disableAttachments = false,
      hideAttachments = false,
      onClearAttachments,

      // Internal tools config
      onInternalToolsConfigChange,
      onAddNewUsers,
      isUpdatingInternalToolsConfig,

      // Participant management (for PlusChatButton submenus)
      onCreateAgent,
      onCreatePipeline,
      onCreateSkill,
      onCreateToolkit,
      onDeleteParticipant,

      //Unsaved LLM settings
      unsavedLLMSettings,
      setUnsavedLLMSettings,
      uploadAttachments,
      isUploadingAttachments,
      uploadProgress,
      onOpenArtifactPreview,

      // Override for entity-created routing (e.g. generated-entities tab panel)
      onEntityCreated: onEntityCreatedProp,
      onEntityDeleted: onEntityDeletedProp,
      isReadOnly = false,

      // Allow editing code blocks, tables and diagrams in AI answers; the host must also provide onEditCanvas
      allowEditingChatMessages = !isAgentsPage,
    } = props;

    const styles = chatBoxStyles();
    const allowUserMentions = Boolean(fromTheChat && !isAgentsPage);

    const chatInput = useRef(null);
    const setActiveConversationRef = useRef(setActiveConversation);
    const questionItemRef = useRef();
    const activeConversationRef = useRef(activeConversation);
    // Store the participant_id from conversation creation to use for subsequent messages
    // This ensures we use the correct participant_id even before React state update propagates
    const participantIdRef = useRef(null);
    // Track MCP servers the user declined this session (scoped to current conversation).
    // Map<serverUrl, { tool_name, resource_metadata_url, www_authenticate, resource_metadata }>
    // Resets automatically when the conversation changes — never written to localStorage.
    const sessionDeclinedMcpServersRef = useRef(new Map());
    const lastSentQuestionRef = useRef('');
    const stopRequestedRef = useRef(false);
    const isStreamingRef = useRef(false);
    const stopQueueRef = useRef([]);
    const isDequeuingRef = useRef(false);

    const dispatch = useDispatch();
    const { toastError } = useToast();
    const { rememberSend } = useRejectedSendRecovery({ chatInput, toastError, activeConversationRef });

    // Sockets
    const socket = useContext(SocketContext);
    const { emit: emitContinue } = useSocket(sioEvents.chat_continue_predict);

    const projectId = useSelectedProjectId();

    // Advance notice above the input. Shared by chat, agent and pipeline, all of which render
    // through this component.
    const budgetWarning = useBudgetWarning({ projectId });

    const [regenerate] = useRegenerateMutation();
    const [injectMessage] = useInjectMessageMutation();
    const [conversationEdit] = useConversationEditMutation();
    const [removeAttachment] = useRemoveAttachmentsMutation();
    const [updateChatLlmSettings, { isLoading: modelSettingsAreSaving }] =
      useUpdateParticipantLlmSettingsMutation();

    const { name, id: userId, avatar } = useSelector(state => state.user);
    const sessionExpired = useSelector(state => state.settings?.sessionExpired);

    const { chat_history, pendingHitlMessage } = useMemo(() => {
      const history = activeConversation?.chat_history || [];

      return {
        chat_history: history,
        pendingHitlMessage: getPendingHitlMessage(history),
      };
    }, [activeConversation?.chat_history]);

    const hasPendingHitlInterrupt = Boolean(
      pendingHitlMessage?.hitlInterrupt || pendingHitlMessage?.hitlInterrupts?.length,
    );

    // A clarifying question (ask_user) is a single scalar pause that accepts a
    // free-text answer. Unlike other HITL pauses it should NOT lock the composer:
    // the user may either pick an option on the card or type their own reply,
    // which is routed back as the answer (see onSendMessage).
    const isPendingClarifyingQuestion = useMemo(() => {
      if (!pendingHitlMessage) return false;
      const interrupts = Array.isArray(pendingHitlMessage.hitlInterrupts)
        ? pendingHitlMessage.hitlInterrupts
        : pendingHitlMessage.hitlInterrupt
          ? [pendingHitlMessage.hitlInterrupt]
          : [];
      return interrupts.length === 1 && interrupts[0]?.guardrail_type === 'clarifying_question';
    }, [pendingHitlMessage]);

    const hasBlockingHitlInterrupt = hasPendingHitlInterrupt && !isPendingClarifyingQuestion;

    const statusSource = useMemo(() => {
      const isOwnTurn = msg => {
        const question = chat_history.find(item => item.id === msg.question_id);
        return !question || question.user_id === userId;
      };
      if (pendingHitlMessage && isOwnTurn(pendingHitlMessage)) {
        return { message: pendingHitlMessage, isInterrupt: true };
      }
      const running = [...chat_history]
        .reverse()
        .find(
          msg =>
            msg.role === ROLES.Assistant &&
            (msg.isStreaming || msg.isLoading || msg.isRegenerating) &&
            isOwnTurn(msg),
        );
      return running ? { message: running, isInterrupt: false } : null;
    }, [pendingHitlMessage, chat_history, userId]);

    const statusParticipant = useMemo(
      () =>
        activeConversation?.participants?.find(p => p.id === statusSource?.message?.participant_id) ?? null,
      [activeConversation?.participants, statusSource],
    );

    const hasPendingAuthRequired = useMemo(
      () => hasPendingAuthRequiredAction(chat_history[chat_history.length - 1]),
      [chat_history],
    );

    // Chat states
    const [selectedUsers, setSelectedUsers] = useState([]);
    const [hasStarterBeenSent, setHasStarterBeenSent] = useState(false);
    const [isRegenerating, setIsRegenerating] = useState(false);

    // Mentions states
    const [isMentioningEveryone, setIsMentioningEveryone] = useState(false);
    // People mentioned from the Users panel or the "@" list who have not joined the chat yet
    const [panelMentionedUsers, setPanelMentionedUsers] = useState([]);
    const rememberMentionedUser = useCallback(participant => {
      if (participant?.entity_meta?.id == null) return;
      setPanelMentionedUsers(prev =>
        prev.some(item => item.entity_meta?.id == participant.entity_meta.id) ? prev : [...prev, participant],
      );
    }, []);
    const isWholeTeamChat = activeConversation?.is_private === false;
    const { everyoneMemberIds, isFetchingEveryoneIds, canSendToEveryone } = useEveryoneMentionIds({
      projectId,
      isMentioningEveryone,
      isWholeTeamChat,
      toastError,
    });

    // Speaking mode states
    const [isSpeakingMode, setIsSpeakingMode] = useState(false);

    // Query models data
    const { currentData: modelsData = { items: [], total: 0 } } = useListModelsQuery(
      { projectId, include_shared: true },
      { skip: !projectId },
    );

    // Read-aloud / text-to-speech mini-player (shared with the skill test panel).
    const {
      onAutoSpeak: handleAutoSpeak,
      speakingMessageId,
      speakingSegments,
      spokenRange,
      showPlayer,
      isPlaying,
      stop: stopTTS,
      voicePlayerProps,
    } = useReadAloud({ projectId, socket });

    const isTheUserChattingNow = useMemo(() => {
      const latest40Messages = chat_history.slice(-40);

      let isChatting = false;
      for (let index = 0; index < latest40Messages.length; index++) {
        const message = latest40Messages[index];
        if (message && message.isStreaming && message.participant_id === activeParticipant?.id) {
          if (latest40Messages.find(msg => msg.id === message.question_id && msg.user_id === userId)) {
            isChatting = true;
            break;
          }
        }
      }
      return isChatting;
    }, [activeParticipant?.id, chat_history, userId]);

    const defaultModel = useMemo(() => {
      return modelsData.items.find(model => model.default) || modelsData.items[0] || null;
    }, [modelsData.items]);

    const { selectedModel, setSelectedModel, selectSavedOrDefaultModel } = useSelectedChatModel({
      projectId,
      userId,
      activeConversation,
      modelsData,
      defaultModel,
      isAgentsPage,
      llmSettings,
      isLoadingConversation,
      activeParticipant,
      onClearActiveParticipant,
      onChangeParticipantSettings,
    });

    // Create LLM settings for conversation pages from user settings
    const conversationLlmSettings = useMemo(() => {
      if (isAgentsPage) return llmSettings; // Use prop directly for agents page

      const userSettings = NewConversationHelpers.getChatUserSettings(activeConversation, userId);
      // For steps_limit: prefer value already set by user this session (unsavedLLMSettings),
      // then the persisted conversation meta value, then the default.
      // This ensures the correct value is shown both for new conversations (no meta yet)
      // and after the user changes it in the modal before the first message is sent.
      const stepsLimit =
        unsavedLLMSettings?.steps_limit ?? activeConversation?.meta?.steps_limit ?? DEFAULT_STEPS_LIMIT;

      if (isAutoSelection(userSettings)) {
        return { ...userSettings, steps_limit: stepsLimit };
      }

      const baseSettings = {
        model_name: userSettings?.model_name || '',
        model_project_id: userSettings?.model_project_id || projectId,
        temperature: userSettings?.temperature || DEFAULT_TEMPERATURE,
        max_tokens: userSettings?.max_tokens || DEFAULT_MAX_TOKENS,
        steps_limit: stepsLimit,
      };

      // Only include reasoning_effort if user had it set or if model supports reasoning
      if (userSettings?.reasoning_effort !== undefined) {
        baseSettings.reasoning_effort = userSettings.reasoning_effort;
      } else {
        // Find the selected model to check if it supports reasoning
        const model = ChatHelpers.getSelectedConversationModel(
          activeConversation,
          modelsData.items || [],
          userId,
        );
        if (model?.supports_reasoning) {
          baseSettings.reasoning_effort = defaultReasoningEffortFor(model);
        }
      }

      // A reasoning_effort implies the model rejects a custom temperature (issue #5821)
      if (isLLMSettingsFamilyConflict(baseSettings.temperature, baseSettings.reasoning_effort)) {
        delete baseSettings.temperature;
      }

      return baseSettings;
    }, [
      isAgentsPage,
      llmSettings,
      unsavedLLMSettings,
      activeConversation,
      userId,
      projectId,
      modelsData.items,
    ]);

    // We need this useEffect to keep input value while new conversation creation with attachment upload
    useEffect(() => {
      const currentValue = chatInput.current?.getInputContent() || '';
      const needResetInputValue = newConversationQuestion && uploadProgress === 100;
      const needUpdateInputValue =
        newConversationQuestion &&
        isUploadingAttachments &&
        uploadProgress < 100 &&
        currentValue !== newConversationQuestion;

      if (needUpdateInputValue) chatInput.current?.setValue(newConversationQuestion);
      if (needResetInputValue) chatInput.current?.reset();
    }, [newConversationQuestion, isUploadingAttachments, uploadProgress]);

    const getRegeneratePayload = useCallback(
      ({ question, question_id, participant, conversationUuid, attachmentList }) => {
        const realParticipant = participant || activeParticipant || {};
        // When on agents page, allow model override from dropdown selection
        // Otherwise use agent's configured model
        const llm_settings = isAgentsPage
          ? unsavedLLMSettings || selectionFields(selectedModel)
          : ChatHelpers.getModelSettings(realParticipant);
        switch (realParticipant.entity_name) {
          case ChatParticipantType.Pipelines:
          case ChatParticipantType.Applications:
            return {
              payload: generateApplicationStreamingPayload({
                projectId: realParticipant.entity_meta?.project_id || projectId,
                application_id: realParticipant?.entity_meta.id + '',
                instructions: realParticipant?.entity_settings.instructions,
                llm_settings,
                variables: realParticipant?.entity_settings.variables,
                question,
                tools: realParticipant?.entity_settings.tools,
                name,
                currentVersionId: realParticipant?.entity_settings.version_id,
                attachmentList,
              }),
              project_id: projectId,
              participant_id: realParticipant.id,
              conversation_uuid: conversationUuid || activeConversation?.uuid,
              question_id,
              interaction_uuid,
            };
          case ChatParticipantType.Skills:
            return {
              payload: generateMessagePayload({
                question,
                question_id,
                participant,
                conversation_uuid: conversationUuid || activeConversation?.uuid,
                activeParticipant,
                interaction_uuid,
                projectId,
                selectedModel,
                attachmentList,
                unsavedLLMSettings,
                allowLLMSettingsOverride: isAgentsPage,
              }),
              project_id: projectId,
              participant_id: realParticipant.id,
              conversation_uuid: conversationUuid || activeConversation?.uuid,
              question_id,
              interaction_uuid,
            };
          default:
            // throw new Error('Unsupported participant type for regeneration: ' + realParticipant.entity_name)
            return {
              payload: generateMessagePayload({
                question,
                question_id,
                participant,
                conversation_uuid: conversationUuid || activeConversation?.uuid,
                activeParticipant,
                interaction_uuid,
                projectId,
                selectedModel,
                participants: activeConversation?.participants || [],
                attachmentList,
              }),
              project_id: projectId,
              participant_id: realParticipant.id,
              conversation_uuid: conversationUuid || activeConversation?.uuid,
              question_id,
              interaction_uuid,
            };
        }
      },
      [
        activeParticipant,
        projectId,
        activeConversation?.uuid,
        activeConversation?.participants,
        interaction_uuid,
        name,
        selectedModel,
        isAgentsPage,
        unsavedLLMSettings,
      ],
    );

    const getPayload = useCallback(
      ({
        question,
        question_id,
        participant,
        conversationUuid,
        attachmentList,
        everyoneUserIds,
        mentionedUserIds,
      }) => {
        const isEditRetry = mentionedUserIds !== undefined;
        const targetParticipant = isEditRetry ? participant : activeParticipant;
        // For published agent/pipeline participants on the Chat page, use their entity_settings.llm_settings
        // as fallback so the predict payload carries the correct model override
        const isPublishedAgentParticipant =
          !isAgentsPage &&
          targetParticipant?.entity_meta?.project_id === PUBLIC_PROJECT_ID &&
          (targetParticipant?.entity_name === ChatParticipantType.Applications ||
            targetParticipant?.entity_name === ChatParticipantType.Pipelines);
        const participantLlmSettings = isPublishedAgentParticipant
          ? targetParticipant?.entity_settings?.llm_settings
          : undefined;

        const isSendingToUser = isEditRetry
          ? mentionedUserIds.length > 0
          : Boolean(isMentioningEveryone || selectedUsers.length);

        return generateMessagePayload({
          attachmentList,
          question,
          question_id,
          participant: isSendingToUser ? null : participant,
          conversation_uuid: conversationUuid || activeConversation?.uuid,
          activeParticipant: isSendingToUser ? null : targetParticipant,
          interaction_uuid,
          projectId,
          selectedModel,
          isSendingToUser,
          // Project user ids, not participant ids: a member who never opened the chat has no participant yet
          mentionedUserIds: resolveMessageMentions({
            override: mentionedUserIds,
            isMentioningEveryone,
            selectedUsers,
            everyoneUserIds,
            participants: activeConversation?.participants,
            userId,
          }),
          unsavedLLMSettings: unsavedLLMSettings || participantLlmSettings,
          participants: activeConversation?.participants || [],
          allowLLMSettingsOverride: isAgentsPage || !!participantLlmSettings,
          conversationMeta: activeConversation?.meta,
        });
      },
      [
        activeConversation?.participants,
        activeConversation?.uuid,
        activeConversation?.meta,
        activeParticipant,
        interaction_uuid,
        isAgentsPage,
        isMentioningEveryone,
        projectId,
        selectedModel,
        selectedUsers,
        userId,
        unsavedLLMSettings,
      ],
    );

    const handleError = useCallback(() => {
      if (isRegenerating) {
        setIsRegenerating(false);
      }
    }, [isRegenerating]);

    const onDeleteChatMessage = useCallback(
      async (messageIdToDelete, callback) => {
        if (onDeleteMessage) {
          await onDeleteMessage(messageIdToDelete, callback);
        } else {
          callback?.();
        }
      },
      [onDeleteMessage],
    );

    const onDeleteAllChatMessages = useCallback(
      async callback => {
        await onDeleteAllMessages(callback);
      },
      [onDeleteAllMessages],
    );

    // Injections sent but not yet confirmed consumed. Mirrored into state because the
    // queue is rendered above the input: with no visible "waiting" chip an injection
    // looks like it vanished, since its own bubble is scrolled away behind live pins.
    const [pendingInjections, setPendingInjections] = useState([]);
    const pendingInjectionsRef = useRef(new Map());

    // Acked: the loop folded it in and a timeline pin now shows it, so stop waiting.
    const onInjectionConsumed = useCallback(injectionId => {
      pendingInjectionsRef.current.delete(injectionId);
      stopQueueRef.current = stopQueueRef.current.filter(item => item.id !== injectionId);
      setPendingInjections(prev => prev.filter(item => item.id !== injectionId));
    }, []);

    // User explicitly removed a queued item before it was consumed.
    const onRemovePendingInjection = useCallback(injectionId => {
      pendingInjectionsRef.current.delete(injectionId);
      stopQueueRef.current = stopQueueRef.current.filter(item => item.id !== injectionId);
      setPendingInjections(prev => prev.filter(item => item.id !== injectionId));
    }, []);

    // Drain stopQueueRef one item at a time, using the return value of onPredictStream to detect
    // bail-outs. Returns immediately after a successful emit — the isStreaming effect handles the
    // next dequeue once that stream ends. Loops past bail-outs so a failed send never strands the
    // remaining queue.
    const drainQueue = useCallback(async () => {
      let next = stopQueueRef.current.shift();
      while (next) {
        isDequeuingRef.current = true;
        setPendingInjections(prev => prev.filter(item => item.id !== next.id));

        const emitted = await onPredictStreamRef.current?.(next.text, { skipInputReset: true });
        if (emitted) return; // emit succeeded — isStreaming effect dequeues the rest
        // bail-out (upload failed, sendResult.success === false, etc.): try the next item
        isDequeuingRef.current = false;
        next = stopQueueRef.current.shift();
      }
      isDequeuingRef.current = false;
    }, []);

    // Turn ended: anything still pending was never folded in. Queue unconsumed items for
    // sequential re-send — one message at a time, each only after the previous finishes
    // or is stopped. If streaming has already ended by the time this fires (InjectionConsumedReport
    // arrived after finish_reason cleared isStreaming), send the first item immediately.
    const onInjectionReport = useCallback(
      ({ consumed }) => {
        // Always prune consumed IDs first — on the Stop path the isStreaming effect rescue
        // has already cleared pendingInjectionsRef, so the pending.size check below would
        // exit before reaching this block if we put it after.
        if (consumed?.length) {
          consumed.forEach(id => {
            pendingInjectionsRef.current.delete(id);
            stopQueueRef.current = stopQueueRef.current.filter(item => item.id !== id);
          });
          setPendingInjections(prev => prev.filter(item => !consumed.includes(item.id)));
        }
        const pending = pendingInjectionsRef.current;
        if (!pending.size) return;
        const unconsumed = [...pending.entries()].map(([id, text]) => ({ id, text }));
        pendingInjectionsRef.current = new Map();
        // Items are already visible in pendingInjections (added by onInjectMessage).
        // Just queue them for sequential re-send; they'll be removed from state on dequeue.
        // Flip inFlight so the remove button becomes visible while they wait in the queue.
        stopQueueRef.current.push(...unconsumed);
        const unconsumedIds = new Set(unconsumed.map(item => item.id));
        setPendingInjections(prev =>
          prev.map(item => (unconsumedIds.has(item.id) ? { ...item, inFlight: false } : item)),
        );
        // If the stream already ended and nothing is currently dequeuing, kick off the chain.
        // isDequeuingRef prevents the isStreaming effect and this callback from both sending at once.
        if (!isStreamingRef.current && !isDequeuingRef.current) {
          drainQueue();
        }
      },
      [drainQueue],
    );

    const onEntityCreated = useCallback(
      ({ entity_type, entity_id, version_id, entity_name, is_mcp }) => {
        const participant = buildEntityParticipant({ entity_id, entity_name, version_id, is_mcp, projectId });
        if (entity_type === 'agent') {
          onShowAgentEditor?.(participant);
        } else if (entity_type === 'pipeline') {
          onShowPipelineEditor?.(participant);
        } else if (entity_type === 'skill') {
          onShowSkillEditor?.(participant);
        } else if (entity_type === 'project_context') {
          dispatch(projectContextApis.util.invalidateTags([{ type: 'PROJECT_CONTEXT', id: projectId }]));
          onShowProjectContextEditor?.(participant);
        } else if (entity_type === 'toolkit') {
          onShowToolkitEditor?.(participant);
        }
      },
      [
        dispatch,
        projectId,
        onShowAgentEditor,
        onShowPipelineEditor,
        onShowSkillEditor,
        onShowProjectContextEditor,
        onShowToolkitEditor,
      ],
    );

    const [deleteApplication] = useDeleteApplicationMutation();
    const [deleteSkill] = useDeleteSkillMutation();
    const [deleteProjectContext] = useDeleteProjectContextMutation();
    const [deleteToolkit] = useToolkitDeleteMutation();
    const [updateMessageMeta] = useUpdateMessageMetaMutation();
    const [editMessageMutation] = useEditMessageMutation();

    const onDeleteEntity = useCallback(
      async ({ entity_type, entity_id }, messageId) => {
        try {
          if (entity_type === 'agent' || entity_type === 'pipeline') {
            await deleteApplication({
              projectId,
              applicationId: entity_id,
              entityType: entity_type,
            }).unwrap();
          } else if (entity_type === 'skill') {
            await deleteSkill({ projectId, skillId: entity_id }).unwrap();
          } else if (entity_type === 'project_context') {
            await deleteProjectContext({ projectId }).unwrap();
          } else if (entity_type === 'toolkit') {
            await deleteToolkit({ projectId, toolkitId: entity_id }).unwrap();
          }
          onEntityDeletedProp?.({ entity_type, entity_id });
        } catch (err) {
          toastError(buildErrorMessage(err) || 'Failed to delete entity');
          return;
        }
        const updatedHistory = chat_history.map(msg =>
          msg.created_entities?.length
            ? { ...msg, created_entities: msg.created_entities.filter(e => e.entity_id !== entity_id) }
            : msg,
        );
        setChatHistory(updatedHistory);
        if (messageId) {
          const updatedMsg = updatedHistory.find(msg => msg.id === messageId);
          updateMessageMeta({
            projectId,
            messageId,
            meta: { created_entities: updatedMsg?.created_entities ?? [] },
          });
        }
      },
      [
        projectId,
        chat_history,
        deleteApplication,
        deleteSkill,
        deleteProjectContext,
        deleteToolkit,
        updateMessageMeta,
        setChatHistory,
        toastError,
        onEntityDeletedProp,
      ],
    );

    const { chatHistoryRef, emit, emitLeaveRoom } = useChatSocket({
      mode: 'chat',
      handleError,
      chatHistory: chat_history,
      setChatHistory,
      activeParticipant,
      participants: activeConversation?.participants || [],
      onRcvAgentEvent,
      onInjectionReport,
      onInjectionConsumed,
      isMonoChatting: isAgentsPage,
      onEntityCreated: onEntityCreatedProp ?? onEntityCreated,
    });

    const {
      suggestions: nextInputSuggestions,
      accept: acceptNextInputSuggestion,
      dismiss: dismissNextInputSuggestion,
    } = useNextInputSuggestion({
      chatHistoryRef,
      chatHistory: chat_history,
      conversationUuid: activeConversation?.uuid,
      getInputContent: () => chatInput.current?.getInputContent(),
    });
    const chatRecap = useChatRecap({
      conversationUuid: activeConversation?.uuid,
      storedRecap: activeConversation?.meta?.recap,
    });

    const handleSuggestionSelect = useCallback(
      index => {
        const text = acceptNextInputSuggestion(index);
        if (text) {
          chatInput.current?.setValue(text);
          chatInput.current?.focus();
        }
      },
      [acceptNextInputSuggestion],
    );

    const userParticipantId = useMemo(
      () =>
        activeConversation?.participants.find(
          p => p.entity_name === ChatParticipantType.Users && p.entity_meta?.id === userId,
        )?.id,
      [activeConversation?.participants, userId],
    );

    const { isStreaming, onStopStreaming, disableCleanup, enableCleanup } = useStopStreaming({
      chatHistoryRef,
      chatHistory: chat_history,
      setChatHistory,
      emitLeaveRoom,
      userParticipantId,
      userId,
    });

    // Disable cleanup when editing canvas or agent
    useEffect(() => {
      if (selectedCodeBlockInfo?.canvasId || isEditingAgent) {
        disableCleanup();
      } else {
        enableCleanup();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedCodeBlockInfo?.canvasId, isEditingAgent]);

    useLayoutEffect(() => {
      isStreamingRef.current = isStreaming;
    }, [isStreaming]);
    useEffect(() => {
      setIsStreaming?.(isStreaming);
    }, [isStreaming, setIsStreaming]);

    const {
      setStreamingInfo,
      setConversationStreamingInfo,
      stopStreaming,
      clearConversationStreamingInfo,
      isStreamingNow,
    } = useChatStreaming({
      conversationId: activeConversation?.uuid,
      chatHistory: chat_history,
      onStopStreaming,
      isChatStreaming: !isAgentsPage,
    });

    const stopStreamingRef = useRef(stopStreaming);

    useEffect(() => {
      setActiveConversationRef.current = setActiveConversation;
    }, [setActiveConversation]);

    useEffect(() => {
      stopStreamingRef.current = stopStreaming;
    }, [stopStreaming]);

    useEffect(() => {
      if (isStreaming) return;

      const wasStopRequested = stopRequestedRef.current;
      const lastSentQuestion = lastSentQuestionRef.current;
      lastSentQuestionRef.current = '';
      stopRequestedRef.current = false;

      // Safety net: only rescue pending items when the user explicitly stopped the task.
      // For normal finishes InjectionConsumedReport will arrive and handle it — rescuing
      // early would clear the authoritative map before that report arrives, potentially
      // causing a duplicate send when the report is later processed.
      if (wasStopRequested && pendingInjectionsRef.current.size) {
        const rescued = [...pendingInjectionsRef.current.entries()].map(([id, text]) => ({ id, text }));
        stopQueueRef.current.push(...rescued);
        pendingInjectionsRef.current = new Map();
        const rescuedIds = new Set(rescued.map(item => item.id));
        setPendingInjections(prev =>
          prev.map(item => (rescuedIds.has(item.id) ? { ...item, inFlight: false } : item)),
        );
      }

      // Dequeue one item at a time. isDequeuingRef prevents onInjectionReport from also
      // sending when the report arrives in the same tick as the isStreaming flip.
      if (stopQueueRef.current.length) {
        drainQueue();
      } else {
        // Restore the stopped question only when there's nothing queued to send next.
        // If we dequeued above, onPredictStream will reset the input anyway.
        if (wasStopRequested && lastSentQuestion) {
          chatInput.current?.setValue(lastSentQuestion);
        }
        isDequeuingRef.current = false;
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isStreaming]);

    useEffect(() => {
      activeConversationRef.current = activeConversation;
    }, [activeConversation]);

    // Discard queued items when switching conversations so they can't leak into
    // an unrelated chat via onPredictStreamRef.
    useEffect(() => {
      stopQueueRef.current = [];
      pendingInjectionsRef.current = new Map();
      isDequeuingRef.current = false;
      setPendingInjections([]);
    }, [activeConversation?.uuid]);

    // Reset session-declined MCP servers when the conversation changes
    useEffect(() => {
      sessionDeclinedMcpServersRef.current = new Map();
    }, [activeConversation?.id]);

    // Sync participantIdRef with activeParticipant.id when it changes
    // Clear the ref when participant is deselected to allow switching back to model-only mode
    useEffect(() => {
      if (activeParticipant?.id) {
        participantIdRef.current = activeParticipant.id;
      } else {
        // Clear ref when participant is deselected
        participantIdRef.current = null;
      }
    }, [activeParticipant?.id]);

    // Clear participantIdRef when conversation is reset (no uuid means new conversation)
    useEffect(() => {
      if (!activeConversation?.uuid) {
        participantIdRef.current = null;
      }
    }, [activeConversation?.uuid]);

    const handleStopStreaming = useCallback(() => {
      stopRequestedRef.current = true;
      stopStreamingRef.current?.();
      onStopRun?.();
    }, [onStopRun]);

    const { openAlert, isDeletingAll, onDeleteAnswer, onDeleteAll, onConfirmDelete, onCloseAlert } =
      useDeleteMessageAlert({
        setChatHistory,
        chatInput,
        onDeleteChatMessage,
        onDeleteAllChatMessages,
        deleteAllRunNodes,
        onStopTTS: stopTTS,
        dismissNextInputSuggestion,
      });

    const onClickClearChat = useCallback(() => {
      if (chat_history?.length) {
        if (isAgentsPage) {
          stopTTS?.();
          const chatHistory = !activeParticipantDetails?.version_details?.welcome_message
            ? []
            : [
                ChatHelpers.getWelcomeMessage(
                  activeParticipantDetails?.version_details?.welcome_message,
                  activeParticipantDetails?.id,
                ),
              ];

          const conversationParticipant = {
            id: activeParticipantDetails?.id,
            entity_name: 'application',
            entity_meta: {
              id: activeParticipantDetails?.id,
              name: activeParticipantDetails?.name,
              project_id: activeParticipantDetails?.project_id,
            },
            entity_settings: {
              variables: activeParticipantDetails?.version_details?.variables || [],
              instructions: activeParticipantDetails?.version_details?.instructions || '',
              tools: activeParticipantDetails?.version_details?.tools || [],
              llm_settings: activeParticipantDetails?.version_details?.llm_settings || {},
              version_id: activeParticipantDetails?.version_details?.id,
              icon_meta: activeParticipantDetails?.version_details?.meta?.icon_meta || {},
              ...(activeParticipantDetails?.version_details?.agent_type && {
                agent_type: activeParticipantDetails.version_details.agent_type,
              }),
            },
            meta: {
              name: activeParticipantDetails?.name,
            },
          };

          setChatHistory(chatHistory);
          setActiveConversation({
            name: `Chat with ${activeParticipantDetails.name}`,
            is_private: true,
            source: 'agent',
            participants: [conversationParticipant],
            chat_history: chatHistory,
            isNew: true,
            isApplicationChat: true,
          });

          chatInput.current?.reset();
        } else {
          onDeleteAll();
        }

        clearConversationStreamingInfo?.();
      }
    }, [
      chat_history?.length,
      isAgentsPage,
      clearConversationStreamingInfo,
      activeParticipantDetails,
      setChatHistory,
      setActiveConversation,
      onDeleteAll,
      stopTTS,
    ]);

    const hideClearChat = useMemo(
      () => activeConversation?.isNew || activeConversation?.isPlayback || !activeConversation?.name,
      [activeConversation],
    );

    const disableClearChat = useMemo(
      () =>
        activeConversation?.author_id !== userId ||
        activeConversation?.isPlayback ||
        !activeConversation?.chat_history?.length,
      [activeConversation, userId],
    );

    useEffect(() => {
      if (
        !chat_history?.length ||
        (chat_history?.length === 1 && chat_history[0].id === WELCOME_MESSAGE_ID)
      ) {
        setHasStarterBeenSent(false);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [chat_history?.length]);

    useImperativeHandle(boxRef, () => ({
      onClear: onClickClearChat,
      mentionUser: (content, participant) => {
        rememberMentionedUser(participant);
        chatInput.current?.mentionUser(content);
      },
      selectEveryoneMention: () => {
        onSelectUserMention(MENTION_EVERYONE_USER);
      },
      stopAll: handleStopStreaming,
    }));
    const isSendingToUser = isMentioningEveryone || selectedUsers.length > 0;
    // Direct state management instead of useScrollUserInputEffect hook
    const [askingQuestionId, setAskingQuestionId] = useState();

    const onRemoveAttachment = useCallback(
      async (fileName, needToRemoveFromStorage) => {
        try {
          // If the attachment has been uploaded (has URL), call API to remove it from server
          if (activeConversation?.id) {
            await removeAttachment({
              projectId,
              conversationId: activeConversation.id,
              attachments: [{ name: fileName }],
              keep_in_storage: !needToRemoveFromStorage,
            }).unwrap();
          }

          if (attachments.length) {
            // Remove from local state
            const localIndex = attachments.findIndex(item => item.name === fileName);

            if (localIndex !== -1) onDeleteAttachment?.(localIndex);
          }
        } catch (error) {
          toastError(buildErrorMessage(error) || 'Failed to remove attachment');
        }
      },
      [activeConversation?.id, attachments, onDeleteAttachment, projectId, removeAttachment, toastError],
    );

    const {
      slashPhase,
      slashToolkitQuery,
      slashToolQuery,
      slashSelectedToolkit,
      slashIsQueryFinal,
      slashOnKeyDown,
      participantToolkits,
      resetSlash,
      clearMentions,
      onSlashSelectToolkit,
      onSlashCommitMention,
      onSlashInputChange,
      slashHighlightRanges,
      slashActiveIndex,
      slashSetActiveIndex,
      slashItemCountRef,
      slashOnConfirmActiveRef,
    } = useSlashMention({ chatInput, activeConversation });

    const {
      skillPhase,
      filteredItems: skillFilteredItems,
      committedMentions: skillCommittedMentions,
      highlightedIndex: skillHighlightedIndex,
      onSkillInputChange,
      onSkillKeyDown,
      onSelectSkill,
      resetSkill,
      skillHighlightRanges,
      emptyLabel: skillEmptyLabel,
    } = useChatSkillMention({
      chatInput,
      activeParticipant,
      activeParticipantDetails,
      projectId,
      participants: activeConversation?.participants,
    });

    const isSkillPhaseActive = skillPhase !== MentionConstants.MentionPhase.Idle;

    const onPredictStream = useCallback(
      async (question, { skipInputReset = false } = {}) => {
        let emitted = false;
        // Before sending a new message, track any pending MCP server (that required auth) as session-declined.
        // This handles the case where user sends a new message instead of clicking Continue.
        // Only the last message can have actionRequired status.
        const lastMessage = chat_history[chat_history.length - 1];
        const authRequiredAction = lastMessage?.toolActions?.find(
          action => action.status === ToolActionStatus.actionRequired,
        );
        const serverUrl = authRequiredAction?.toolOutputs?.server_url;
        if (serverUrl) {
          const authOutputs = authRequiredAction?.toolOutputs || {};
          const authMeta = authRequiredAction?.toolMeta || {};
          sessionDeclinedMcpServersRef.current.set(serverUrl, {
            actual_server_url: authMeta.server_url || null,
            tool_name: authOutputs.tool_name || '',
            resource_metadata_url: authOutputs.resource_metadata_url || null,
            www_authenticate: authOutputs.www_authenticate || null,
            resource_metadata: authOutputs.resource_metadata || null,
            toolkit_type: authOutputs.toolkit_type || null,
          });
        }

        if (!canSendToEveryone()) return false;
        const participant = activeParticipant;
        const question_id = uuidv4(); // Use uuidv4 instead of useId hook
        const makeEventPayload = conversationUuid =>
          getPayload({
            question,
            participant,
            question_id,
            conversationUuid,
            attachmentList: attachments,
            everyoneUserIds: everyoneMemberIds,
          });
        let newMessages = initializeNewMessages({
          question,
          question_id,
          participant,
          userId,
          name,
          avatar,
          isSendingToUser,
        });
        const initialConversationUuid = activeConversation?.uuid;
        let eventPayload = makeEventPayload(initialConversationUuid);
        // Tracked app-wide so a failure after the user left is shown in this chat on return
        if (initialConversationUuid && !isSendingToUser && participant?.entity_name !== 'user') {
          dispatch(
            sendFailuresActions.trackSend({
              questionId: question_id,
              conversationUuid: initialConversationUuid,
              question,
              userMessage: newMessages.find(message => message.role === ROLES.User),
            }),
          );
        }

        // Prepare message data for onSend callback
        const messageData = {
          userInput: question,
          newMessages,
          eventPayload,
          needsConversationCreation: !activeConversation?.uuid && isAgentsPage,
          participant,
          question_id,
        };

        let sendResult = { success: true };
        if (onSend) {
          sendResult = await onSend(messageData);
          // If onSend returns an updated event payload, use it
          if (sendResult?.updatedEventPayload) {
            eventPayload = sendResult.updatedEventPayload;
            // Store the participant_id for subsequent messages (before React state update propagates)
            if (eventPayload.participant_id) {
              participantIdRef.current = eventPayload.participant_id;
            }
          }
          // Also store participant_id from returned activeParticipant (used by createOrUseConversation)
          if (sendResult?.activeParticipant?.id) {
            participantIdRef.current = sendResult.activeParticipant.id;
          }
          // If onSend returns updated messages (with correct participant IDs), use them
          if (sendResult?.updatedMessages) {
            newMessages = sendResult.updatedMessages;
          }
        }

        // Ensure participant_id is set even if activeParticipant.id is undefined
        // (can happen when React state update hasn't propagated yet)
        // But skip this when sending to a user via @mention - agent should not respond
        if (!isSendingToUser && !eventPayload.participant_id && participantIdRef.current) {
          eventPayload.participant_id = participantIdRef.current;
        }

        const {
          success,
          messages,
          updatedAttachments,
          error: uploadError,
        } = await uploadAttachments({
          attachments,
          conversationId: activeConversation?.id || sendResult.createdConversation?.id || '',
          messages: newMessages,
        });
        const isAwayFromConversation = () =>
          !!initialConversationUuid && activeConversationRef.current?.uuid !== initialConversationUuid;
        if (success) {
          newMessages = messages;
          // Rebuild event payload with sanitized attachment names if they were updated
          if (updatedAttachments) {
            // Preserve participant_id from the existing eventPayload (which may have been set by onSend)
            // This is important when creating a new conversation with attachments, as onSend may create
            // the participant and return its ID in updatedEventPayload, which would otherwise be lost
            // when rebuilding the payload for sanitized attachments
            const existingParticipantId = eventPayload?.participant_id;
            const isNewConversationCreated = sendResult?.createdConversation && !activeConversation?.uuid;

            eventPayload = getPayload({
              question,
              participant,
              question_id,
              conversationUuid: activeConversation?.uuid || sendResult.createdConversation?.uuid,
              attachmentList: updatedAttachments,
              everyoneUserIds: everyoneMemberIds,
            });

            // For agent chats with new conversation creation, always preserve the existing participant_id
            // to prevent "participant does not exist" errors when attachments are involved
            // But skip this when sending to a user via @mention - agent should not respond
            if (!isSendingToUser) {
              if (isAgentsPage && isNewConversationCreated && existingParticipantId) {
                eventPayload.participant_id = existingParticipantId;
              } else {
                // Restore participant_id if it was set but not included in the rebuilt payload
                if (existingParticipantId && !eventPayload.participant_id)
                  eventPayload.participant_id = existingParticipantId;

                // Also fall back to stored participant_id ref if still undefined
                if (!eventPayload.participant_id && participantIdRef.current)
                  eventPayload.participant_id = participantIdRef.current;
              }
            }
          }
        } else {
          if (isAwayFromConversation()) {
            dispatch(
              sendFailuresActions.recordFailure({
                questionId: question_id,
                conversationUuid: initialConversationUuid,
                error: uploadError,
              }),
            );
          } else {
            dispatch(sendFailuresActions.settleSend({ questionId: question_id }));
          }
          return;
        }

        // Left while awaiting onSend / upload: still send to the original chat, but leave the open one alone
        if (isAwayFromConversation()) {
          if (sendResult?.success !== false) {
            const conversationUuid = eventPayload?.conversation_uuid || initialConversationUuid;
            dispatch(sendFailuresActions.trackAwaySend({ questionId: question_id, conversationUuid }));
            emit({ ...eventPayload, conversation_uuid: conversationUuid });
            if (!isSendingToUser && participant?.entity_name !== 'user') {
              // Bound to the original chat so its Stop button shows on return
              setConversationStreamingInfo(conversationUuid, question_id);
            }
            emitted = true;
            // One input serves every chat: the sent text must not stay in the open chat's composer
            if (!skipInputReset && chatInput.current?.getInputContent() === question) {
              chatInput.current.reset();
            }
          } else {
            dispatch(sendFailuresActions.settleSend({ questionId: question_id }));
          }
          return emitted;
        }

        // Continue with common logic if sending was successful
        if (sendResult?.success !== false) {
          setChatHistory(prevMessages => {
            return [...prevMessages, ...newMessages];
          });
          setAskingQuestionId(question_id);

          // Only set streaming info if not sending to users (captured before state is cleared)
          if (!isSendingToUser && participant?.entity_name !== 'user') {
            setStreamingInfo(question_id);
          }

          // Only emit if we have a conversation UUID (either existing or newly created)
          // Ensure conversation_uuid is properly set in the payload
          // Check multiple sources: eventPayload (may be set by onSend), sendResult.createdConversation (new conv), activeConversation (existing)
          const conversationUuid =
            eventPayload?.conversation_uuid ||
            sendResult?.createdConversation?.uuid ||
            activeConversation?.uuid;
          if (conversationUuid) {
            rememberSend(question_id, question, conversationUuid);
            emit({
              ...eventPayload,
              conversation_uuid: conversationUuid,
            });
            clearMentions();
            emitted = true;
          }

          // If a brand-new conversation was just created and the user had set a custom steps_limit
          // before sending the first message, persist it to the conversation meta now.
          const newlyCreatedConversationId = sendResult?.createdConversation?.id;
          if (
            newlyCreatedConversationId &&
            !activeConversation?.id &&
            unsavedLLMSettings?.steps_limit !== undefined
          ) {
            conversationEdit({
              projectId,
              id: newlyCreatedConversationId,
              meta: { steps_limit: unsavedLLMSettings.steps_limit },
            });
          }

          lastSentQuestionRef.current = question;
          onClearAttachments?.();
          if (!skipInputReset) {
            chatInput.current?.reset();
          }
          // Handle participant state changes
          if (participant?.entity_name === ChatParticipantType.Users) {
            onClearActiveParticipant(true);
          } else if (!participant) {
            setSelectedUsers([]);
            setIsMentioningEveryone(false);
            onClearActiveParticipant(true);
          }
        }
        return emitted;
      },
      [
        activeConversation,
        activeParticipant,
        attachments,
        avatar,
        chat_history,
        clearMentions,
        conversationEdit,
        dispatch,
        emit,
        getPayload,
        isAgentsPage,
        canSendToEveryone,
        everyoneMemberIds,
        isSendingToUser,
        name,
        rememberSend,
        onClearActiveParticipant,
        onClearAttachments,
        onSend,
        projectId,
        setAskingQuestionId,
        setChatHistory,
        setConversationStreamingInfo,
        setSelectedUsers,
        setStreamingInfo,
        unsavedLLMSettings,
        uploadAttachments,
        userId,
      ],
    );

    const onCopyToClipboard = useCopyChatMessage(chat_history);

    const onRegenerateAnswer = useCallback(
      async (uuid, messageParticipant, updatedItems, newAttachmentItems, mentionedUserIds) => {
        stopTTS();
        chatInput.current?.pauseSpeakingMode?.();
        setChatHistory(prevMessages => {
          return prevMessages.map(message =>
            message.id !== uuid ? message : ChatHelpers.prepareMessageForRegeneration(message),
          );
        });
        chatInput.current?.reset();
        const oldAnswer = chat_history.find(item => item.id === uuid);
        const questionIndex = chat_history.findIndex(item => item.id === oldAnswer?.question_id);
        const theQuestion =
          chat_history[questionIndex]?.message_items?.find(item => item.item_type === 'text_message')
            ?.item_details?.content || '';
        lastSentQuestionRef.current = theQuestion;
        const attachmentList =
          newAttachmentItems !== undefined
            ? newAttachmentItems.map(i => ({ filepath: i.item_details.filepath }))
            : (
                chat_history[questionIndex]?.message_items?.filter(
                  item => item.item_type === 'attachment_message',
                ) || []
              ).map(i => ({ filepath: i.item_details.filepath }));
        const question_id = chat_history[questionIndex]?.id;
        const leftChatHistory = chat_history.slice(0, questionIndex);

        const payload = getRegeneratePayload({
          question: theQuestion,
          question_id,
          participant: messageParticipant,
          chatHistory: leftChatHistory,
          attachmentList,
        });
        payload.message_id = uuid;
        payload.stream_id = uuid;
        if (updatedItems?.length) {
          payload.updated_items = updatedItems;
          if (mentionedUserIds !== undefined) payload.mentioned_user_ids = mentionedUserIds;
        }
        setTimeout(() => {
          setStreamingInfo(question_id);
        }, 20);
        const { error: regenerateError } = await regenerate({
          ...payload,
          sid: socket?.id,
          projectId,
          id: uuid,
        });
        if (regenerateError?.data?.error === 'input_guardrail_blocked') {
          // Nothing was stored or sent; settle the answer with the block card (#6886)
          const { categories, rules, message_key, message } = regenerateError.data;
          setChatHistory(prevMessages =>
            applyInputGuardrailBlocked(prevMessages, {
              messageId: uuid,
              verdict: {
                action: InputGuardrailConstants.INPUT_GUARDRAIL_ACTIONS.BLOCK,
                categories,
                rules,
                message_key,
              },
              message,
            }),
          );
          return;
        }
        if (regenerateError) {
          const reason = ChatHelpers.toRegenerationReason(buildErrorMessage(regenerateError));
          const code = readRefusal(regenerateError)?.code;
          toastError(reason);
          setChatHistory(prevMessages => {
            return prevMessages.map(message =>
              message.id !== uuid
                ? message
                : ChatHelpers.applyMessageRegenerationError(message, reason, code),
            );
          });
        }
      },
      [
        setChatHistory,
        chat_history,
        getRegeneratePayload,
        setStreamingInfo,
        regenerate,
        socket?.id,
        projectId,
        stopTTS,
        toastError,
      ],
    );

    /**
     * Continue MCP execution - shared logic for both auth success and skip auth flows.
     * @param {string} messageId - The message ID to continue from
     * @param {boolean} addToIgnoreList - If true, adds the toolkit to this run's declined list
     * @param {string} authorizationRequestId - Exact durable request to resolve
     * @param {object} selectedAuthorizationAction - Card/routing metadata for that request
     */
    const continueMcpExecution = useCallback(
      async (messageId, addToIgnoreList = false, authorizationRequestId, selectedAuthorizationAction) => {
        const message = chat_history.find(item => item.id === messageId);
        const questionIndex = chat_history.findIndex(item => item.id === message?.question_id);
        const theQuestion =
          chat_history[questionIndex]?.message_items?.find(item => item.item_type === 'text_message')
            ?.item_details?.content || 'Continue';
        if (!message) {
          return;
        }

        // Track or remove the MCP server in the session-declined ref (never localStorage)
        const authRequiredAction =
          selectedAuthorizationAction ||
          message.toolActions?.find(
            action =>
              action.status === ToolActionStatus.actionRequired &&
              (!authorizationRequestId ||
                action.authorizationRequestId === authorizationRequestId ||
                action.id === authorizationRequestId),
          );
        const serverUrl = authRequiredAction?.toolOutputs?.server_url;
        if (addToIgnoreList) {
          // User clicked "Skip" — track as declined for this conversation only
          if (serverUrl) {
            const outputs = authRequiredAction?.toolOutputs || {};
            const toolMeta = authRequiredAction?.toolMeta || {};
            const authorizationServers =
              outputs.authorization_servers ||
              toolMeta.authorization_servers ||
              toolMeta.resource_metadata?.authorization_servers ||
              null;
            const skipReason =
              outputs.skip_reason || outputs.denial_reason || 'User skipped MCP login for this run.';
            sessionDeclinedMcpServersRef.current.set(serverUrl, {
              actual_server_url: toolMeta.server_url || null,
              tool_name: outputs.tool_name || toolMeta.tool_name || authRequiredAction?.name || '',
              resource_metadata_url: outputs.resource_metadata_url || toolMeta.resource_metadata_url || null,
              www_authenticate: outputs.www_authenticate || toolMeta.www_authenticate || null,
              resource_metadata: outputs.resource_metadata || toolMeta.resource_metadata || null,
              authorization_servers: authorizationServers,
              toolkit_type: outputs.toolkit_type || toolMeta.toolkit_type || null,
              skip_reason: skipReason,
            });
          }
        } else {
          // Auth succeeded — remove from session-declined so the tool is available again
          if (serverUrl) {
            sessionDeclinedMcpServersRef.current.delete(serverUrl);
          }
        }

        const { question_id, threadId } = message;
        const authMeta = authRequiredAction?.toolMeta || {};
        const resumeThreadId =
          authMeta.resume_strategy === 'aggregate_child'
            ? authMeta.child_thread_id || authMeta.thread_id
            : authMeta.root_thread_id || threadId;
        const authorizationAction = addToIgnoreList ? 'skip' : 'authorize';
        const exactRequestId =
          authorizationRequestId || authRequiredAction?.authorizationRequestId || authRequiredAction?.id;

        const sessionDeclinedMcpServers = [...sessionDeclinedMcpServersRef.current.entries()].map(
          ([url, { actual_server_url, ...rest }]) => ({
            server_url: actual_server_url || url,
            ...rest,
          }),
        );

        const continuePayload = {
          conversation_uuid: activeConversation?.uuid,
          projectId,
          message_id: messageId,
          thread_id: resumeThreadId,
          participants: activeConversation?.participants || [],
          question: theQuestion,
          sessionDeclinedMcpServers,
        };
        const isDurableAuthorization =
          authMeta.guardrail_type === 'mcp_auth' && Boolean(authMeta.interrupt_id);
        const shouldQueueWithRootHitl = shouldQueueRootAuthorizationWithHitl(
          authMeta,
          pendingHitlMessage,
          messageId,
        );
        if (shouldQueueWithRootHitl) {
          // Root-scoped durable MCP auth shares the same LangGraph checkpoint as
          // sensitive-tool HITL cards. Route it through the root queue so rapid
          // auth + sensitive decisions cannot launch concurrent worker resumes.
          setChatHistory(prevMessages =>
            prevMessages.map(msg =>
              msg.id !== messageId
                ? msg
                : {
                    ...msg,
                    toolActions: msg.toolActions?.filter(
                      action =>
                        action.authorizationRequestId !== exactRequestId && action.id !== exactRequestId,
                    ),
                  },
            ),
          );
          onHitlResumeRef.current?.({
            action: authorizationAction,
            value: '',
            toolCallId: authMeta.tool_call_id,
            interruptId: exactRequestId,
            guardrailType: authMeta.guardrail_type,
            sessionDeclinedMcpServers,
          });
          return;
        }
        const payload = isDurableAuthorization
          ? generateMcpContinuePayload({
              ...continuePayload,
              authorization_request_id: exactRequestId,
              authorization_action: authorizationAction,
              mcp_auth_decisions: [
                {
                  interrupt_id: exactRequestId,
                  tool_call_id: authMeta.tool_call_id,
                  child_thread_id: authMeta.child_thread_id,
                  action: authorizationAction,
                  value: '',
                },
              ],
            })
          : generateChatContinuePayload(continuePayload);

        setChatHistory(prevMessages =>
          prevMessages.map(msg =>
            msg.id !== messageId
              ? msg
              : {
                  ...msg,
                  isLoading: true,
                  isStreaming: true,
                  toolActions: msg.toolActions?.filter(
                    action =>
                      action.authorizationRequestId !== exactRequestId && action.id !== exactRequestId,
                  ),
                },
          ),
        );

        setStreamingInfo(question_id);
        emitContinue(payload);
      },
      [
        chat_history,
        activeConversation,
        projectId,
        pendingHitlMessage,
        setChatHistory,
        setStreamingInfo,
        emitContinue,
      ],
    );

    /**
     * Continue execution after token limit interruption.
     * Sends a chat continue payload using the existing conversation, question, and participant context,
     * allowing the backend to resume the interrupted response without re-sending LLM settings.
     */
    const onContinueTokenLimitExecution = useCallback(
      async messageId => {
        const message = chat_history.find(item => item.id === messageId);
        const questionIndex = chat_history.findIndex(item => item.id === message?.question_id);
        const theQuestion =
          chat_history[questionIndex]?.message_items?.find(item => item.item_type === 'text_message')
            ?.item_details?.content || 'Continue';
        if (!message) {
          return;
        }

        const { question_id, threadId } = message;

        const payload = generateChatContinuePayload({
          conversation_uuid: activeConversation?.uuid,
          projectId,
          message_id: messageId,
          thread_id: threadId,
          participants: activeConversation?.participants || [],
          question: theQuestion,
          tokenLimitContinuation: true,
        });

        // Update UI to show it's continuing and clear the confirmation state
        setChatHistory(prevMessages =>
          prevMessages.map(msg =>
            msg.id !== messageId
              ? msg
              : {
                  ...msg,
                  isLoading: true,
                  isStreaming: true,
                  // Clear requiresConfirmation state since user confirmed to continue
                  requiresConfirmation: undefined,
                  // Flag to prevent StartTask from resetting content on continuation
                  isContinuing: true,
                },
          ),
        );

        dismissNextInputSuggestion();
        setStreamingInfo(question_id);
        emitContinue(payload);
      },
      [
        chat_history,
        activeConversation,
        projectId,
        setChatHistory,
        setStreamingInfo,
        emitContinue,
        dismissNextInputSuggestion,
      ],
    );

    // A separately dispatched worker child is resumed only once, so decisions
    // belonging to that durable child are grouped here. In-process root
    // aggregates do not use this buffer: the SDK supports one leaf decision per
    // root resume and checkpoints the unresolved siblings.
    const pendingDecisionsRef = useRef({ messageId: null, decisions: {} });
    // A root LangGraph checkpoint can accept only one resume command at a time.
    // Keep cards independently actionable and coalesce rapid choices into one
    // multi-decision resume. Choices made during an in-flight resume form the
    // next batch. This stays lightweight: no worker park-and-dispatch task per
    // paused child.
    const rootHitlResumeQueueRef = useRef({
      messageId: null,
      inFlightIdentities: [],
      requiredTurnEndRevision: 0,
      decisions: [],
    });
    const rootHitlBatchTimerRef = useRef(null);
    const onHitlResumeRef = useRef(null);

    const onHitlResume = useCallback(
      async resumeRequest => {
        const rootBatch = Array.isArray(resumeRequest?.rootBatch) ? resumeRequest.rootBatch : null;
        const primaryRequest = rootBatch?.[0] || resumeRequest || {};
        const sessionDeclinedMcpServers =
          [...(rootBatch || [])].reverse().find(request => Array.isArray(request?.sessionDeclinedMcpServers))
            ?.sessionDeclinedMcpServers || resumeRequest?.sessionDeclinedMcpServers;
        const {
          action,
          value,
          toolCallId: providedToolCallId,
          interruptId: providedInterruptId,
          guardrailType,
        } = primaryRequest;
        const lastMessage = pendingHitlMessage;
        if (!lastMessage) return;

        const interrupts = Array.isArray(lastMessage.hitlInterrupts)
          ? lastMessage.hitlInterrupts
          : lastMessage.hitlInterrupt
            ? [lastMessage.hitlInterrupt]
            : [];

        // The edit path (chat input -> onHitlResume({ action: 'edit', value }))
        // carries no toolCallId. When exactly one interrupt remains, derive it
        // from that sole entry so a single still-pending parallel/fan-out child
        // keeps its tool_call_id-routed resume path instead of falling back to
        // the legacy hitl_action shape (which the SDK can't match to the child).
        const selectedIdentity =
          providedInterruptId || (interrupts.length === 1 ? getInterruptIdentity(interrupts[0]) : undefined);
        const rootBatchIdentities = new Set((rootBatch || []).map(decision => decision.interruptId));
        const rootBatchEntries = rootBatch
          ? interrupts.filter(entry => rootBatchIdentities.has(getInterruptIdentity(entry)))
          : [];
        const decidedEntry =
          rootBatchEntries[0] ||
          (selectedIdentity
            ? interrupts.find(entry => getInterruptIdentity(entry) === selectedIdentity)
            : providedToolCallId
              ? interrupts.find(entry => entry?.tool_call_id === providedToolCallId)
              : undefined);
        const toolCallId =
          providedToolCallId ||
          decidedEntry?.tool_call_id ||
          (interrupts.length === 1 ? interrupts[0]?.tool_call_id || undefined : undefined);
        // Track 2 fan-out child: each paused child carries its OWN thread_id and
        // resumes INDEPENDENTLY — emit immediately on that child's thread while
        // siblings keep running, instead of batching until every card is decided.
        // ``child_thread_id`` is the durable worker route backed by Core's Redis
        // launch stash. ``thread_id`` may identify a deeper in-process LangGraph
        // leaf and must stay inside the per-leaf decision, not become the socket
        // resume route.
        const childThreadId = getHitlResumeThreadId(decidedEntry);
        const isFanoutChild = Boolean(childThreadId);
        const isSupervisedChild = decidedEntry?.resume_strategy === 'supervised_child';
        const usesDurablePipelineHistory =
          interrupts.length === 1 &&
          !isFanoutChild &&
          !isSupervisedChild &&
          isPipelineHitlHistoryInterrupt(decidedEntry);
        const resumeGroup = rootBatch ? rootBatchEntries : getHitlResumeGroup(interrupts, decidedEntry);

        // Detect a (Track 1) parallel aggregate by the PRESENCE of the
        // hitlInterrupts array (hooks.js sets it only for backend
        // `hitl_interrupts`), not by length > 1. A multi-round batch may have only
        // ONE still-pending child yet must still resume via `hitl_decisions`
        // (routed by tool_call_id) — the single `hitl_action` path would drop the
        // SDK to the sequential resume and the suffixed child thread_id would
        // never match. Fan-out children take the independent path above instead.
        // A clarifying-question ('answer') is always a single scalar pause — it
        // never fans out — so it must resume via top-level hitl_action/hitl_value,
        // never the hitl_decisions list protocol.
        const isParallel =
          action !== 'answer' &&
          !isFanoutChild &&
          !isSupervisedChild &&
          !usesDurablePipelineHistory &&
          ((Array.isArray(lastMessage.hitlInterrupts) && lastMessage.hitlInterrupts.length > 0) ||
            guardrailType === 'mcp_auth' ||
            rootBatch?.some(decision => decision.guardrailType === 'mcp_auth')) &&
          Boolean(selectedIdentity || toolCallId);
        let parallelDecisions;

        // Single-process supervisor (#6264): send one exact decision immediately
        // on the active root thread. Core's offer/commit handshake assigns live
        // ownership without starting another agent process.
        if (isSupervisedChild && !rootBatch) {
          const decisionIdentity = getInterruptIdentity(decidedEntry);
          const supervisedPayload = generateChatContinuePayload({
            conversation_uuid: activeConversation?.uuid,
            projectId,
            message_id: lastMessage.id,
            thread_id: decidedEntry?.root_thread_id || lastMessage.threadId,
            participants: activeConversation?.participants || [],
            question: action === 'edit' ? (value ?? '') : action,
            sessionDeclinedMcpServers,
          });
          supervisedPayload.hitl_resume = true;
          supervisedPayload.hitl_decisions = [
            {
              interrupt_id: decisionIdentity,
              tool_call_id: toolCallId,
              action,
              value: value ?? '',
            },
          ];
          setChatHistory(prevMessages =>
            prevMessages.map(msg =>
              msg.id !== lastMessage.id || !Array.isArray(msg.hitlInterrupts)
                ? msg
                : {
                    ...msg,
                    isLoading: false,
                    isStreaming: true,
                    resumingAgentPaths: [getActionOwnerPath(decidedEntry)].filter(path => path.length),
                    hitlInterrupts: msg.hitlInterrupts.map(entry =>
                      getInterruptIdentity(entry) === decisionIdentity
                        ? { ...entry, decided: true, hidden: true }
                        : entry,
                    ),
                  },
            ),
          );
          emitContinue(supervisedPayload);
          return;
        }

        // Track 2 independent child resume: emit this child's decision NOW on its
        // own thread; clear ONLY this child's card and leave the parent message
        // streaming so running siblings keep their live boxes + shimmer.
        if (isFanoutChild) {
          if (pendingDecisionsRef.current.messageId !== lastMessage.id) {
            pendingDecisionsRef.current = { messageId: lastMessage.id, decisions: {} };
          }
          const decisionIdentity = getInterruptIdentity(decidedEntry);
          pendingDecisionsRef.current.decisions[decisionIdentity] = {
            ...(decidedEntry?.interrupt_id ? { interrupt_id: decidedEntry.interrupt_id } : {}),
            ...(decidedEntry?.thread_id ? { thread_id: decidedEntry.thread_id } : {}),
            ...(decidedEntry?.child_thread_id ? { child_thread_id: decidedEntry.child_thread_id } : {}),
            tool_call_id: toolCallId,
            action,
            value: value ?? '',
          };

          setChatHistory(prevMessages =>
            prevMessages.map(msg =>
              msg.id !== lastMessage.id || !Array.isArray(msg.hitlInterrupts)
                ? msg
                : {
                    ...msg,
                    exception: undefined,
                    hitlInterrupts: msg.hitlInterrupts.map(entry =>
                      getInterruptIdentity(entry) === decisionIdentity ? { ...entry, decided: true } : entry,
                    ),
                  },
            ),
          );

          const resumeIdentities = new Set(resumeGroup.map(getInterruptIdentity));
          const groupComplete = [...resumeIdentities].every(
            identity => pendingDecisionsRef.current.decisions[identity],
          );
          if (!groupComplete) return;

          const childPayload = generateChatContinuePayload({
            conversation_uuid: activeConversation?.uuid,
            projectId,
            message_id: lastMessage.id,
            thread_id: childThreadId,
            participants: activeConversation?.participants || [],
            question: action === 'edit' ? (value ?? '') : action,
          });
          childPayload.hitl_resume = true;
          childPayload.thread_id = childThreadId;
          childPayload.hitl_decisions = [...resumeIdentities].map(
            identity => pendingDecisionsRef.current.decisions[identity],
          );
          resumeIdentities.forEach(identity => {
            delete pendingDecisionsRef.current.decisions[identity];
          });

          // Keep the disabled cards until Core accepts the resume. StartTask is
          // the acceptance signal and removes only this decided child group;
          // socket_validation_error restores the cards for another attempt.
          emitContinue(childPayload);
          return;
        }

        // In-process root aggregate: retire every clicked card immediately, then
        // coalesce rapid choices before issuing the single checkpoint command.
        // The root returns any still-pending siblings with stable public IDs.
        if (isParallel && !rootBatch) {
          const decisionIdentity = selectedIdentity || getInterruptIdentity(decidedEntry);
          const queuedDecision = {
            action,
            value: value ?? '',
            toolCallId,
            interruptId: decisionIdentity,
            ...(guardrailType ? { guardrailType } : {}),
            ...(Array.isArray(sessionDeclinedMcpServers) ? { sessionDeclinedMcpServers } : {}),
          };
          const scheduled = scheduleRootHitlDecision(
            rootHitlResumeQueueRef.current,
            lastMessage.id,
            queuedDecision,
          );
          rootHitlResumeQueueRef.current = scheduled.state;
          if (scheduled.status === 'duplicate') return;

          // Retire the chosen card visually on click while retaining its queued
          // entry until the coalesced checkpoint resume is accepted.
          setChatHistory(prevMessages =>
            prevMessages.map(msg => {
              if (msg.id !== lastMessage.id || !Array.isArray(msg.hitlInterrupts)) {
                return msg;
              }
              return {
                ...msg,
                hitlInterrupts: msg.hitlInterrupts.map(entry =>
                  getInterruptIdentity(entry) === decisionIdentity
                    ? { ...entry, decided: false, queued: true, hidden: true }
                    : entry,
                ),
              };
            }),
          );

          if (scheduled.status === 'schedule') {
            if (rootHitlBatchTimerRef.current) clearTimeout(rootHitlBatchTimerRef.current);
            rootHitlBatchTimerRef.current = setTimeout(() => {
              rootHitlBatchTimerRef.current = null;
              const batch = completeRootHitlDecision(
                rootHitlResumeQueueRef.current,
                interrupts,
                Number(lastMessage.hitlTurnStartRevision || 0) + 1,
              );
              rootHitlResumeQueueRef.current = batch.state;
              if (batch.nextDecisions.length) {
                onHitlResumeRef.current?.({ rootBatch: batch.nextDecisions });
              }
            }, 150);
          }
          return;
        }

        if (isParallel) {
          parallelDecisions = rootBatch.map(decision => {
            const entry = interrupts.find(
              interrupt => getInterruptIdentity(interrupt) === decision.interruptId,
            );
            return {
              ...(entry?.interrupt_id || decision.interruptId
                ? { interrupt_id: entry?.interrupt_id || decision.interruptId }
                : {}),
              tool_call_id: decision.toolCallId || entry?.tool_call_id,
              action: decision.action,
              value: decision.value ?? '',
            };
          });
          setChatHistory(prevMessages =>
            prevMessages.map(msg => {
              if (msg.id !== lastMessage.id || !Array.isArray(msg.hitlInterrupts)) return msg;
              return {
                ...msg,
                hitlInterrupts: msg.hitlInterrupts.map(entry =>
                  rootBatchIdentities.has(getInterruptIdentity(entry))
                    ? { ...entry, decided: true, queued: false, hidden: true }
                    : entry,
                ),
              };
            }),
          );
        }

        const { question_id, threadId, participant_id } = lastMessage;
        const participant = ChatHelpers.getParticipantById(activeConversation, participant_id);
        const editMessage =
          action === 'edit' && !isPipelineHitlNodeInterrupt(decidedEntry)
            ? ChatHelpers.createHitlEditUserMessage({
                question: value ?? '',
                userId,
                name,
                avatar,
                participant,
              })
            : null;

        const payload = generateChatContinuePayload({
          conversation_uuid: activeConversation?.uuid,
          projectId,
          message_id: lastMessage.id,
          thread_id: threadId,
          participants: activeConversation?.participants || [],
          question: action === 'edit' ? (value ?? '') : action,
          sessionDeclinedMcpServers,
        });

        payload.hitl_resume = true;
        if (isParallel) {
          payload.hitl_decisions = parallelDecisions;
        } else {
          payload.hitl_action = action;
          // `edit` carries the rewritten prompt; `block_with_comment` carries the
          // user's free-text note (-> SDK blocked-tool `denial_reason`, #5318);
          // `answer` carries the clarifying-question answers object.
          // (#7228) a credential form's `created` carries the new reference id only (the server replaces it)
          const hitlValue = hitlResumeValue(action, value);
          if (hitlValue !== undefined) payload.hitl_value = hitlValue;
          if (usesDurablePipelineHistory) {
            payload.hitl_decisions = [
              {
                interrupt_id: getInterruptIdentity(decidedEntry),
                action,
                value: value ?? '',
              },
            ];
          }
        }

        setChatHistory(prevMessages => {
          const assistantIndex = prevMessages.findIndex(msg => msg.id === lastMessage.id);
          if (assistantIndex === -1) {
            return prevMessages;
          }

          const nextMessages = [...prevMessages];
          const assistantMessage = nextMessages[assistantIndex];
          if (usesDurablePipelineHistory) {
            nextMessages.splice(assistantIndex, 1, {
              ...assistantMessage,
              content: assistantMessage.content || decidedEntry?.message || '',
              isLoading: false,
              isStreaming: false,
              isRegenerating: false,
              isSending: false,
              requiresConfirmation: undefined,
              exception: undefined,
              inputGuardrail: undefined,
              // Kept so a resume the input guardrail refuses can put the pause back
              hitlResumeSnapshot: { hitlInterrupts: interrupts },
              hitlInterrupt: undefined,
              hitlInterrupts: undefined,
              resumingAgentPaths: undefined,
            });
            return nextMessages;
          }
          // Preserve the streaming view across the resume instead of wiping it.
          // On the in-process parallel HITL path LangGraph re-runs ONLY the branches
          // that are still paused; the sub-agents that already returned a real result
          // are cached and never re-emit. Clearing toolActions wholesale therefore
          // made every completed sibling — and the coordinator's own activity —
          // vanish each round, so the view rebuilt from scratch and flashed "Waking
          // the agent…", making a parallel run look sequential (#5378/#5379). Drop
          // only the actions of the exact interrupted leaf invocations. An ancestor
          // container is also technically unreturned while it waits for that leaf,
          // but it is not itself replayed and must remain mounted/shimmering. Older
          // interrupts without an identified path retain the broad fallback.
          const resumingInterrupts = isParallel ? resumeGroup : interrupts;
          const resumingAgentPaths = resumingInterrupts.map(getActionOwnerPath).filter(path => path.length);
          const resumingInvocationIds = new Set(
            resumingAgentPaths.map(path => path[path.length - 1]?.call_id).filter(Boolean),
          );
          const prevToolActions = assistantMessage.toolActions || [];
          const unreturnedInvocationIds = new Set();
          prevToolActions.forEach(a => {
            if (!a || a.type !== TOOL_ACTION_TYPES.Tool) return;
            const callId = a.parent_agent_call_id || a.toolMeta?.parent_agent_call_id;
            // The bare invocation wrapper is the ONLY action for a child that carries
            // a parent_agent_call_id but NO parent_agent_name (inner chips always
            // stamp parent_agent_name = the child name). Match it robustly off that
            // absence so a self-named pipeline node chip can't masquerade as it.
            const isInnerChip = !!(a.parent_agent_name || a.toolMeta?.parent_agent_name);
            if (!callId || isInnerChip) return;
            const terminal =
              a.status === ToolActionStatus.complete ||
              a.status === ToolActionStatus.error ||
              a.status === ToolActionStatus.cancelled;
            const deferred = !!a.hitlDeferred || !!a.toolMeta?.hitl_deferred;
            const isResumingInvocation =
              resumingInvocationIds.size === 0 || resumingInvocationIds.has(callId);
            if ((!terminal || deferred) && isResumingInvocation) unreturnedInvocationIds.add(callId);
          });
          const preservedToolActions = prevToolActions.filter(
            candidateAction => !actionBelongsToInvocationSet(candidateAction, unreturnedInvocationIds),
          );
          // Clear the interrupt state in place on the existing assistant
          // message. We intentionally do NOT clone it into a content-bearing
          // "archived" bubble — that left a stale "...requires approval..."
          // message lingering in the view until reload.
          const resumedAssistantMessage = {
            ...assistantMessage,
            content: isParallel ? assistantMessage.content : '',
            isLoading: true,
            isStreaming: true,
            isRegenerating: false,
            isSending: false,
            requiresConfirmation: undefined,
            exception: undefined,
            inputGuardrail: undefined,
            // The interrupts are cleared above for a non-parallel resume; a refusal by the
            // input guardrail needs them back (applyInputGuardrailBlocked)
            hitlResumeSnapshot: isParallel ? undefined : { hitlInterrupts: interrupts },
            // A partial root resume keeps sibling cards mounted while the single
            // worker checkpoint advances. Only the selected/queued cards are
            // disabled; untouched siblings stay independently actionable.
            hitlInterrupt: isParallel ? assistantMessage.hitlInterrupt : undefined,
            hitlInterrupts: isParallel ? assistantMessage.hitlInterrupts : undefined,
            resumingAgentPaths,
            references: [],
            toolActions: preservedToolActions,
            replyTo: editMessage ? { ...editMessage } : assistantMessage.replyTo,
            archivedFromHitl: false,
          };

          nextMessages.splice(assistantIndex, 1, resumedAssistantMessage);

          if (editMessage) {
            nextMessages.splice(assistantIndex, 0, editMessage);
          }

          return nextMessages;
        });

        if (!usesDurablePipelineHistory) setStreamingInfo(question_id);
        emitContinue(payload);
      },
      [
        pendingHitlMessage,
        activeConversation,
        projectId,
        userId,
        name,
        avatar,
        setChatHistory,
        setStreamingInfo,
        emitContinue,
      ],
    );

    onHitlResumeRef.current = onHitlResume;

    // An updated aggregate is the acknowledgement that the previous root resume
    // finished. Drain every choice made during that run as ONE next batch;
    // emitting concurrent commands against the same checkpoint is unsafe.
    useEffect(() => {
      const queueState = rootHitlResumeQueueRef.current;
      if (!queueState.inFlightIdentities.length) return;

      if (!pendingHitlMessage || pendingHitlMessage.id !== queueState.messageId) {
        rootHitlResumeQueueRef.current = {
          messageId: null,
          inFlightIdentities: [],
          requiredTurnEndRevision: 0,
          decisions: [],
        };
        return;
      }
      if (pendingHitlMessage.exception) {
        rootHitlResumeQueueRef.current = {
          messageId: pendingHitlMessage.id,
          inFlightIdentities: [],
          requiredTurnEndRevision: 0,
          decisions: [],
        };
        setChatHistory(prevMessages =>
          prevMessages.map(msg =>
            msg.id !== pendingHitlMessage.id || !Array.isArray(msg.hitlInterrupts)
              ? msg
              : {
                  ...msg,
                  hitlInterrupts: msg.hitlInterrupts.map(entry => ({
                    ...entry,
                    queued: false,
                    decided: false,
                    hidden: false,
                  })),
                },
          ),
        );
        return;
      }

      // Loading and nested HITL events can toggle while the root checkpoint is
      // still active. The indexer's InjectionConsumedReport is emitted from the
      // worker finally block and is the authoritative per-turn release signal.
      if (!hasRootHitlTurnEnded(queueState, pendingHitlMessage.hitlTurnEndRevision)) return;

      const currentInterrupts = Array.isArray(pendingHitlMessage.hitlInterrupts)
        ? pendingHitlMessage.hitlInterrupts
        : [];
      const completed = completeRootHitlDecision(
        queueState,
        currentInterrupts,
        Number(pendingHitlMessage.hitlTurnStartRevision || 0) + 1,
      );
      rootHitlResumeQueueRef.current = completed.state;
      if (completed.nextDecisions.length) {
        onHitlResumeRef.current?.({ rootBatch: completed.nextDecisions });
      }
    }, [onHitlResume, pendingHitlMessage, setChatHistory]);

    useEffect(
      () => () => {
        if (rootHitlBatchTimerRef.current) clearTimeout(rootHitlBatchTimerRef.current);
      },
      [],
    );

    const onSendMessage = useCallback(
      async question => {
        stopTTS?.();
        resetSlash();
        dismissNextInputSuggestion();

        // A clarifying-question pause accepts a free-text reply: route the typed
        // message back as the answer instead of starting a new turn.
        if (isPendingClarifyingQuestion) {
          const text = typeof question === 'string' ? question.trim() : '';
          if (!text) return;
          chatInput.current?.reset();
          return onHitlResume({ action: 'answer', value: text });
        }

        if (hasBlockingHitlInterrupt) {
          return;
        }

        return onPredictStream(question);
      },
      [
        hasBlockingHitlInterrupt,
        isPendingClarifyingQuestion,
        onHitlResume,
        onPredictStream,
        resetSlash,
        stopTTS,
        dismissNextInputSuggestion,
      ],
    );

    // Rollback re-sends through the normal path; ref because onPredictStream is
    // declared after the socket hook that owns the report callback.
    const onPredictStreamRef = useRef(onPredictStream);
    useEffect(() => {
      onPredictStreamRef.current = onPredictStream;
    }, [onPredictStream]);

    const onInjectMessage = useCallback(
      async question => {
        const text = question?.trim();
        if (!text || !activeConversation?.uuid) return;
        stopTTS?.();
        resetSlash();

        const injectionId = uuidv4();
        // Chat passes clearInputAfterSubmit={false}, so clearing is the caller's job
        // here just as it is in onPredictStream.
        chatInput.current?.reset();
        onClearAttachments?.();

        // If items are already waiting in the stop queue, append to the tail so all
        // messages process in submission order rather than injecting ahead of the queue.
        if (stopQueueRef.current.length > 0) {
          stopQueueRef.current.push({ id: injectionId, text });
          setPendingInjections(prev => [...prev, { id: injectionId, text, inFlight: false }]);
          return;
        }

        pendingInjectionsRef.current.set(injectionId, text);
        // inFlight from the start: the POST fires immediately, so the remove button is hidden.
        setPendingInjections(prev => [...prev, { id: injectionId, text, inFlight: true }]);
        try {
          await injectMessage({
            projectId,
            conversationUuid: activeConversation.uuid,
            userInput: text,
            injectionId,
          }).unwrap();
        } catch (error) {
          pendingInjectionsRef.current.delete(injectionId);
          setPendingInjections(prev => prev.filter(item => item.id !== injectionId));
          // The input guardrail refused it (#6886). Re-sending as a normal message would
          // only be refused again, so hand the text back for the user to fix instead.
          if (error?.data?.error === 'input_guardrail_blocked') {
            chatInput.current?.setValue(text);
            toastError(error.data.message);
            return;
          }
          // The turn may have ended between enabling the control and sending (409),
          // or the text may be over the size cap (400). Either way it was never
          // delivered, so fall back to a normal message.
          return onPredictStreamRef.current?.(text);
        }
      },
      [
        activeConversation?.uuid,
        injectMessage,
        onClearAttachments,
        projectId,
        resetSlash,
        stopTTS,
        toastError,
      ],
    );

    const {
      onKeyDown,
      isProcessingSymbols,
      query,
      stopProcessingSymbols,
      isProcessingAtSymbol,
      atQuery,
      stopProcessingAtSymbol,
      atAnchorRef,
    } = useNewInputKeyDownHandler({
      disableHashtagDetection: isAgentsPage,
      disableUserMentions: !allowUserMentions,
    });

    const combinedKeyDown = useCallback(
      event => {
        onKeyDown(event);
        if (isSkillPhaseActive) {
          onSkillKeyDown(event);
          return;
        }
        slashOnKeyDown(event);
      },
      [onKeyDown, slashOnKeyDown, isSkillPhaseActive, onSkillKeyDown],
    );

    const combinedInputChange = useCallback(
      value => {
        onSlashInputChange(value);
        onSkillInputChange(value);
      },
      [onSlashInputChange, onSkillInputChange],
    );

    const combinedHighlightRanges = useMemo(
      () => [...slashHighlightRanges, ...skillHighlightRanges].sort((a, b) => a.start - b.start),
      [slashHighlightRanges, skillHighlightRanges],
    );

    const onSelectParticipant = selectedParticipant => {
      const isSearchParticipant = isProcessingSymbols;
      const currentQuery = query;
      stopProcessingSymbols();
      setTimeout(() => {
        onSelectThisParticipant(selectedParticipant);
        if (isSearchParticipant) {
          chatInput.current?.removeSymbol(currentQuery);
        }
      }, 0);
    };

    const onSelectUserMention = useCallback(
      user => {
        if (chatInput.current) {
          if (atAnchorRef.current !== null) {
            chatInput.current.replaceRange(
              atAnchorRef.current,
              atAnchorRef.current + atQuery.length,
              '@' + user.name + ' ',
            );
          } else {
            chatInput.current.mentionUser('@' + user.name + ' ');
          }
        }
        if (user.id === MENTION_EVERYONE_USER.id) {
          setIsMentioningEveryone(true);
          onClearActiveParticipant();
          setSelectedUsers([]);
        } else {
          // A whole-team member picked from the "@" list stays mentionable after the list is closed
          rememberMentionedUser(user.participant);
          setSelectedUsers(prev => [...prev.filter(u => u.user?.id !== user.id), { user, isValid: true }]);
        }
        stopProcessingAtSymbol();
      },
      // atAnchorRef is a ref — stable, no dep needed
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [atQuery, stopProcessingAtSymbol, onClearActiveParticipant, rememberMentionedUser],
    );

    const onResendQuestionStream = useCallback(
      async (question_id, question, attachmentList, mentionedUserIds, participant) => {
        return saveChatEdit({
          edit: () =>
            editMessageMutation({
              projectId,
              messageId: question_id,
              content: question,
              mentionedUserIds,
              attachmentList,
              llmSettings: attachmentList?.length ? selectionFields(selectedModel) : undefined,
            }),
          retry: () => {
            if (sessionExpired) {
              toastError('Your session has expired. Please sign in before retrying.');
              return null;
            }
            const payload = getPayload({
              question,
              question_id,
              participant,
              attachmentList,
              mentionedUserIds: mentionedUserIds ?? [],
            });
            if (
              !payload.conversation_uuid ||
              payload.conversation_uuid !== activeConversationRef.current?.uuid
            ) {
              toastError('The conversation changed. Please retry the edit.');
              return null;
            }
            if (!emit(payload)) {
              toastError('Unable to resend the message. Please try again.');
              return null;
            }
            rememberSend(question_id, question, payload.conversation_uuid);
            return { resent: true, isSendingToUser: Boolean(mentionedUserIds?.length) };
          },
          toastError,
        });
      },
      [
        editMessageMutation,
        projectId,
        selectedModel,
        toastError,
        getPayload,
        emit,
        sessionExpired,
        rememberSend,
      ],
    );

    const onAddEditAttachment = useCallback(
      async files => {
        if (!files?.length || !activeConversation?.id) return [];
        const dummyMessages = [{ message_items: [] }];
        const { success, messages } = await uploadAttachments({
          attachments: Array.isArray(files) ? files : [files],
          conversationId: activeConversation.id,
          messages: dummyMessages,
        });
        if (!success) return [];
        return messages[0]?.message_items || [];
      },
      [activeConversation?.id, uploadAttachments],
    );

    const onSubmitEditedMessage = useCallback(
      async (id, updatedItems, newAttachmentItems, mentionedUserIds) => {
        dismissNextInputSuggestion();
        const textUpdate = updatedItems?.find(u => u.item_type === 'text_message');
        const { id: answerId, participant_id } = chat_history.find(item => item.question_id === id) || {};
        const originalMessage = chat_history.find(item => item.id === id);
        const originalParticipant = ChatHelpers.getParticipantById(
          activeConversation,
          originalMessage?.participant_id,
        );
        let savedMessage;
        if (!answerId) {
          const attachmentList = (newAttachmentItems || []).map(i => ({ filepath: i.item_details.filepath }));
          savedMessage = await onResendQuestionStream(
            id,
            textUpdate?.content || '',
            attachmentList,
            mentionedUserIds,
            originalParticipant,
          );
          if (!savedMessage) return false;
        }
        setChatHistory(prev =>
          prev
            .map(item => {
              if (item.id !== id) return item;
              return {
                ...item,
                ...(textUpdate ? getSavedEditContent(savedMessage, textUpdate) : {}),
                message_items: savedMessage?.message_items || [
                  ...(item.message_items || [])
                    .filter(mi => mi.item_type !== 'attachment_message')
                    .map(mi => {
                      const update = updatedItems?.find(u => u.uuid === mi.uuid);
                      if (!update) return mi;
                      return { ...mi, item_details: { ...mi.item_details, content: update.content } };
                    }),
                  ...newAttachmentItems,
                ],
              };
            })
            .concat(
              savedMessage?.resent && !savedMessage.isSendingToUser
                ? initializeNewMessages({
                    question: textUpdate?.content || '',
                    question_id: id,
                    participant: originalParticipant,
                    userId,
                    name,
                    avatar,
                    isSendingToUser: false,
                  }).filter(message => message.role === ROLES.Assistant)
                : [],
            ),
        );
        if (savedMessage?.resent && !savedMessage.isSendingToUser) setStreamingInfo(id);
        const participant = ChatHelpers.getParticipantById(activeConversation, participant_id);

        if (answerId) {
          onRegenerateAnswer(answerId, participant, updatedItems, newAttachmentItems, mentionedUserIds);
        }
        return true;
      },
      [
        chat_history,
        activeConversation,
        onRegenerateAnswer,
        onResendQuestionStream,
        setChatHistory,
        dismissNextInputSuggestion,
        userId,
        name,
        avatar,
        setStreamingInfo,
      ],
    );

    const { onLoadMoreMessages, isLoadingMore } = useLoadMoreMessages({
      setChatHistory,
      activeConversation,
      toastError,
    });

    const onSendConversationStarter = useCallback(starter => {
      setHasStarterBeenSent(true);
      chatInput.current.reset();
      chatInput.current.setValue(starter);
    }, []);
    const { fetchOriginalDetails, isFetchingParticipant, fetchOriginalVersionDetails } =
      useFetchParticipantDetails();
    const wholeTeamMembers = useWholeTeamMentionMembers({
      isWholeTeamChat,
      isOpen: isProcessingAtSymbol,
      atQuery,
    });
    const users = useMemo(
      () =>
        buildMentionableUsers({
          participants: activeConversation?.participants,
          extraUsers: [...panelMentionedUsers, ...wholeTeamMembers],
          userId,
          isWholeTeamChat,
        }),
      [activeConversation?.participants, isWholeTeamChat, panelMentionedUsers, userId, wholeTeamMembers],
    );

    useEffect(() => {
      setPanelMentionedUsers([]);
    }, [activeConversation?.id]);

    const hasOtherUsers = useMemo(
      () =>
        (activeConversation?.participants || []).some(
          participant =>
            participant.entity_name === ChatParticipantType.Users && participant.entity_meta?.id !== userId,
        ),
      [activeConversation?.participants, userId],
    );

    const [showRecommendationList, setShowRecommendationList] = useState(false);
    // An invited Viewer uses the chat's participants as they are (#7757)
    const { canManage: canManageChat } = useChatRights(activeConversation);
    const [originalParticipant, setOriginalParticipant] = useState();

    const modelList = useMemo(
      () =>
        modelsWithAuto(
          modelsData.items,
          modelsData.auto_routing,
          resolveModelSurface(
            originalParticipant?.version_details?.agent_type,
            activeParticipant?.entity_settings?.agent_type,
          ),
        ),
      [
        modelsData.items,
        modelsData.auto_routing,
        originalParticipant?.version_details?.agent_type,
        activeParticipant?.entity_settings?.agent_type,
      ],
    );

    // On the Chat page an active Agent/Pipeline runs on its own model, not the composer's
    const activeParticipantModel = useMemo(
      () =>
        isAgentsPage
          ? null
          : ChatHelpers.getParticipantChatModel(
              activeParticipant,
              originalParticipant,
              modelsData.items,
              modelsData.auto_routing?.limits,
            ),
      [
        isAgentsPage,
        activeParticipant,
        originalParticipant,
        modelsData.items,
        modelsData.auto_routing?.limits,
      ],
    );

    useEffect(() => {
      dispatch(chatActions.setCurrentChatModel(activeParticipantModel || selectedModel));
    }, [dispatch, activeParticipantModel, selectedModel]);

    useEffect(() => {
      setShowRecommendationList(false);
    }, [activeParticipant]);

    // todo: rewrite this to fetch details each time when activeParticipant changes
    useEffect(() => {
      // If activeParticipantDetails is provided, use it directly instead of fetching
      if (activeParticipantDetails && activeParticipant) {
        setOriginalParticipant({
          ...activeParticipantDetails,
          participantType: activeParticipant?.entity_name,
          agent_type: activeParticipant?.entity_settings?.agent_type,
        });
        return;
      }

      const fetchDetails = async () => {
        const details = await fetchOriginalDetails(
          activeParticipant?.entity_name,
          activeParticipant?.entity_meta.id,
          activeParticipant?.entity_meta.project_id,
        );
        if (
          activeParticipant.participantType !== ChatParticipantType.Toolkits &&
          details?.version_details?.name !== LATEST_VERSION_NAME
        ) {
          const versionName = details.versions?.find(
            v => v.id === activeParticipant?.entity_settings?.version_id,
          )?.name;
          const versionDetails = await fetchOriginalVersionDetails(
            activeParticipant?.entity_name,
            activeParticipant?.entity_meta.id,
            activeParticipant?.entity_settings?.version_id,
            activeParticipant?.entity_meta.project_id,
            versionName,
          );
          setOriginalParticipant({
            ...details,
            participantType: activeParticipant?.entity_name,
            agent_type: activeParticipant?.entity_settings?.agent_type,
            version_details: { ...versionDetails },
          });
        } else {
          setOriginalParticipant({
            ...details,
            agent_type: activeParticipant?.entity_settings?.agent_type,
            participantType: activeParticipant?.entity_name,
          });
        }
      };
      if (
        (originalParticipant?.id !== activeParticipant?.entity_meta.id ||
          originalParticipant?.participantType !== activeParticipant?.entity_name) &&
        activeParticipant &&
        activeParticipant?.entity_name !== ChatParticipantType.Models &&
        activeParticipant?.entity_name !== ChatParticipantType.Users
      ) {
        fetchDetails();
      }
    }, [
      activeParticipant,
      fetchOriginalDetails,
      fetchOriginalVersionDetails,
      originalParticipant?.id,
      originalParticipant?.participantType,
      activeParticipantDetails,
    ]);

    const onMentionChange = useCallback(mentions => {
      // isMentioningEveryone is only ever SET by onSelectUserMention (dropdown confirmation).
      // Here we only CLEAR it when the @Everyone text has been deleted from the input.
      const everyoneStillPresent = mentions.some(mention => mention.user?.id === '@everyone');
      if (!everyoneStillPresent) {
        setIsMentioningEveryone(false);
      }

      const mentionedUsers = mentions.filter(
        mention => mention.isValid && mention.user && mention.user.id !== '@everyone',
      );
      setSelectedUsers(previous =>
        areSameMentionSelections(previous, mentionedUsers) ? previous : mentionedUsers,
      );
    }, []);

    const onShowParticipantsList = useCallback(() => {
      setShowRecommendationList(prev => !prev);
      stopProcessingSymbols();
    }, [stopProcessingSymbols]);

    const onSelectVersion = useCallback(
      async version => {
        const versionDetails = await fetchOriginalVersionDetails(
          activeParticipant?.entity_name,
          activeParticipant?.entity_meta.id,
          version.id,
          activeParticipant?.entity_meta.project_id,
          version.name,
        );

        // The fetch resolves to an empty object when the request fails. Persisting that would write
        // an undefined version_id plus an llm_settings override the backend rejects, so stop here.
        if (!versionDetails?.id) return;

        if (activeParticipant?.entity_name === ChatParticipantType.Skills) {
          const isPinned = await onChangeParticipantSettings(
            {
              ...activeParticipant,
              entity_settings: {
                ...activeParticipant.entity_settings,
                version_id: versionDetails.id,
                icon_meta: versionDetails.meta?.icon_meta || {},
              },
              meta: {
                ...withSkillVersionMeta(activeParticipant.meta, versionDetails),
                version_name: versionDetails.name,
                is_available: true,
              },
            },
            true,
          );
          if (isPinned) setOriginalParticipant(prev => ({ ...prev, version_details: { ...versionDetails } }));
          return;
        }

        // Clear any per-session LLM override so the new version's configured model is used.
        setUnsavedLLMSettings?.(undefined);

        onChangeParticipantSettings(
          {
            ...(activeParticipant || {}),
            entity_settings: {
              version_id: versionDetails.id,
              variables: versionDetails.variables,
              llm_settings: versionDetails.llm_settings || activeParticipant?.entity_settings.llm_settings,
              icon_meta: versionDetails.meta?.icon_meta || versionDetails.icon_meta,
              ...(activeParticipant?.entity_name === 'application' &&
                versionDetails.agent_type && {
                  agent_type: versionDetails.agent_type,
                }),
            },
            version_details: versionDetails,
          },
          true,
        );
        setOriginalParticipant(prev => ({
          ...prev,
          version_details: { ...versionDetails },
        }));
      },
      [activeParticipant, fetchOriginalVersionDetails, onChangeParticipantSettings, setUnsavedLLMSettings],
    );

    // Handler for updating LLM settings on conversation pages
    const handleSetLLMSettings = useCallback(
      async newSettings => {
        // Split steps_limit out — it lives in conversation meta, not in llm_settings
        const { [PROMPT_PAYLOAD_KEY.stepsLimit]: steps_limit, ...llmOnlySettings } = newSettings;

        if (isAgentsPage && onSetLLMSettings) {
          // Use prop handler for agents page — keep steps_limit in unsavedLLMSettings
          onSetLLMSettings(llmOnlySettings);
          setUnsavedLLMSettings?.(prev => ({ ...prev, ...newSettings }));
        } else if (activeConversation?.id) {
          // Update user LLM settings in conversation (excluding steps_limit)
          // Clean settings to remove reasoning_effort if model doesn't support it
          const cleanedSettings = cleanLLMSettings(llmOnlySettings, selectedModel);

          const result = await updateChatLlmSettings({
            projectId,
            conversationId: activeConversation.id,
            llm_settings: cleanedSettings,
          });
          if (result.error) {
            toastError('Failed to update llm settings: ' + buildErrorMessage(result.error));
          } else {
            setActiveConversation(prev => ({
              ...prev,
              participants: prev.participants.map(participant => {
                if (participant.entity_name === 'user' && participant.entity_meta.id === userId) {
                  return {
                    ...result.data,
                  };
                }
                return participant;
              }),
            }));
          }

          // Save steps_limit to conversation meta if it was provided
          if (steps_limit !== undefined) {
            const metaResult = await conversationEdit({
              projectId,
              id: activeConversation.id,
              // The server merges meta keys; resending the local copy would revert newer server-side changes
              meta: { steps_limit },
            });
            if (metaResult.error) {
              toastError('Failed to update steps limit: ' + buildErrorMessage(metaResult.error));
            } else {
              setActiveConversation(prev => ({
                ...prev,
                meta: { ...(prev.meta || {}), steps_limit },
              }));
            }
          }
        } else {
          // No active conversation yet (new chat before first message) — cache in unsaved settings
          setUnsavedLLMSettings?.(prev => ({ ...prev, ...newSettings }));
        }
      },
      [
        isAgentsPage,
        onSetLLMSettings,
        activeConversation?.id,
        setUnsavedLLMSettings,
        selectedModel,
        updateChatLlmSettings,
        projectId,
        toastError,
        setActiveConversation,
        userId,
        conversationEdit,
      ],
    );

    const onSelectModel = useCallback(
      async newModel => {
        if (isAgentsPage) {
          if (selectedModel?.name === newModel.name && selectedModel?.project_id === newModel.project_id)
            return;

          setSelectedModel(newModel);
          const newLLMSettings = {
            ...activeParticipant?.entity_settings.llm_settings,
            model_name: newModel.name,
            model_project_id: newModel.project_id,
            max_tokens: DEFAULT_MAX_TOKENS, // Reset max tokens to default when changing model
            // Explicitly resets both temperature and reasoning_effort for the new model's
            // family — never leaves a stale value from the previously selected model (issue #5821).
            ...resetLLMSettingsForModel(newModel),
            ...selectionFields(newModel),
            // Preserve steps_limit — not model-specific
            steps_limit: activeParticipant?.entity_settings.llm_settings?.steps_limit ?? DEFAULT_STEPS_LIMIT,
          };

          // Update Formik so Save button persists the new model —
          // strip steps_limit as it lives in conversation meta, not llm_settings.
          if (onSetLLMSettings) {
            // eslint-disable-next-line no-unused-vars
            const { steps_limit: _, ...llmSettingsForFormik } = newLLMSettings;
            onSetLLMSettings(llmSettingsForFormik);
          }

          // Update the participant's entity_settings.llm_settings
          onChangeParticipantSettings?.(activeParticipant.id, {
            entity_settings: {
              ...activeParticipant?.entity_settings,
              llm_settings: newLLMSettings,
            },
          });

          // Store in unsaved settings to be used when sending messages
          setUnsavedLLMSettings?.(prev => ({ ...prev, ...newLLMSettings }));
        } else {
          // Original behavior for regular chat
          setSelectedModel(newModel);
          const userSettings = NewConversationHelpers.getChatUserSettings(activeConversation, userId);
          if (activeConversation?.id) {
            const llmSettingsPayload = {
              ...userSettings,
              model_name: newModel.name,
              model_project_id: newModel.project_id,
              max_tokens: DEFAULT_MAX_TOKENS, // Reset max tokens to default when changing model
              // Explicitly resets both temperature and reasoning_effort for the new model's
              // family — never leaves a stale value from the previously selected model (issue #5821).
              ...resetLLMSettingsForModel(newModel),
              ...selectionFields(newModel),
              // steps_limit is stored in conversation meta — do not touch it here
            };

            const result = await updateChatLlmSettings({
              projectId,
              conversationId: activeConversation?.id,
              llm_settings: llmSettingsPayload,
            });
            if (result.error) {
              toastError('Failed to update llm settings: ' + buildErrorMessage(result.error));
            } else {
              setActiveConversation(prev => ({
                ...prev,
                participants: prev.participants.map(participant => {
                  if (participant.entity_name === 'user' && participant.entity_meta.id === userId) {
                    return {
                      ...result.data,
                    };
                  }
                  return participant;
                }),
              }));
            }
          }
        }
      },
      [
        isAgentsPage,
        selectedModel,
        setSelectedModel,
        onSetLLMSettings,
        onChangeParticipantSettings,
        activeParticipant?.entity_settings,
        activeParticipant?.id,
        activeConversation,
        userId,
        updateChatLlmSettings,
        projectId,
        toastError,
        setActiveConversation,
        setUnsavedLLMSettings,
      ],
    );

    const isActiveSkill = activeParticipant?.entity_name === ChatParticipantType.Skills;

    const onChangeVariables = useCallback(
      newVariables => {
        onChangeParticipantSettings(
          {
            ...(activeParticipant || {}),
            entity_settings: {
              ...activeParticipant?.entity_settings,
              variables: [...newVariables],
            },
          },
          true,
        );
      },
      [activeParticipant, onChangeParticipantSettings],
    );

    const onShowMenu = useCallback(() => {
      setShowRecommendationList(false);
      stopProcessingSymbols();
    }, [stopProcessingSymbols]);

    useEffect(() => {
      return () => {
        stopProcessingSymbols();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
      if (!isAgentsPage) {
        setHasStarterBeenSent(false);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeParticipant]);

    const displayConversationStarters = !isProcessingSymbols && conversationStarters?.length > 0;

    const isMidturnInjectionEnabled = useIsMidturnInjectionEnabled();

    // Scoped to the in-flight turn, not global: the indexer sets isInjectable on
    // the specific streaming message, so multi-participant conversations with more
    // than one turn running only open the affordance for a turn that is listening.
    const isInjectable = useMemo(() => {
      if (!isMidturnInjectionEnabled) return false;
      if (hasPendingHitlInterrupt) return false;
      const streaming = chat_history.find(msg => msg.isStreaming && msg.isInjectable);
      return Boolean(streaming);
    }, [chat_history, hasPendingHitlInterrupt, isMidturnInjectionEnabled]);

    const isInputLoading = useMemo(
      () =>
        isLoadingConversation ||
        isFetchingParticipant ||
        modelSettingsAreSaving ||
        isUploadingAttachments ||
        isUpdatingInternalToolsConfig ||
        activeConversation?.isSending ||
        (isStreamingNow && !isInjectable),
      [
        isLoadingConversation,
        isFetchingParticipant,
        modelSettingsAreSaving,
        isUploadingAttachments,
        isUpdatingInternalToolsConfig,
        activeConversation?.isSending,
        isStreamingNow,
        isInjectable,
      ],
    );

    // Details resolve asynchronously, so right after a participant switch they can still list the
    // versions of the previously active agent. Reading them then makes the current agent's version
    // look deleted and auto-selects a version that belongs to another agent.
    const activeParticipantVersions = useMemo(() => {
      if (areDetailsOfParticipant(activeParticipantDetails, activeParticipant)) {
        return activeParticipantDetails.versions;
      }
      if (areDetailsOfParticipant(originalParticipant, activeParticipant)) {
        return originalParticipant.versions;
      }
      return undefined;
    }, [activeParticipant, activeParticipantDetails, originalParticipant]);

    const isActiveParticipantBroken = useMemo(() => {
      if (!activeParticipant) return false;
      if (activeParticipant.entity_meta?.project_id != PUBLIC_PROJECT_ID) return false;
      if (!activeParticipantVersions) return false;
      return !activeParticipantVersions.some(v => v.id === activeParticipant.entity_settings?.version_id);
    }, [activeParticipant, activeParticipantVersions]);

    const isActiveParticipantVersionMissing = useMemo(() => {
      if (!activeParticipant) return false;
      if (!activeParticipantVersions?.length) return false;
      const versionId = activeParticipant.entity_settings?.version_id;
      if (!versionId) return false;
      return !activeParticipantVersions.some(v => v.id === versionId);
    }, [activeParticipant, activeParticipantVersions]);

    const isActiveSkillUnavailable = useMemo(
      () =>
        isActiveSkill &&
        (activeParticipant.meta?.is_available === false || isActiveParticipantVersionMissing),
      [isActiveSkill, activeParticipant?.meta?.is_available, isActiveParticipantVersionMissing],
    );

    const activeSkillUnavailableReason = useMemo(
      () => getSkillUnavailableReason(isActiveSkillUnavailable, activeParticipantVersions),
      [isActiveSkillUnavailable, activeParticipantVersions],
    );

    useEffect(() => {
      if (!isActiveParticipantVersionMissing || isActiveSkill) return;
      if (!activeParticipantVersions?.length) return;
      const baseVersion =
        activeParticipantVersions.find(v => v.name === LATEST_VERSION_NAME) || activeParticipantVersions[0];
      onSelectVersion(baseVersion);
    }, [isActiveParticipantVersionMissing, isActiveSkill, activeParticipantVersions, onSelectVersion]);

    const isInputDisabled = useMemo(
      () =>
        isLoadingConversation ||
        isProcessingSymbols ||
        isFetchingParticipant ||
        isUploadingAttachments ||
        isFetchingEveryoneIds ||
        isUpdatingInternalToolsConfig ||
        activeConversation?.isSending ||
        hasBlockingHitlInterrupt ||
        hasPendingAuthRequired ||
        (isStreamingNow && !isInjectable) ||
        isActiveParticipantBroken ||
        isActiveSkillUnavailable ||
        isReadOnly ||
        Boolean(sendBlockedReason),
      [
        isReadOnly,
        sendBlockedReason,
        isLoadingConversation,
        isProcessingSymbols,
        isFetchingParticipant,
        isUploadingAttachments,
        isFetchingEveryoneIds,
        isUpdatingInternalToolsConfig,
        activeConversation?.isSending,
        hasBlockingHitlInterrupt,
        hasPendingAuthRequired,
        isStreamingNow,
        isInjectable,
        isActiveParticipantBroken,
        isActiveSkillUnavailable,
      ],
    );

    const shouldDisableSwitchingParticipant = useMemo(
      () => isMentioningEveryone || selectedUsers.length > 0 || isStreamingNow || isUploadingAttachments,
      [isMentioningEveryone, selectedUsers.length, isStreamingNow, isUploadingAttachments],
    );

    const mentionContext = useMemo(
      () =>
        allowUserMentions
          ? { projectId, isWholeTeamChat, participants: activeConversation?.participants, userId }
          : undefined,
      [allowUserMentions, projectId, isWholeTeamChat, activeConversation?.participants, userId],
    );

    if (hidden) return null;

    return (
      <>
        <ChatBodyContainer
          sx={styles.container}
          data-tour={CHAT_TOUR_TARGET_IDS.workspace}
        >
          <SelectedChatModelContext.Provider value={selectedModel}>
            <ChatMessageList
              sx={messageListSX}
              chat_history={chat_history}
              suggestions={hasBlockingHitlInterrupt ? [] : nextInputSuggestions}
              onSelectSuggestion={handleSuggestionSelect}
              isLoading={isStreaming}
              isStreaming={isStreaming}
              activeConversation={activeConversation}
              onCopyToClipboard={onCopyToClipboard}
              onDeleteAnswer={onDeleteAnswer}
              onRegenerateAnswer={onRegenerateAnswer}
              onContinueMcpExecution={continueMcpExecution}
              onContinueTokenLimitExecution={onContinueTokenLimitExecution}
              onHitlResume={onHitlResume}
              onEditCanvas={onEditCanvas}
              selectedCodeBlockInfo={selectedCodeBlockInfo}
              onSubmitEditedMessage={onSubmitEditedMessage}
              mentionContext={mentionContext}
              onAddEditAttachment={onAddEditAttachment}
              onScrollToTop={onLoadMoreMessages}
              onSelectParticipant={onSelectParticipant}
              isLoadingMore={isLoadingMore}
              interaction_uuid={interaction_uuid}
              askingQuestionId={askingQuestionId}
              questionItemRef={questionItemRef}
              onRemoveAttachment={onRemoveAttachment}
              onOpenArtifactPreview={onOpenArtifactPreview}
              isSpeakingMode={isSpeakingMode}
              onAutoSpeak={handleAutoSpeak}
              speakingMessageId={speakingMessageId}
              speakingSegments={speakingSegments}
              spokenRange={spokenRange}
              onEntityCreated={onEntityCreatedProp ?? onEntityCreated}
              onDeleteEntity={onDeleteEntity}
              pendingInjections={pendingInjections}
              onRemovePendingInjection={onRemovePendingInjection}
              showParticipantsWelcome={showParticipantsWelcome}
              activeParticipant={activeParticipant}
              editable={allowEditingChatMessages}
            />
          </SelectedChatModelContext.Provider>
          {displayConversationStarters && (
            <ChatConversationStarters
              onSend={onSendConversationStarter}
              conversation_starters={hasStarterBeenSent || isTheUserChattingNow ? [] : conversationStarters}
            />
          )}
          <ChatRecapBar
            key={activeConversation?.uuid}
            recap={chatRecap}
          />
          {showPlayer && <VoiceMiniPlayer {...voicePlayerProps} />}
          <Box sx={styles.inputWrapper}>
            {showRecommendationList && (
              <RecommendationList
                onSelectParticipant={onSelectParticipant}
                existingParticipants={activeConversation?.participants || []}
                onlyExisting={!canManageChat}
                onClose={onShowParticipantsList}
              />
            )}
            {allowUserMentions && isProcessingAtSymbol && (hasOtherUsers || isWholeTeamChat) && (
              <UserMentionList
                users={users}
                query={atQuery}
                onSelectUser={onSelectUserMention}
                onClose={stopProcessingAtSymbol}
              />
            )}
            {enableMentions && query && (
              <SearchResultList
                query={query.slice(1)}
                excludePublic={query.startsWith(MentionConstants.PRIVATE_PARTICIPANT_TRIGGER)}
                onlyExisting={!canManageChat}
                onSelectParticipant={onSelectParticipant}
                stopProcessingSymbols={stopProcessingSymbols}
                existingParticipants={activeConversation?.participants || []}
                onClose={event => {
                  if (event.target.innerHTML !== query) stopProcessingSymbols();
                }}
              />
            )}
            {slashPhase !== 'idle' && (
              <SlashSuggestionList
                phase={slashPhase}
                toolkitQuery={slashToolkitQuery}
                toolQuery={slashToolQuery}
                selectedToolkit={slashSelectedToolkit}
                isQueryFinal={slashIsQueryFinal}
                onSelectToolkit={onSlashSelectToolkit}
                onSelectTool={onSlashCommitMention}
                onClose={resetSlash}
                participantToolkits={participantToolkits}
                activeIndex={slashActiveIndex}
                setActiveIndex={slashSetActiveIndex}
                itemCountRef={slashItemCountRef}
                onConfirmActiveRef={slashOnConfirmActiveRef}
              />
            )}
            {isSkillPhaseActive && (
              <MentionSkillList
                phase={skillPhase}
                filteredItems={skillFilteredItems}
                committedMentions={skillCommittedMentions}
                highlightedIndex={skillHighlightedIndex}
                onSelectItem={onSelectSkill}
                onClose={resetSkill}
                emptyLabel={skillEmptyLabel}
              />
            )}
            {budgetWarning.shouldShow && (
              <BudgetWarningBanner
                scope={budgetWarning.scope}
                percentUsed={budgetWarning.percentUsed}
                severity={budgetWarning.severity}
                dismissible={budgetWarning.dismissible}
                onDismiss={budgetWarning.dismiss}
              />
            )}
            <WebSearchBudgetWarning
              projectId={projectId}
              internalTools={activeConversation?.meta?.internal_tools}
            />
            <ChatStatusPill
              isRunning={(isStreamingNow || isStreaming) && statusSource?.isInterrupt === false}
              isInterrupt={statusSource?.isInterrupt === true && !isReadOnly}
              participantType={statusParticipant?.entity_name}
              agentType={statusParticipant?.entity_settings?.agent_type}
            />
            <ScheduleRunNotice
              conversationId={activeConversation?.id}
              participants={activeConversation?.participants}
            />
            <NewChatInput
              fromTheChat={fromTheChat}
              conversationId={activeConversation?.id}
              placeholder={inputPlaceholder}
              ref={chatInput}
              onSend={onSendMessage}
              isLoading={isInputLoading}
              disabledSend={isInputDisabled}
              isReadOnly={isReadOnly}
              onNormalKeyDown={combinedKeyDown}
              onInputChange={combinedInputChange}
              shouldHandleEnter
              tooltipOfSendButton={sendBlockedReason}
              onShowParticipantsList={onShowParticipantsList}
              selectedVersionId={activeParticipant?.entity_settings?.version_id}
              onSelectVersion={onSelectVersion}
              variables={
                activeParticipant?.entity_settings.variables ||
                originalParticipant?.version_details?.variables ||
                []
              }
              onChangeVariables={onChangeVariables}
              activeParticipant={activeParticipant}
              activeParticipantDetails={originalParticipant}
              modelList={modelList}
              onSelectModel={onSelectModel}
              selectedModel={selectedModel}
              selectSavedOrDefaultModel={selectSavedOrDefaultModel}
              activeSkillUnavailableReason={activeSkillUnavailableReason}
              isStreaming={isStreamingNow || isStreaming}
              isInjectable={isInjectable}
              onInject={onInjectMessage}
              onStopGeneration={handleStopStreaming}
              disableSwitchingParticipant={shouldDisableSwitchingParticipant}
              users={allowUserMentions ? users : EMPTY_USERS}
              onMentionChange={onMentionChange}
              isEditingAgent={isEditingAgent}
              onShowAgentEditor={onShowAgentEditor}
              onShowPipelineEditor={onShowPipelineEditor}
              onShowSkillEditor={onShowSkillEditor}
              onCloseSkillEditor={onCloseSkillEditor}
              editingSkill={editingSkill}
              onCloseAgentEditor={onCloseAgentEditor}
              onClosePipelineEditor={onClosePipelineEditor}
              isEditorDirty={isEditorDirty}
              onShowVersionChangeAlert={onShowVersionChangeAlert}
              onRefreshParticipantDetails={onRefreshParticipantDetails}
              onShowMenu={onShowMenu}
              isAgentsPage={isAgentsPage}
              llmSettings={conversationLlmSettings}
              onSetLLMSettings={handleSetLLMSettings}
              showWebhookSecret={showWebhookSecret}
              showStepsLimit={!isAgentsPage}
              //Attachments
              onHandleAttachment={onHandleAttachment}
              onAttachFiles={onAttachFiles}
              attachments={attachments}
              onDeleteAttachment={onDeleteAttachment}
              disableAttachments={disableAttachments}
              hideAttachments={hideAttachments}
              isUploadingAttachments={isUploadingAttachments}
              uploadProgress={uploadProgress}
              clearInputAfterSubmit={false}
              //internal tools config
              onInternalToolsConfigChange={onInternalToolsConfigChange}
              onAddNewUsers={onAddNewUsers}
              canManageChat={canManageChat}
              internal_tools={activeConversation?.meta?.internal_tools || []}
              showContextBudget={isSavedConversation(activeConversation)}
              contextStrategy={activeConversation?.meta?.context_strategy || {}}
              setActiveConversation={setActiveConversation}
              conversationInstructions={activeConversation?.instructions || ''}
              persona={activeConversation?.meta?.persona}
              projectId={projectId}
              // Participant management (for PlusChatButton submenus)
              onSelectParticipant={onSelectThisParticipant}
              onCreateAgent={onCreateAgent}
              onCreatePipeline={onCreatePipeline}
              onCreateSkill={onCreateSkill}
              onCreateToolkit={onCreateToolkit}
              onDeleteParticipant={onDeleteParticipant}
              participants={activeConversation?.participants || []}
              onClearChat={fromTheChat && !hideClearChat ? onClickClearChat : undefined}
              disableClearChat={disableClearChat}
              slashHighlights={combinedHighlightRanges}
              isSpeakingMode={isSpeakingMode}
              onSpeakingModeToggle={() => setIsSpeakingMode(v => !v)}
              isTTSPlaying={isPlaying}
            />
          </Box>
        </ChatBodyContainer>
        <Modal.DeleteEntityModal
          open={openAlert}
          onClose={onCloseAlert}
          onConfirm={onConfirmDelete}
          textContent={
            isDeletingAll
              ? "The deleted messages can't be restored. Are you sure to delete all the messages"
              : 'Are you sure to delete the message'
          }
          inlineExtraContent={isDeletingAll ? undefined : "? It can't be restored."}
        />
      </>
    );
  }),
);

ChatBox.displayName = 'ChatBox';

/** @type {MuiSx} */
const chatBoxStyles = () => ({
  container: ({ breakpoints }) => ({
    [breakpoints.down('lg')]: {
      minHeight: '100vh !important',
    },
  }),
  inputWrapper: {
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    padding: '0 0.5rem 0.5rem 0.5rem',
    gap: '0.5rem',
  },
});

export default ChatBox;
