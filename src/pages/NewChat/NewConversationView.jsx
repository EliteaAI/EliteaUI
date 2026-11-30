import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';

import { useDispatch, useSelector } from 'react-redux';
import { v4 as uuidv4 } from 'uuid';

import { Box, Typography } from '@mui/material';

import { useSocket } from '@/[fsd]/features/auth/lib/hooks';
import { NewConversationHelpers } from '@/[fsd]/features/chat/lib/helpers';
import {
  useBudgetWarning,
  useChatSkillMention,
  useNewStartConversationInputKeyDownHandler,
  useSlashMention,
} from '@/[fsd]/features/chat/lib/hooks';
import { sendFailuresActions } from '@/[fsd]/features/chat/model';
import {
  getChatParticipantUniqueId,
  validationBlocksChat,
} from '@/[fsd]/features/chat/participants/lib/helpers';
import { useFetchParticipantDetails } from '@/[fsd]/features/chat/participants/lib/hooks';
import {
  BudgetWarningBanner,
  ChatWelcomeMessage,
  SlashSuggestionList,
  WebSearchBudgetWarning,
} from '@/[fsd]/features/chat/ui';
import { NewChatConversationStarters } from '@/[fsd]/features/chat/ui/chat-conversation-starters';
import NewChatInput from '@/[fsd]/features/chat/ui/chat-input/NewChatInput';
import RecommendationList from '@/[fsd]/features/chat/ui/recommendations/RecommendationList';
import SearchResultList from '@/[fsd]/features/chat/ui/recommendations/SearchResultList';
import { CHAT_TOUR_TARGET_IDS } from '@/[fsd]/features/interactive-tours/lib/constants';
import { useGetChatTemplatesQuery } from '@/[fsd]/features/settings/api';
import {
  skillComposerPlaceholder,
  skillVersionMeta,
  withSkillVersionMeta,
} from '@/[fsd]/features/skill/lib/helpers';
import { MentionSkillList } from '@/[fsd]/features/skill/ui';
import {
  AutoRoutingConstants,
  BrandLogoConstants,
  InternalToolsConstants,
  LLMSettingsConstants,
  MentionConstants,
} from '@/[fsd]/shared/lib/constants';
import { useSelectedProjectId, useSystemSenderName, useToast } from '@/[fsd]/shared/lib/hooks';
import {
  cleanLLMSettings,
  defaultModelForSurface,
  generateLLMSettings,
  modelsWithAuto,
  resetLLMSettingsForModel,
  resolveModelSurface,
  selectionFields,
} from '@/[fsd]/shared/lib/utils';
import BrandLogo from '@/[fsd]/shared/ui/brand-logo';
import { useConversationEditMutation, useUpdateParticipantLlmSettingsMutation } from '@/api';
import { useListModelsQuery } from '@/api/configurations.js';
import { useAuthorModuleSettingsQuery, useLazyAuthorListQuery } from '@/api/social';
import {
  ChatParticipantType,
  ConversationNameRegExp,
  ConversationNameWarningMessage,
  DefaultConversationName,
  PUBLIC_PROJECT_ID,
  ROLES,
  sioEvents,
} from '@/common/constants';
import { initializeNewMessages } from '@/common/initializeNewMessages';
import { generateMessagePayload } from '@/common/messagePayloadUtils';
import { ChatBodyContainer } from '@/components/Chat/StyledComponents';
import useValidateApplicationVersion, {
  useToolsValidationInfo,
} from '@/hooks/application/useValidateApplicationVersion';
import useValidateToolkit, { useToolkitValidationInfo } from '@/hooks/application/useValidateToolkit';
import useChatStreaming from '@/hooks/chat/useChatStreaming';
import useLocalActiveParticipant from '@/hooks/chat/useLocalActiveParticipant';
import useNewConversationAttachments from '@/hooks/chat/useNewConversationAttachments';
import { actions } from '@/slices/chat';

const { DEFAULT_STEPS_LIMIT } = LLMSettingsConstants;

const { MODEL_SURFACES } = AutoRoutingConstants;

const NewConversationView = forwardRef(
  (
    {
      addNewParticipants,
      onCreateConversation,
      activeConversation,
      setActiveConversation,
      setActiveParticipant,
      activeParticipant,
      activeParticipantDetails,
      setChatHistory,
      interaction_uuid,
      onShowAgentEditor,
      onShowPipelineEditor,
      onShowSkillEditor,
      onCloseSkillEditor,
      editingSkill,
      isEditorDirty,
      onShowVersionChangeAlert,
      onCloseAgentEditor,
      onCreateAgent,
      onCreatePipeline,
      onCreateSkill,
      onCreateToolkit,
      onAddNewUsers,
      hidden = false,
      uploadAttachments,
      isUploadingAttachments,
      uploadProgress,
      setNewConversationQuestion,
      watchConversationName,
    },
    ref,
  ) => {
    const styles = newConversationViewStyles();
    const selectedProjectId = useSelectedProjectId();
    const { data: chatTemplates = [] } = useGetChatTemplatesQuery(
      { projectId: selectedProjectId },
      { skip: !selectedProjectId, refetchOnMountOrArgChange: true },
    );
    const defaultTemplate = chatTemplates.find(t => t.is_default);
    const { toastSuccess, toastInfo } = useToast();
    const systemSenderName = useSystemSenderName();
    const { selectedAgent, selectedAgentStarter } = useSelector(state => state.chat);
    const dispatch = useDispatch();
    const user = useSelector(state => state.user);
    const userName = useMemo(() => {
      const fullName = user.name || NewConversationHelpers.extractHumanReadableName(user.email) || 'there';
      return NewConversationHelpers.extractFirstName(fullName);
    }, [user.email, user.name]);
    const chatInput = useRef(null);
    const { setLocalActiveParticipant } = useLocalActiveParticipant();
    const [selectedParticipants, setSelectedParticipants] = useState(activeConversation?.participants || []);
    const selectedParticipantsRef = useRef(selectedParticipants);
    const [selectedParticipant, setSelectedParticipant] = useState(activeParticipant || null);
    const [selectedParticipantDetails, setSelectedParticipantDetails] = useState(activeParticipant || null);
    const [prevConversation, setPrevConversation] = useState(activeConversation);
    // #6285: module toggles are scoped per project, not sourced from the global user redux state.
    const { data: moduleSettingsData } = useAuthorModuleSettingsQuery(selectedProjectId, {
      skip: !selectedProjectId,
    });
    const [internalTools, setInternalTools] = useState(() => {
      return InternalToolsConstants.getEnabledInternalToolNames(moduleSettingsData ?? {});
    });
    // #6285: moduleSettingsData loads async (unlike the old redux-backed personalization), so
    // apply it once it arrives instead of only at the lazy useState init above. Reset the guard
    // on project switch so the new project's defaults aren't blocked by the previous one's.
    const moduleSettingsAppliedRef = useRef(false);
    useEffect(() => {
      selectedParticipantsRef.current = selectedParticipants;
    }, [selectedParticipants]);
    useEffect(() => {
      moduleSettingsAppliedRef.current = false;
    }, [selectedProjectId]);
    useEffect(() => {
      if (moduleSettingsData && !moduleSettingsAppliedRef.current) {
        moduleSettingsAppliedRef.current = true;
        setInternalTools(InternalToolsConstants.getEnabledInternalToolNames(moduleSettingsData));
      }
    }, [moduleSettingsData]);
    const [showRecommendationList, setShowRecommendationList] = useState(false);
    const { currentData: modelsData = { items: [], total: 0 } } = useListModelsQuery(
      { projectId: selectedProjectId, include_shared: true },
      { skip: !selectedProjectId },
    );
    const [selectedModel, setSelectedModel] = useState(null);
    const [prevSelectedModel, setPrevSelectedModel] = useState(null);
    const [updateChatLlmSettings] = useUpdateParticipantLlmSettingsMutation();
    const [conversationEditMeta] = useConversationEditMutation();
    const { attachments, disableAttachments, onAttachFiles, onDeleteAttachment, onClearAttachments } =
      useNewConversationAttachments({ selectedParticipant, activeParticipantDetails });

    // Create LLM settings for conversation pages from user settings
    const [llmSettings, setLlmSettings] = useState({
      ...generateLLMSettings(null), // No model selected yet
      steps_limit: DEFAULT_STEPS_LIMIT,
    });

    const onSetLLMSettings = useCallback(
      newSettings => {
        setLlmSettings(prev => ({
          ...prev,
          ...newSettings,
        }));
      },
      [setLlmSettings],
    );

    const onInternalToolsConfigChange = useCallback(
      ({ key, value }) => {
        setInternalTools(prev => {
          const newTools = new Set(prev);
          if (value) {
            newTools.add(key);
          } else {
            newTools.delete(key);
          }
          toastSuccess('Modules configuration updated');
          return Array.from(newTools);
        });
      },
      [toastSuccess],
    );

    const modelList = useMemo(
      () =>
        modelsWithAuto(
          modelsData.items,
          modelsData.auto_routing,
          resolveModelSurface(
            selectedParticipantDetails?.version_details?.agent_type,
            selectedParticipant?.entity_settings?.agent_type,
          ),
        ),
      [
        modelsData.items,
        modelsData.auto_routing,
        selectedParticipantDetails?.version_details?.agent_type,
        selectedParticipant?.entity_settings?.agent_type,
      ],
    );

    const defaultModel = useMemo(() => {
      return defaultModelForSurface(modelsData, MODEL_SURFACES.chat);
    }, [modelsData]);

    const initializedModelProjectRef = useRef(null);
    useEffect(() => {
      if (!defaultModel || initializedModelProjectRef.current === selectedProjectId) return;
      initializedModelProjectRef.current = selectedProjectId;
      setSelectedModel(defaultModel);
      setPrevSelectedModel(defaultModel);
    }, [defaultModel, selectedProjectId]);

    // llmSettings is seeded before any model is known (generateLLMSettings(null) → temperature-only).
    // Realign temperature/reasoning_effort to the resolved model's family so a reasoning model never
    // carries a stale temperature (issue #5859).
    useEffect(() => {
      if (!selectedModel) return;
      setLlmSettings(prev => ({
        ...prev,
        ...selectionFields(selectedModel),
        ...resetLLMSettingsForModel(selectedModel),
      }));
    }, [selectedModel]);

    useEffect(() => {
      dispatch(actions.setCurrentChatModel(selectedModel));
    }, [dispatch, selectedModel]);

    const { emit } = useSocket(sioEvents.chat_predict);
    const getPayload = useCallback(
      ({ question, question_id, participant, conversationUuid, attachmentList }) => {
        return generateMessagePayload({
          question,
          question_id,
          participant,
          conversation_uuid: conversationUuid || activeConversation.uuid,
          projectId: selectedProjectId,
          interaction_uuid,
          selectedModel,
          attachmentList,
          participants: activeConversation.participants || [],
        });
      },
      [
        activeConversation.uuid,
        activeConversation.participants,
        interaction_uuid,
        selectedModel,
        selectedProjectId,
      ],
    );
    const { setConversationStreamingInfo } = useChatStreaming({ chatHistory: [] });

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
      activeParticipant: selectedParticipant,
      activeParticipantDetails: selectedParticipantDetails,
      projectId: selectedProjectId,
      participants: selectedParticipants,
    });

    const isSkillPhaseActive = skillPhase !== MentionConstants.MentionPhase.Idle;

    const budgetWarning = useBudgetWarning({ projectId: selectedProjectId });

    const onPredictStream = useCallback(
      (question, specifiedParticipant, conversation, isOnScreen = () => true) => {
        // Guard: ensure conversation and uuid exist before emitting
        const conversationUuid = conversation?.uuid;
        if (!conversationUuid) {
          setActiveConversation(prev => ({
            ...prev,
            isSending: undefined,
          }));
          return;
        }

        const emitEvent = async (uuid, participant) => {
          const question_id = uuidv4();
          let newMessages = initializeNewMessages({
            question,
            question_id,
            participant,
            userId: user.id,
            name: user.name,
            avatar: user.avatar,
          });
          // Tracked app-wide so a failure after the user left is shown in this chat on return
          dispatch(
            sendFailuresActions.trackSend({
              questionId: question_id,
              conversationUuid: uuid,
              question,
              userMessage: newMessages.find(message => message.role === ROLES.User),
            }),
          );

          const {
            success,
            messages,
            updatedAttachments,
            error: uploadError,
          } = await uploadAttachments({
            attachments,
            conversationId: conversation?.id || '',
            messages: newMessages,
          });
          // If the user left, still send, but don't write into the chat that is open now
          const isStillOnScreen = isOnScreen();
          if (success) {
            newMessages = messages;
          } else {
            if (isStillOnScreen) {
              dispatch(sendFailuresActions.settleSend({ questionId: question_id }));
              setActiveConversation(prev => ({
                ...prev,
                isSending: undefined,
              }));
            } else {
              dispatch(
                sendFailuresActions.recordFailure({
                  questionId: question_id,
                  conversationUuid: uuid,
                  error: uploadError,
                }),
              );
            }
            return;
          }

          if (isStillOnScreen) {
            setChatHistory(prevMessages => [...prevMessages, ...newMessages]);
          }

          setConversationStreamingInfo(uuid, question_id);
          if (!isStillOnScreen) {
            dispatch(sendFailuresActions.trackAwaySend({ questionId: question_id, conversationUuid: uuid }));
          }
          // Use sanitized filenames from upload response to match what's stored in MinIO
          const payload = getPayload({
            question,
            participant,
            question_id,
            conversationUuid: uuid,
            attachmentList: updatedAttachments || attachments,
          });
          emit(payload);
          // Its name is announced in the chat's room, which is left as soon as the user moves on
          if (conversation?.name === DefaultConversationName) {
            watchConversationName?.({ id: conversation.id, uuid, questionId: question_id });
          }
          if (!isStillOnScreen) return;
          clearMentions();
          onClearAttachments?.();
          setActiveConversation(prev => ({
            ...prev,
            isSending: undefined,
          }));
        };
        dispatch(actions.setIsCreatingNewConversation(false));
        emitEvent(conversationUuid, specifiedParticipant);
      },
      [
        attachments,
        setChatHistory,
        setConversationStreamingInfo,
        getPayload,
        emit,
        user.name,
        user.avatar,
        user.id,
        uploadAttachments,
        onClearAttachments,
        setActiveConversation,
        dispatch,
        clearMentions,
        watchConversationName,
      ],
    );
    const onPredictStreamRef = useRef(onPredictStream);
    useEffect(() => {
      onPredictStreamRef.current = onPredictStream;
    }, [onPredictStream]);

    const [isSending, setIsSending] = useState(false);
    const [isSpeakingMode, setIsSpeakingMode] = useState(false);

    const { fetchOriginalDetails, isFetchingParticipant, fetchOriginalVersionDetails } =
      useFetchParticipantDetails();
    const activeConversationRef = useRef(activeConversation);
    const isConversationNameInvalid = useMemo(
      () => activeConversation?.name && !ConversationNameRegExp.test(activeConversation.name),
      [activeConversation?.name],
    );

    const selectedParticipantProjectId =
      selectedParticipant?.entity_meta?.project_id || selectedParticipant?.project_id;
    const isPublishedParticipant = selectedParticipantProjectId == PUBLIC_PROJECT_ID;

    useValidateApplicationVersion(
      !isPublishedParticipant &&
        (selectedParticipant?.entity_name === ChatParticipantType.Applications ||
          selectedParticipant?.entity_name === ChatParticipantType.Pipelines) &&
        selectedParticipant?.version_details?.tools
        ? {
            applicationId: selectedParticipant?.id,
            projectId: selectedParticipantProjectId,
            versionId: selectedParticipant?.entity_settings?.version_id,
          }
        : {},
    );

    const { totalValidationInfo } = useToolsValidationInfo({
      applicationId: isPublishedParticipant ? undefined : selectedParticipant?.id,
      projectId: selectedParticipantProjectId,
      versionId: selectedParticipant?.entity_settings?.version_id,
      tools: isPublishedParticipant ? [] : selectedParticipant?.version_details?.tools || [],
    });

    useValidateToolkit(
      selectedParticipant?.entity_name === ChatParticipantType.Toolkits
        ? {
            toolkitId: selectedParticipant?.id,
            projectId: selectedParticipant?.entity_meta?.project_id || selectedParticipant?.project_id,
            forceSkip: selectedParticipant?.entity_name !== ChatParticipantType.Toolkits,
          }
        : {},
    );

    const { toolkitValidationInfoList } = useToolkitValidationInfo(
      selectedParticipant?.entity_name === ChatParticipantType.Toolkits
        ? {
            projectId: selectedParticipant?.entity_meta?.project_id || selectedParticipant?.project_id,
            toolkitId: selectedParticipant?.id,
          }
        : {},
    );

    const validationBlocksSend = useMemo(
      () => validationBlocksChat(toolkitValidationInfoList || [], totalValidationInfo || []),
      [toolkitValidationInfoList, totalValidationInfo],
    );

    useEffect(() => {
      activeConversationRef.current = activeConversation;
    }, [activeConversation]);

    const { onKeyDown, query, stopProcessingSymbols, isProcessingSymbols } =
      useNewStartConversationInputKeyDownHandler();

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

    const onClearSelectedParticipant = useCallback(() => {
      setSelectedParticipant(null);
      setSelectedParticipantDetails(null);
      setActiveParticipant();
    }, [setActiveParticipant]);

    useEffect(() => {
      if (prevConversation?.uuid && activeConversation?.isNew) {
        onClearSelectedParticipant();
      }
      setPrevConversation(activeConversation);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeConversation?.isNew, onClearSelectedParticipant]);

    useEffect(() => {
      if (activeConversation?.isNew) chatInput.current?.focus?.();
    }, [activeConversation?.isNew]);

    const buildEnrichedParticipant = useCallback(
      (participant, details) => {
        if (participant.meta?.added_from_agent) return participant;
        return {
          ...participant,
          ...details,
          entity_name: participant.participantType,
          entity_meta: { id: participant.id, project_id: participant.project_id || selectedProjectId },
          entity_settings:
            participant.participantType === ChatParticipantType.Toolkits
              ? { icon_meta: details.icon_meta, toolkit_type: details.type }
              : participant.participantType === ChatParticipantType.Skills
                ? {
                    version_id: details.version_details?.id,
                    icon_meta: details.version_details?.meta?.icon_meta || details.icon_meta || {},
                  }
                : {
                    agent_type: details.version_details?.agent_type,
                    llm_settings: details.version_details?.llm_settings || {},
                    variables: details.version_details?.variables || [],
                    version_id: details.version_details?.id,
                  },
          meta: {
            name: participant.name,
            mcp: details.meta?.mcp,
            ...skillVersionMeta(details.version_details),
          },
          originalLatestVersionId: details.version_details?.id,
        };
      },
      [selectedProjectId],
    );

    const [getProjectAuthors] = useLazyAuthorListQuery();
    const fetchDefaultProjectUsers = useCallback(
      async templateParticipants => {
        if (!templateParticipants.some(cp => cp.entity_name === ChatParticipantType.Users)) return [];
        const { data } = await getProjectAuthors({ projectId: selectedProjectId }, true);
        return data ?? [];
      },
      [getProjectAuthors, selectedProjectId],
    );

    const defaultParticipantsAppliedForRef = useRef(null);
    useEffect(() => {
      if (!activeConversation?.isNew) return;
      const sessionKey = activeConversation.id;
      if (defaultParticipantsAppliedForRef.current === sessionKey) return;
      const configParticipants = defaultTemplate?.participants ?? [];
      if (!configParticipants.length) return;
      defaultParticipantsAppliedForRef.current = sessionKey;
      const filtered = configParticipants.filter(cp => cp.id && cp.entity_name);
      if (!filtered.length) return;

      // Set basic participants immediately so conversation creation has them before async details load
      const baseParticipants = filtered.map(cp =>
        cp.entity_name === ChatParticipantType.Users
          ? NewConversationHelpers.buildDefaultUserParticipant(cp)
          : {
              id: cp.id,
              name: cp.name || '',
              project_id: cp.project_id,
              agent_type: cp.agent_type,
              participantType: cp.entity_name,
              entity_name: cp.entity_name,
              entity_meta: { id: cp.id, project_id: cp.project_id || selectedProjectId },
              entity_settings: {},
              meta: {},
            },
      );
      // Only apply defaults when no participants are already set (e.g., via agent catalog selection)
      const syncApplied = selectedParticipantsRef.current.length === 0;
      setSelectedParticipants(prev => (prev.length ? prev : baseParticipants));
      if (
        syncApplied &&
        baseParticipants.length === 1 &&
        NewConversationHelpers.canTemplateParticipantBeActive(baseParticipants[0])
      ) {
        setSelectedParticipant(baseParticipants[0]);
        setActiveParticipant(baseParticipants[0]);
      }

      // Skip async enrichment entirely when sync phase did not apply defaults
      if (!syncApplied) return;

      // Fetch full details async and enrich participants with icon_meta, agent_type, etc.
      (async () => {
        const [detailsList, projectUsers] = await Promise.all([
          Promise.all(filtered.map(cp => fetchOriginalDetails(cp.entity_name, cp.id, cp.project_id))),
          fetchDefaultProjectUsers(filtered),
        ]);
        const currentKeySet = new Set(selectedParticipantsRef.current.map(getChatParticipantUniqueId));
        const baseKeySet = new Set(baseParticipants.map(getChatParticipantUniqueId));
        const listsMatch =
          currentKeySet.size === baseKeySet.size && [...baseKeySet].every(key => currentKeySet.has(key));
        if (defaultParticipantsAppliedForRef.current !== sessionKey || !listsMatch) return;
        const availableIndexes = baseParticipants.flatMap((base, i) =>
          NewConversationHelpers.isUnavailableTemplateSkill(base, detailsList[i]) ? [] : [i],
        );
        const skippedCount = baseParticipants.length - availableIndexes.length;
        if (skippedCount)
          toastInfo(NewConversationHelpers.getSkippedTemplateParticipantsMessage(skippedCount));
        const enriched = availableIndexes.map(i => {
          const base = baseParticipants[i];
          if (base.entity_name === ChatParticipantType.Users) {
            return NewConversationHelpers.buildDefaultUserParticipant(
              filtered[i],
              projectUsers.find(projectUser => projectUser.id === base.id),
            );
          }
          const details = detailsList[i];
          if (!details || !Object.keys(details).length) return base;
          return buildEnrichedParticipant(base, details);
        });
        if (!enriched.length) {
          setSelectedParticipants([]);
          setActiveConversation(prev => (prev.isNew || !prev.id ? { ...prev, participants: [] } : prev));
          onClearSelectedParticipant();
          return;
        }
        setSelectedParticipants(enriched);
        if (enriched.length === 1 && NewConversationHelpers.canTemplateParticipantBeActive(enriched[0])) {
          const details = detailsList[availableIndexes[0]];
          setSelectedParticipant(enriched[0]);
          setSelectedParticipantDetails(details && Object.keys(details).length ? details : enriched[0]);
          setActiveParticipant(enriched[0]);
        } else {
          setActiveParticipant(null);
        }
      })();
    }, [
      activeConversation?.isNew,
      activeConversation?.id,
      defaultTemplate?.participants,
      setActiveParticipant,
      fetchOriginalDetails,
      fetchDefaultProjectUsers,
      buildEnrichedParticipant,
      selectedProjectId,
      toastInfo,
      setActiveConversation,
      onClearSelectedParticipant,
    ]);

    const onShowParticipantsList = useCallback(() => {
      setShowRecommendationList(prev => !prev);
      stopProcessingSymbols();
    }, [stopProcessingSymbols]);

    useEffect(() => {
      selectedParticipants?.length &&
        setActiveConversation(prev => {
          return prev.isNew || !prev.id
            ? {
                ...prev,
                participants: [...selectedParticipants],
              }
            : prev;
        });
    }, [selectedParticipants, setActiveConversation]);

    const convertParticipantAndAddIt = useCallback(
      ({ participant, details }) => {
        if (Object.keys(details).length) {
          const transformedParticipant = buildEnrichedParticipant(participant, details);
          if (participant.participantType !== ChatParticipantType.Toolkits) {
            setSelectedParticipant(transformedParticipant);
            setSelectedParticipantDetails(details);
            setActiveParticipant(transformedParticipant);
          }
          setSelectedParticipants(prev => {
            if (
              prev.find(
                p =>
                  p.entity_name === transformedParticipant.participantType &&
                  p.entity_meta.id === participant.id,
              )
            ) {
              return prev.map(p =>
                p.entity_name === transformedParticipant.participantType &&
                p.entity_meta.id === participant.id
                  ? { ...transformedParticipant }
                  : p,
              );
            }
            return [...prev, transformedParticipant];
          });
        }
      },
      [setActiveParticipant, buildEnrichedParticipant],
    );

    const onSelectParticipant = async participant => {
      if (isFetchingParticipant) return;
      if (!participant) {
        setSelectedParticipant(null);
        setActiveParticipant();
        return;
      }

      if (isProcessingSymbols) {
        stopProcessingSymbols();
      }

      if (participant.participantType === ChatParticipantType.Users) {
        const userParticipant = {
          ...participant,
          ...NewConversationHelpers.buildUserParticipant(participant),
        };
        setSelectedParticipants(prev => {
          if (
            prev.find(p => p.entity_name === ChatParticipantType.Users && p.entity_meta.id === participant.id)
          ) {
            return prev;
          }
          return [...prev, userParticipant];
        });
        return;
      }

      const details =
        participant.version_details || participant.participantType === ChatParticipantType.Toolkits
          ? participant
          : await fetchOriginalDetails(participant.participantType, participant.id, participant.project_id);

      convertParticipantAndAddIt({ participant, details });
      setTimeout(() => {
        chatInput.current?.removeSymbol(query);
      }, 0);
    };

    const onDeleteParticipant = useCallback(
      participantToDelete => {
        if (
          selectedParticipant?.entity_name === participantToDelete.entity_name &&
          selectedParticipant?.entity_meta.id === participantToDelete.entity_meta.id
        ) {
          onClearSelectedParticipant();
        }
        const next = selectedParticipantsRef.current.filter(
          p =>
            p.entity_name !== participantToDelete.entity_name ||
            p.entity_meta.id !== participantToDelete.entity_meta.id,
        );
        selectedParticipantsRef.current = next;
        setSelectedParticipants(next);
      },
      [selectedParticipant, onClearSelectedParticipant],
    );
    // Whole team keeps the people already picked, as saving it does for a saved chat
    const setUsersAccess = useCallback(
      ({ users, isPrivate }) => {
        const next = isPrivate
          ? [
              ...selectedParticipantsRef.current.filter(p => p.entity_name !== ChatParticipantType.Users),
              ...users.map(NewConversationHelpers.buildUserParticipant),
            ]
          : selectedParticipantsRef.current;
        selectedParticipantsRef.current = next;
        setSelectedParticipants(next);
        setActiveConversation(prev =>
          prev.isNew || !prev.id ? { ...prev, participants: next, is_private: isPrivate } : prev,
        );
      },
      [setActiveConversation],
    );

    useImperativeHandle(ref, () => ({
      onSelectParticipant,
      onDeleteParticipant,
      mentionUser: (...args) => chatInput.current?.mentionUser?.(...args),
      selectEveryoneMention: () => chatInput.current?.mentionUser?.('@Everyone '),
      setUsersAccess,
    }));

    const conversationStarters = useMemo(() => {
      return selectedParticipant?.version_details?.conversation_starters || [];
    }, [selectedParticipant]);

    // A new chat or another participant remounts the starters list, so "Show N more" starts collapsed.
    const conversationStartersKey = `${activeConversation?.id ?? activeConversation?.uuid}::${getChatParticipantUniqueId(selectedParticipant)}`;

    const welcomeMessage = useMemo(() => {
      const isAgentOrPipeline =
        selectedParticipant?.entity_name === ChatParticipantType.Applications ||
        selectedParticipant?.entity_name === ChatParticipantType.Pipelines;
      return isAgentOrPipeline ? selectedParticipant?.version_details?.welcome_message || '' : '';
    }, [selectedParticipant]);

    const onSelectModel = useCallback(
      newModel => {
        onClearSelectedParticipant();
        setShowRecommendationList(false);
        setSelectedModel(newModel);
        setPrevSelectedModel(newModel);
      },
      [onClearSelectedParticipant],
    );

    const onSelectVersion = useCallback(
      async version => {
        const versionDetails = await fetchOriginalVersionDetails(
          selectedParticipant?.participantType,
          selectedParticipant?.id,
          version.id,
          selectedParticipant?.entity_meta?.project_id ||
            selectedParticipant?.project_id ||
            selectedProjectId,
          version.name,
        );
        const updatedParticipant = {
          ...(selectedParticipant || {}),
          ...(selectedParticipant?.entity_name === ChatParticipantType.Skills && {
            meta: withSkillVersionMeta(selectedParticipant.meta, versionDetails),
          }),
          version_details: {
            ...(versionDetails || selectedParticipant.version_details || {}),
          },
          entity_settings: {
            ...(selectedParticipant?.entity_settings || {}),
            version_id: version.id,
            // Update version-specific settings from the selected version
            ...(versionDetails?.llm_settings && { llm_settings: versionDetails.llm_settings }),
            ...(versionDetails?.variables && { variables: versionDetails.variables }),
            // Update icon_meta to the selected version's icon_meta
            icon_meta: versionDetails?.icon_meta || selectedParticipant?.entity_settings?.icon_meta || {},
          },
        };
        setSelectedParticipant(updatedParticipant);
        setSelectedParticipants(prev =>
          prev.map(p =>
            p.entity_name !== updatedParticipant.entity_name ||
            p.entity_meta.id !== updatedParticipant.entity_meta.id
              ? p
              : { ...updatedParticipant },
          ),
        );

        // Update selectedParticipantDetails to reflect the new version details
        // This ensures icon_meta and other version-specific details are updated in UI
        setSelectedParticipantDetails(prev => ({
          ...(prev || {}),
          version_details: {
            ...(versionDetails || selectedParticipant?.version_details || {}),
          },
        }));
      },
      [fetchOriginalVersionDetails, selectedParticipant, selectedProjectId],
    );

    const onSendStarter = useCallback(
      starter => () => {
        chatInput.current.reset();
        chatInput.current.setValue(starter);
      },
      [],
    );

    useEffect(() => {
      if (selectedAgent && activeConversation?.isNew) {
        const keptSelectedAgent = {
          ...selectedAgent,
        };
        const keptSelectedAgentStarter = selectedAgentStarter;
        setTimeout(() => {
          convertParticipantAndAddIt({
            // Agents can arrive from the public catalog OR from the current
            // project (e.g. attach-and-test); honor the dispatched project.
            participant: {
              ...keptSelectedAgent,
              project_id: keptSelectedAgent.project_id ?? PUBLIC_PROJECT_ID,
            },
            details: keptSelectedAgent,
          });
          if (keptSelectedAgentStarter) {
            onSendStarter(keptSelectedAgentStarter)();
          }
        }, 100);
        dispatch(actions.setSelectedAgentInfo({ agent: null, starter: null }));
      }
    }, [
      activeConversation?.isNew,
      convertParticipantAndAddIt,
      dispatch,
      onSendStarter,
      selectedAgent,
      selectedAgentStarter,
    ]);

    const onSend = async (question, inputContent) => {
      resetSlash();
      setIsSending(true);

      // Need to keep input content for sending message after conversation is created
      setNewConversationQuestion(inputContent);

      const newConversation = {
        id: activeConversationRef.current?.id || uuidv4(),
        name: activeConversationRef.current?.name || DefaultConversationName,
        is_private: activeConversationRef.current?.is_private ?? true,
        participants: selectedParticipants ?? [],
        chat_history: [],
        isNew: true,
        isNamingPending: true, // Show "Naming…" spinner
        meta:
          internalTools.length > 0
            ? {
                internal_tools: internalTools,
              }
            : undefined,
        isSending: true,
        hasAttachments: attachments?.length > 0,
      };
      const pendingFolderId = activeConversationRef.current?.folder_id || null;
      await onCreateConversation(
        newConversation,
        async (createdConversation, onComplete, isOnScreen = () => true) => {
          if (createdConversation) {
            // Update model settings for the new conversation on remote
            const userSettings = NewConversationHelpers.getChatUserSettings(createdConversation, user.id);
            // Separate steps_limit from llm_settings — it belongs in conversation meta
            const { steps_limit, ...llmSettingsOnly } = llmSettings;
            const settingsToSave = {
              ...userSettings,
              ...selectionFields(selectedModel),
              ...generateLLMSettings(selectedModel, llmSettingsOnly, { includeModelInfo: true }),
            };
            // Clean settings to remove reasoning_effort if model doesn't support it
            const cleanedSettings = cleanLLMSettings(settingsToSave, selectedModel);

            await updateChatLlmSettings({
              projectId: selectedProjectId,
              conversationId: createdConversation.id,
              llm_settings: cleanedSettings,
            });
            // Persist steps_limit to conversation meta
            if (steps_limit !== undefined) {
              conversationEditMeta({
                projectId: selectedProjectId,
                id: createdConversation.id,
                meta: { steps_limit },
              });
            }
            if (selectedParticipant) {
              setTimeout(async () => {
                const selectedParticipantFiltered = selectedParticipants
                  .filter(p => !p.meta.added_from_agent)
                  .map(sp => {
                    if (
                      sp.entity_meta?.project_id === PUBLIC_PROJECT_ID &&
                      activeParticipant?.entity_settings?.llm_settings &&
                      sp.entity_meta?.id === activeParticipant.entity_meta?.id &&
                      sp.entity_name === activeParticipant.entity_name
                    ) {
                      return {
                        ...sp,
                        entity_settings: {
                          ...sp.entity_settings,
                          ...activeParticipant.entity_settings,
                        },
                      };
                    }
                    return sp;
                  });

                await addNewParticipants(
                  selectedParticipantFiltered,
                  createdConversation,
                  participants => {
                    onComplete?.([
                      ...participants,
                      ...NewConversationHelpers.setUserLLmSettings(
                        createdConversation.participants,
                        user.id,
                        cleanedSettings,
                      ),
                    ]);
                    const rawParticipant = participants.find(
                      p =>
                        (p.entity_name === selectedParticipant.entity_name ||
                          p.entity_settings.agent_type === selectedParticipant.entity_name) &&
                        p.entity_meta.id === selectedParticipant.entity_meta.id,
                    );
                    const selectedVersionId = selectedParticipant?.entity_settings?.version_id;
                    const participant =
                      rawParticipant && selectedVersionId && !rawParticipant.entity_settings?.version_id
                        ? {
                            ...rawParticipant,
                            entity_settings: {
                              ...(rawParticipant.entity_settings || {}),
                              version_id: selectedVersionId,
                            },
                          }
                        : rawParticipant;
                    // Remembered for the chat either way; set active only if the user is still on it.
                    setLocalActiveParticipant(
                      createdConversation?.id,
                      getChatParticipantUniqueId(participant),
                    );
                    if (isOnScreen()) setActiveParticipant?.(participant);

                    setTimeout(() => {
                      onPredictStreamRef.current?.(question, participant, createdConversation, isOnScreen);
                    }, 30);
                  },
                  isOnScreen,
                );
                setIsSending(false);
              }, 0);
            } else {
              if (selectedParticipants.length) {
                setTimeout(async () => {
                  const selectedParticipantFiltered = selectedParticipants
                    .filter(p => !p.meta.added_from_agent)
                    .map(sp => {
                      if (
                        sp.entity_meta?.project_id === PUBLIC_PROJECT_ID &&
                        activeParticipant?.entity_settings?.llm_settings &&
                        sp.entity_meta?.id === activeParticipant.entity_meta?.id &&
                        sp.entity_name === activeParticipant.entity_name
                      ) {
                        return {
                          ...sp,
                          entity_settings: {
                            ...sp.entity_settings,
                            ...activeParticipant.entity_settings,
                          },
                        };
                      }
                      return sp;
                    });

                  await addNewParticipants(
                    selectedParticipantFiltered,
                    createdConversation,
                    async participants => {
                      onComplete?.([
                        ...participants,
                        ...NewConversationHelpers.setUserLLmSettings(
                          createdConversation.participants,
                          user.id,
                          cleanedSettings,
                        ),
                      ]);
                      setTimeout(() => {
                        onPredictStreamRef.current?.(question, null, createdConversation, isOnScreen);
                      }, 30);
                    },
                    isOnScreen,
                  );
                  setIsSending(false);
                }, 0);
              } else {
                onComplete?.(
                  NewConversationHelpers.setUserLLmSettings(
                    createdConversation.participants,
                    user.id,
                    cleanedSettings,
                  ),
                );
                setTimeout(() => {
                  onPredictStreamRef.current?.(question, null, createdConversation, isOnScreen);
                }, 30);
              }
            }
          } else {
            setIsSending(false);
          }
        },
        true,
        pendingFolderId,
      );
    };

    useEffect(() => {
      return () => {
        stopProcessingSymbols();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const selectSavedOrDefaultModel = useCallback(() => {
      onClearSelectedParticipant();
      setSelectedModel(prevSelectedModel || defaultModel);
    }, [onClearSelectedParticipant, prevSelectedModel, defaultModel]);

    const onChangeVariables = useCallback(
      newVariables => {
        setSelectedParticipant(prev => ({
          ...prev,
          entity_settings: {
            ...(prev?.entity_settings || {}),
            variables: [...newVariables],
          },
        }));
        setSelectedParticipants(prev =>
          prev.map(p =>
            p.entity_name !== selectedParticipant.entity_name ||
            p.entity_meta.id === selectedParticipant.entity_meta.id
              ? p
              : {
                  ...selectedParticipant,
                  entity_settings: {
                    ...(selectedParticipant?.entity_settings || {}),
                    variables: [...newVariables],
                  },
                },
          ),
        );
      },
      [selectedParticipant],
    );

    if (hidden) return null;

    return (
      <ChatBodyContainer sx={styles.chatBodyContainer}>
        <Box
          sx={styles.mainContainer}
          data-tour={CHAT_TOUR_TARGET_IDS.workspace}
        >
          <Box
            data-testid="chat-new-conversation-greeting"
            sx={styles.welcomeSection}
          >
            <BrandLogo
              variant={BrandLogoConstants.BRAND_LOGO_VARIANTS.Avatar}
              alt={systemSenderName}
              sx={styles.welcomeImage}
            />
            <Typography
              component="div"
              variant="headingMedium"
              sx={styles.greetingText}
            >
              {`Hello, ${userName}!`}
            </Typography>
            <Typography
              component="div"
              variant="headingMedium"
              color="text.secondary"
            >
              What can I do for you today?
            </Typography>
            <ChatWelcomeMessage message={welcomeMessage} />
          </Box>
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
          <Box sx={styles.inputContainer}>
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
              projectId={selectedProjectId}
              internalTools={internalTools}
            />
            <NewChatInput
              fromTheChat
              placeholder={skillComposerPlaceholder(selectedParticipant, '')}
              ref={chatInput}
              onSend={onSend}
              isLoading={isSending || isFetchingParticipant || isUploadingAttachments}
              isCreatingConversation={activeConversation?.isNew}
              disabledSend={
                !(!!selectedParticipant || !!selectedModel) ||
                isConversationNameInvalid ||
                validationBlocksSend
              }
              onNormalKeyDown={combinedKeyDown}
              onInputChange={combinedInputChange}
              shouldHandleEnter
              tooltipOfSendButton={isConversationNameInvalid ? ConversationNameWarningMessage : ''}
              onShowParticipantsList={onShowParticipantsList}
              selectedVersionId={selectedParticipant?.entity_settings?.version_id}
              onSelectVersion={onSelectVersion}
              variables={selectedParticipant?.entity_settings?.variables || []}
              onChangeVariables={onChangeVariables}
              onShowAgentEditor={onShowAgentEditor}
              onShowSkillEditor={onShowSkillEditor}
              onCloseSkillEditor={onCloseSkillEditor}
              editingSkill={editingSkill}
              isEditorDirty={isEditorDirty}
              onShowVersionChangeAlert={onShowVersionChangeAlert}
              onShowPipelineEditor={onShowPipelineEditor}
              onCloseAgentEditor={onCloseAgentEditor}
              activeParticipant={selectedParticipant}
              activeParticipantDetails={selectedParticipantDetails}
              modelList={modelList}
              onSelectModel={onSelectModel}
              selectedModel={selectedModel}
              llmSettings={llmSettings}
              onSetLLMSettings={onSetLLMSettings}
              showStepsLimit
              selectSavedOrDefaultModel={selectSavedOrDefaultModel}
              selectedParticipant={selectedParticipant}
              onClearSelectedParticipant={onClearSelectedParticipant}
              //Attachment settings props
              onAttachFiles={onAttachFiles}
              attachments={attachments}
              onDeleteAttachment={onDeleteAttachment}
              isUploadingAttachments={isUploadingAttachments}
              uploadProgress={uploadProgress}
              disableAttachments={disableAttachments}
              onInternalToolsConfigChange={onInternalToolsConfigChange}
              internal_tools={internalTools}
              slashHighlights={combinedHighlightRanges}
              onSelectParticipant={onSelectParticipant}
              onCreateAgent={onCreateAgent}
              onCreatePipeline={onCreatePipeline}
              onCreateSkill={onCreateSkill}
              onCreateToolkit={onCreateToolkit}
              onDeleteParticipant={onDeleteParticipant}
              participants={selectedParticipants}
              onAddNewUsers={onAddNewUsers}
              isSpeakingMode={isSpeakingMode}
              onSpeakingModeToggle={() => setIsSpeakingMode(v => !v)}
            />
          </Box>
          <Box sx={styles.recommendationsContainer}>
            {showRecommendationList && (
              <RecommendationList
                onSelectParticipant={onSelectParticipant}
                existingParticipants={
                  activeConversation.participants || (selectedParticipant ? [selectedParticipant] : [])
                }
                onClose={onShowParticipantsList}
              />
            )}
            {query && (
              <SearchResultList
                query={query.slice(1)}
                excludePublic={query.startsWith(MentionConstants.PRIVATE_PARTICIPANT_TRIGGER)}
                onSelectParticipant={onSelectParticipant}
                stopProcessingSymbols={stopProcessingSymbols}
                existingParticipants={
                  activeConversation.participants || (selectedParticipant ? [selectedParticipant] : [])
                }
                onClose={event => {
                  if (event.target.innerHTML !== query) stopProcessingSymbols();
                }}
              />
            )}
            {conversationStarters?.length > 0 && !showRecommendationList && !query && (
              <NewChatConversationStarters
                key={conversationStartersKey}
                conversationStarters={conversationStarters}
                onSendStarter={onSendStarter}
              />
            )}
          </Box>
        </Box>
      </ChatBodyContainer>
    );
  },
);

NewConversationView.displayName = 'NewConversationView';

/** @type {MuiSx} */
const newConversationViewStyles = () => ({
  chatBodyContainer: ({ breakpoints }) => ({
    [breakpoints.up('lg')]: {
      height: 'calc(100vh - 10rem)',
    },
    [breakpoints.down('lg')]: {
      minHeight: '40.625rem !important',
    },
  }),
  mainContainer: {
    position: 'absolute',
    top: 0,
    width: '100%',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-start',
    alignItems: 'center',
    overflow: 'hidden',
    borderRadius: '0.5rem',
    paddingX: '2.5rem',
    gap: '0.5rem',
  },
  welcomeSection: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'flex-end',
    alignItems: 'center',
    width: '100%',
    paddingBottom: '1rem',
    boxSizing: 'border-box',
    gap: '0.5rem',
    flex: 1,
  },
  welcomeImage: {
    width: '3.75rem',
    height: '3.75rem',
    marginBottom: '1rem',
  },
  greetingText: ({ palette }) => ({
    color: palette.primary.main,
  }),
  inputContainer: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: '6.25rem',
    width: '100%',
    boxSizing: 'border-box',
  },
  recommendationsContainer: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    maxHeight: 'calc(50% - 3.625rem)',
    width: '100%',
  },
});

export default NewConversationView;
