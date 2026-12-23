import {
  ChatHelpers,
  ExecutionHierarchyHelpers,
  HitlHelpers,
  buildMcpAuthorizationToolAction,
  hasUnresolvedSkillAction,
  markUnappliedSkillLoads,
  mentionSkillActions,
  normalizeContinuationError,
} from '@/[fsd]/features/chat/lib/helpers';
import {
  ChatParticipantType,
  ROLES,
  TOOL_ACTION_NAMES,
  TOOL_ACTION_TYPES,
  ToolActionStatus,
} from '@/common/constants';

const { filterActivePipelineHitlPromptItems } = HitlHelpers;

const { normalizeExecutionHierarchy } = ExecutionHierarchyHelpers;

export const isUserMessage = (author_participant_id, sent_to_id, userIds, reply_to_id, sent_to) => {
  return (
    userIds.includes(author_participant_id) ||
    userIds.includes(sent_to_id) ||
    (!sent_to_id && !reply_to_id) ||
    sent_to
  );
};

export const convertTime = time => {
  const timeStrings = time.split(' ');
  if (timeStrings.length > 1) {
    return timeStrings[0] + 'T' + timeStrings[1] + 'Z';
  }
  if (time.at(-1) === 'Z') {
    return time;
  }
  if (time.includes('+')) {
    return time;
  }
  return time + 'Z';
};

export const convertToUserQuestion = (message_group, users, participants) => {
  const {
    author_participant_id,
    content,
    message_items,
    created_at,
    uuid,
    sent_to_id,
    sent_to,
    likes,
    meta: {
      interaction_uuid,
      imported_author: importedAuthor,
      imported_sent_to: importedSentTo,
      input_guardrail: inputGuardrail,
    },
  } = message_group;
  const foundUser = users.find(user => user.id === author_participant_id);
  const foundParticipant = participants.find(participant => participant.id === sent_to_id);

  // Improved logic for determining user availability
  // Only show "User No Longer Available" if the user is truly not found in participants
  // or if their entity_meta indicates they're inactive
  const getUserName = user => {
    if (!user) return 'User No Longer Available';
    // If user exists and has a name, return it
    if (user.meta?.user_name) return user.meta.user_name;
    // If user exists but no name, try to get it from entity_meta or use a generic name
    if (user.entity_meta?.email) return user.entity_meta.email;
    if (user.entity_meta?.id) return `User ${user.entity_meta.id}`;
    // Only show "User No Longer Available" as last resort
    return 'User No Longer Available';
  };

  const userName = getUserName(foundUser);
  // Imported chats keep the original author's name and avatar; the importer's avatar applies only to their own messages
  const isForeignImportedAuthor = !!importedAuthor?.name && importedAuthor.name !== userName;

  return {
    id: uuid,
    role: ROLES.User,
    name: importedAuthor?.name || userName,
    avatar: isForeignImportedAuthor ? importedAuthor.avatar || '' : foundUser?.meta.user_avatar || '',
    content,
    message_items,
    created_at: new Date(convertTime(created_at)).getTime(),
    user_id: foundUser?.entity_meta.id,
    participant_id: sent_to_id,
    importedSentToName: importedSentTo?.name,
    sentTo:
      foundParticipant ||
      (sent_to?.entity_name === ChatParticipantType.Users
        ? { entity_name: sent_to.entity_name, meta: { user_name: 'User No Longer Available' } }
        : undefined),
    likes,
    interaction_uuid,
    inputGuardrail,
  };
};

export const convertToPlayerQuestion = (message_group, playerInfo, participants) => {
  const { content, message_items, created_at, uuid, sent_to_id, author_participant_id, likes } =
    message_group;
  const sentToParticipant = participants.find(participant => participant.id === sent_to_id);
  const authorParticipant = participants.find(participant => participant.id === author_participant_id);
  const { user, firstUserMessage } = playerInfo;
  let name = authorParticipant?.meta.user_name || 'You';
  let avatar = authorParticipant?.meta.user_avatar || '';
  if (firstUserMessage?.author_participant_id === authorParticipant?.id) {
    name = user.name;
    avatar = user.avatar;
  }
  return {
    id: uuid,
    role: ROLES.User,
    name,
    avatar,
    content,
    message_items: [...message_items].sort((a, b) => a.id - b.id),
    created_at: new Date(convertTime(created_at)).getTime(),
    user_id: authorParticipant.id,
    participant_id: sent_to_id,
    sentTo: sentToParticipant,
    likes,
  };
};

// Map a light trace-step list row (TS-4) back to the entry shape the step loop below reads. The row
// nests display data under attrs.metadata / attrs.tool_meta / attrs.response_metadata — the same
// shape the old meta entries had — so icon/label resolution and sub-agent grouping stay unchanged.
// Heavy fields (text / thinking / tool_inputs / tool_output) are absent on the list and fetched on
// pin-expand via the detail endpoint; _traceStepId carries the DB id used for that fetch.
export const traceRowToStep = row => {
  const attrs = row.attrs || {};
  if (row.kind === 'thinking_step') {
    // A mid-turn injection rides the thinking_step kind but renders as the user's own
    // interjection. Its text comes from attrs (the list path never selects `text`), so
    // the pin is complete at rest and needs no detail fetch.
    if (attrs.midturn_injection_id) {
      return {
        ...attrs,
        stepType: 'midturn_injection',
        injectionId: attrs.midturn_injection_id,
        text: attrs.midturn_injection_text || '',
        thinking: '',
        timestamp_start: row.started_at,
        timestamp_finish: row.finished_at,
        _traceStepId: row.id,
        _traceMessageGroupId: row.message_group_id,
      };
    }
    return {
      ...attrs,
      stepType: 'thinking_step',
      text: '',
      thinking: '',
      message: {
        id: `trace_step_${row.id}`,
        response_metadata: { model_name: row.model_name || '', ...(attrs.response_metadata || {}) },
      },
      parent_agent_name: row.parent_agent_name || attrs.parent_agent_name || null,
      parent_agent_call_id: row.parent_agent_call_id || attrs.parent_agent_call_id || null,
      parent_agent_path: row.parent_agent_path || attrs.parent_agent_path || [],
      timestamp_start: row.started_at,
      timestamp_finish: row.finished_at,
      _traceStepId: row.id,
      _traceMessageGroupId: row.message_group_id,
    };
  }
  return {
    ...attrs, // metadata + tool_meta sub-objects the tool branch reads
    tool_name: row.tool_name,
    parent_agent_name: row.parent_agent_name || attrs.metadata?.parent_agent_name || null,
    parent_agent_call_id: row.parent_agent_call_id || attrs.metadata?.parent_agent_call_id || null,
    parent_agent_path: attrs.parent_agent_path || attrs.metadata?.parent_agent_path || [],
    sibling_ordinal: attrs.sibling_ordinal || attrs.metadata?.sibling_ordinal || null,
    tool_run_id: `trace_step_${row.id}`,
    tool_inputs: undefined,
    tool_output: undefined,
    content: '',
    isError: !!row.is_error,
    error: null,
    finish_reason: row.finish_reason,
    timestamp_start: row.started_at,
    timestamp_finish: row.finished_at,
    _traceStepId: row.id,
    _traceMessageGroupId: row.message_group_id,
  };
};

export const convertToAIAnswer = (message_group, message_groups, participants, traceSteps = []) => {
  const {
    author_participant_id,
    content,
    message_items = [],
    created_at,
    updated_at,
    reply_to_id,
    uuid,
    is_streaming,
    meta,
    likes,
    id,
    question_id,
    task_id,
  } = message_group;
  const foundQuestion = message_groups.find(item => item.id === reply_to_id || question_id === item.id);
  const foundParticipant = participants?.find(participant => participant.id === author_participant_id);
  const { meta: { tools } = {} } = foundParticipant || { meta: {} };

  const {
    references = [],
    is_error = false,
    error,
    budget_error_code: budgetErrorCode,
    continuation_error: rawContinuationError,
    created_entities: createdEntities,
    input_guardrail: inputGuardrail,
    context: { included: contextIncluded } = {},
  } = meta || {};
  const isSummarized = contextIncluded === false;
  const toolActions = [];
  // Steps are served from message_trace_step (TS-3/TS-4), not meta. Blank thinking steps are already
  // filtered out server-side, so every row here is a real pin — no client-side empty-skip needed.
  const sortedSteps = (traceSteps || [])
    .map(traceRowToStep)
    .sort(
      (a, b) =>
        new Date(a.timestamp_start || a.timestamp_finish).getTime() -
        new Date(b.timestamp_start || b.timestamp_finish).getTime(),
    );
  sortedSteps?.forEach(step => {
    if (step.stepType === 'midturn_injection') {
      toolActions.push({
        name: TOOL_ACTION_NAMES.MidturnInjection,
        id: `injection_${step.injectionId}`,
        injectionId: step.injectionId,
        traceStepId: step._traceStepId,
        traceMessageGroupId: step._traceMessageGroupId,
        status: ToolActionStatus.complete,
        type: TOOL_ACTION_TYPES.MidturnInjection,
        toolInputs: '',
        toolOutputs: step.text,
        content: step.text,
        timestampStart: step.timestamp_start,
        timestampFinish: step.timestamp_finish,
      });
      return;
    }
    if (step.stepType === 'thinking_step') {
      // Handle thinking step
      const {
        text,
        thinking,
        message: { response_metadata: { model_name = '', tool_name = '' } = {} } = {
          additional_kwargs: {},
          content: '',
        },
        timestamp_start,
        timestamp_finish,
      } = step;

      const hierarchy = normalizeExecutionHierarchy(
        step,
        step.metadata,
        step.message?.response_metadata?.metadata,
        step.message?.response_metadata,
      );

      // Root-level empty transition markers are noise. A nested LLM step is a
      // structural chip for B/C and must survive both reload and live rendering.
      // Lazy trace rows also have empty text until pin expansion, but the trace
      // API already filtered transition markers, so traceStepId makes them real.
      if ((!text || !text.trim()) && !step._traceStepId && !hierarchy.parent_agent_name) return;

      toolActions.push({
        name: tool_name || TOOL_ACTION_NAMES.Llm,
        ...hierarchy,
        id: step.message.id,
        traceStepId: step._traceStepId,
        traceMessageGroupId: step._traceMessageGroupId,
        status: ToolActionStatus.complete,
        toolInputs: '',
        toolOutputs: text,
        toolMeta: {
          ls_model_name: model_name,
          ...hierarchy,
        },
        created_at: timestamp_start || timestamp_finish || convertTime(created_at),
        ended_at: timestamp_finish || convertTime(created_at),
        timestamp: timestamp_finish || convertTime(created_at),
        // Trace-row stamps only, for durations.
        startedAt: timestamp_start,
        finishedAt: timestamp_finish,
        content: text,
        thinking,
        type: TOOL_ACTION_TYPES.Llm,
      });
    } else {
      // Support both old format (toolkit___tool) and new format (clean tool names)
      const toolNameRaw = step.tool_name || step.name || '';
      const hasOldFormat = toolNameRaw.includes('___');
      // Raw sanitised key — kept for pipeline routing and backwards-compat fallback in handleToolAction
      const toolkitName =
        step.toolkit_name ||
        step.tool_meta?.metadata?.toolkit_name ||
        (hasOldFormat ? toolNameRaw.split('___')[0] : '');
      const toolkitType =
        step.toolkit_type ||
        step.tool_meta?.metadata?.toolkit_type ||
        step.metadata?.toolkit_type ||
        tools?.find(tool => tool.name === toolkitName || tool.toolkit_name === toolkitName)?.type ||
        '';
      const hierarchy = normalizeExecutionHierarchy(step.metadata, step.tool_meta?.metadata, step);
      toolActions.push({
        // When a lazy-loading wrapper was used, step.tool_name is the wrapper class name (e.g. "LazyLoading").
        // The SDK signals this via step.metadata.original_name. Prefer step.tool_meta.name which
        // holds the real tool name (e.g. "get_plan_status") to avoid confusing chip labels.
        name:
          step.metadata?.original_name && step.tool_meta?.name
            ? step.tool_meta.name
            : step.tool_name || step.name || 'Tool Call',
        original_name: ChatHelpers.getToolActionOriginalName(step.metadata),
        // Canonical persisted hierarchy; the backend keeps the durable root
        // identity stable across resume rounds.
        ...hierarchy,
        id: step.tool_run_id,
        traceStepId: step._traceStepId,
        traceMessageGroupId: step._traceMessageGroupId,
        finishReason: step.finish_reason,
        status: ToolActionStatus.complete,
        toolInputs: step.tool_inputs,
        toolOutputs: step.tool_output,
        toolMeta: {
          ls_model_name: step.tool_meta?.model_name,
          toolkit_name: toolkitName,
          // display_name: human-readable label injected by SDK. handleToolAction prefers this over toolkit_name.
          // For old internal tool history without display_name, handleToolAction falls back to resolveInternalToolDisplayName.
          display_name: step.tool_meta?.display_name || step.tool_meta?.metadata?.display_name,
          toolkit_type: toolkitType,
          mcp_server_url: step.metadata?.mcp_server_url,
          langgraph_node: step.metadata?.langgraph_node,
          icon_meta: step.tool_meta?.icon_meta,
          loaded_skill: step.tool_meta?.loaded_skill,
          agent_type: step.tool_meta?.metadata?.agent_type,
          via_code_mode:
            step.metadata?.via_code_mode === true || step.tool_meta?.metadata?.via_code_mode === true,
          personal_credential:
            step.metadata?.personal_credential === true ||
            step.tool_meta?.metadata?.personal_credential === true,
          discovered_ref: step.metadata?.discovered_ref || step.tool_meta?.metadata?.discovered_ref,
          ran_agent: step.metadata?.ran_agent,
          ...hierarchy,
        },
        created_at: step.timestamp_start || convertTime(created_at),
        ended_at: step.timestamp_finish || convertTime(created_at),
        timestamp: step.timestamp_finish || convertTime(created_at),
        startedAt: step.timestamp_start,
        finishedAt: step.timestamp_finish,
        // Tooltip-only; hitl_deferred itself is not restored (it drives the shimmer). Set only while the
        // deferred row survives (still paused): after a resume the completed re-fire replaces it, and its
        // own start is the resume time, so the reloaded duration excludes the wait.
        approvalWaited: !!(step.metadata?.hitl_deferred || step.tool_meta?.metadata?.hitl_deferred),
        content: step.content || '',
        type: TOOL_ACTION_TYPES.Tool,
        isError: !!step.isError,
      });
    }
  }) || [];

  const authorizationRequests = Array.isArray(meta?.authorization_requests)
    ? meta.authorization_requests
    : [];
  authorizationRequests.forEach(request => {
    const action = buildMcpAuthorizationToolAction({
      metadata: request,
      content: 'Toolkit authorization is required.',
      createdAt: convertTime(updated_at || created_at),
    });
    if (action && !toolActions.some(existing => existing.id === action.id)) toolActions.push(action);
  });

  if (!hasUnresolvedSkillAction(toolActions)) {
    toolActions.unshift(...mentionSkillActions(toolActions, meta?.invoked_skills, convertTime(created_at)));
  }

  // Reconstruct HITL interrupt state persisted at pause time (#4823). The live
  // socket handler (components/Chat/hooks.js) is the only other place these are
  // set, and that in-memory state dies on unmount — so without this, the
  // Approve/Edit/Reject buttons vanish on navigate-away / reload. The backend
  // clears these meta keys once the resumed run completes, so a resolved message
  // reconstructs no buttons.
  const {
    hitl_interrupt: rawHitlInterrupt,
    hitl_interrupts: rawHitlInterrupts,
    thread_id: metaThreadId,
  } = meta || {};
  // Only a still-paused message keeps its interrupt meta (is_streaming is false
  // at a pause). Guard on the raw presence rather than is_streaming so a future
  // change to the streaming flag can't silently drop the buttons.
  const hitlInterrupts =
    Array.isArray(rawHitlInterrupts) && rawHitlInterrupts.length
      ? rawHitlInterrupts.map(ChatHelpers.buildHitlInterruptFromRaw)
      : undefined;
  const hitlInterrupt = rawHitlInterrupt
    ? ChatHelpers.buildHitlInterruptFromRaw(rawHitlInterrupt)
    : hitlInterrupts?.[0];
  const displayMessageItems = filterActivePipelineHitlPromptItems(message_items, [
    hitlInterrupt,
    ...(hitlInterrupts || []),
  ]);

  const displayTime = updated_at || created_at;
  return {
    id: uuid,
    role: ROLES.Assistant,
    message_items: [...displayMessageItems].sort((a, b) => a.id - b.id),
    content: is_streaming ? '...' : content,
    created_at: new Date(convertTime(displayTime)).getTime(),
    participant_id: author_participant_id,
    importedAuthorName: meta?.imported_author?.name,
    importedAuthorParticipant: ChatHelpers.getImportedAuthorParticipant(meta?.imported_author),
    question_id: foundQuestion?.uuid || foundQuestion?.id,
    replyTo: foundQuestion,
    isStreaming: is_streaming,
    isLoading: is_streaming,
    exception: is_error ? error || content || message_items[0]?.item_details?.content : undefined,
    budgetErrorCode,
    inputGuardrail,
    continuationError: normalizeContinuationError(rawContinuationError),
    created_entities: createdEntities,
    references,
    likes,
    interaction_uuid: foundQuestion?.meta?.interaction_uuid,
    originalId: id,
    task_id,
    toolActions: markUnappliedSkillLoads(toolActions, meta?.invoked_skills),
    isSummarized,
    // HITL resume state (#4823). threadId powers the single-pause resume;
    // hitlInterrupts (when set) routes parallel/fan-out resume via tool_call_id.
    // Always carry both keys so a remote completion sync overwrites stale live
    // pause state instead of preserving it through object spread.
    hitlInterrupt,
    hitlInterrupts,
    ...(metaThreadId ? { threadId: metaThreadId } : {}),
  };
};

export const convertMessagesToChatHistory = (
  message_groups = [],
  participants = [],
  playerInfo,
  traceStepsByGroupId = {},
) => {
  // A run's question and answer can share one created_at; the id keeps the insert order (#7400)
  const sortedMessages = [...(message_groups || [])].sort((a, b) => {
    return a.created_at.toLowerCase().localeCompare(b.created_at.toLowerCase()) || (a.id ?? 0) - (b.id ?? 0);
  });
  const users = participants.filter(participant => participant.entity_name === ChatParticipantType.Users);
  const userIds = users.map(user => user.id);

  // Separate child messages from parent messages
  // Child messages have meta.is_child_agent = true and meta.parent_message_id
  const childMessagesByParent = {};
  const parentMessages = [];

  sortedMessages.forEach(message_group => {
    const isChildAgent =
      message_group.meta?.is_child_agent === true || message_group.meta?.is_child_agent === 'true';
    const parentMessageId = message_group.meta?.parent_message_id;

    if (isChildAgent && parentMessageId) {
      // Group child messages by parent
      if (!childMessagesByParent[parentMessageId]) {
        childMessagesByParent[parentMessageId] = [];
      }
      childMessagesByParent[parentMessageId].push(message_group);
    } else {
      parentMessages.push(message_group);
    }
  });

  // Convert parent messages and attach their children as SwarmChild toolActions
  return parentMessages.map(message_group => {
    const { author_participant_id, sent_to_id, reply_to_id, sent_to, uuid } = message_group;
    const isUser = isUserMessage(author_participant_id, sent_to_id, userIds, reply_to_id, sent_to);

    if (isUser) {
      return !playerInfo
        ? convertToUserQuestion(message_group, users, participants)
        : convertToPlayerQuestion(message_group, playerInfo, participants);
    }

    // Convert AI answer
    const aiMessage = convertToAIAnswer(
      message_group,
      sortedMessages,
      participants,
      traceStepsByGroupId[message_group.id] || [],
    );

    // Attach child messages as SwarmChild toolActions
    const childMessages = childMessagesByParent[uuid] || [];
    if (childMessages.length > 0) {
      const swarmChildActions = childMessages.map(child => {
        // Get text content from message_items (API uses 'text_message' as item_type)
        const textItem = child.message_items?.find(item => item.item_type === 'text_message');
        const content = textItem?.item_details?.content || child.content || '';

        return {
          id: child.uuid,
          name: child.meta?.child_agent_name || 'Child Agent',
          type: TOOL_ACTION_TYPES.SwarmChild,
          status: ToolActionStatus.complete,
          content,
          toolInputs: '',
          toolOutputs: content,
          created_at: child.created_at,
          ended_at: child.created_at,
          timestamp: child.created_at,
          isSwarmChild: true,
          agentName: child.meta?.child_agent_name || 'Child Agent',
        };
      });

      // Prepend SwarmChild actions to toolActions (they should appear before other tools)
      aiMessage.toolActions = [...swarmChildActions, ...(aiMessage.toolActions || [])];
    }

    return aiMessage;
  });
};

// Group flat trace-list rows ({ rows: [...] } or [...]) by message_group_id for the converters.
export const groupTraceStepsByGroupId = traceSteps => {
  const rows = Array.isArray(traceSteps) ? traceSteps : traceSteps?.rows || [];
  return rows.reduce((acc, row) => {
    (acc[row.message_group_id] = acc[row.message_group_id] || []).push(row);
    return acc;
  }, {});
};

export const buildTraceListParams = messageGroups => {
  const ids = [
    ...new Set(
      (messageGroups || []).map(group => Number(group?.id)).filter(id => Number.isInteger(id) && id > 0),
    ),
  ];
  // Very old non-paginated surfaces can materialize more than the API's bounded
  // group filter. Preserve their conversation-wide fallback rather than issuing
  // a request the server must reject.
  return ids.length && ids.length <= 200 ? { message_group_ids: ids.join(','), limit: 2000 } : undefined;
};

export const convertConversationToChatHistory = (conversationDetails = {}, traceSteps = []) => {
  const { message_groups = [], participants = [] } = conversationDetails;
  return convertMessagesToChatHistory(
    message_groups,
    participants,
    undefined,
    groupTraceStepsByGroupId(traceSteps),
  );
};
