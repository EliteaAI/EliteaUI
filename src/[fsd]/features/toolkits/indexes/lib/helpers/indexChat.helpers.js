import { v4 as uuidv4 } from 'uuid';

import {
  IndexingReportStatus,
  formatIndexingReportText,
  normalizeIndexingReport,
  parseIndexEntryJson,
} from '@/[fsd]/entities/indexing-report';
import { normalizeContinuationError } from '@/[fsd]/features/chat/lib/helpers';
import { parseRunRefusal } from '@/[fsd]/features/chat/lib/helpers/refusal.helpers';
import {
  IndexStatuses,
  IndexesToolsEnum,
} from '@/[fsd]/features/toolkits/indexes/lib/constants/indexDetails.constants';
import { formatJsonBlock, notifyTaskComplete, notifyTaskError } from '@/[fsd]/shared/lib/utils';
import {
  ChatParticipantType,
  ROLES,
  SocketMessageType,
  ToolActionStatus,
  WELCOME_MESSAGE_ID,
} from '@/common/constants';
import { convertJsonToString } from '@/common/utils';

const INDEX_STATE_BY_RUN_STATUS = {
  [IndexingReportStatus.ok]: IndexStatuses.success,
  [IndexingReportStatus.partlyIndexed]: IndexStatuses.partlyOk,
  [IndexingReportStatus.error]: IndexStatuses.fail,
};

const finishedIndexRunState = toolActions => {
  const indexRuns = (toolActions || []).filter(action => action.name === IndexesToolsEnum.indexData);
  const runStatus = parseIndexEntryJson(indexRuns[indexRuns.length - 1]?.content)?.status;

  return INDEX_STATE_BY_RUN_STATUS[runStatus] ?? IndexStatuses.success;
};

export const getMockToolkitIndexConversation = chatHistory => ({
  id: 'toolkit-test',
  uuid: 'toolkit-test-uuid',
  participants: [
    {
      id: 'user',
      entity_name: ChatParticipantType.Users,
      entity_meta: {},
      meta: {
        user_name: 'User',
      },
    },
    {
      id: 'toolkit',
      entity_name: ChatParticipantType.Applications, // Use Applications type since it handles meta.name
      entity_meta: {},
      meta: {
        name: 'Toolkit',
      },
    },
  ],
  chat_history: chatHistory,
});

export const generateWelcomeMessage = (tool = IndexesToolsEnum.indexData, isTestTools = false) => {
  let content = 'Configure index parameters and start indexing or reindexing';

  if (isTestTools) {
    content =
      "Welcome! Select a tool from the Test Settings panel and click 'RUN TOOL' to see the results here.";
  } else {
    switch (tool) {
      case IndexesToolsEnum.searchIndexData:
        content = 'Welcome! Configure search parameters and start searching the index';
        break;
      case IndexesToolsEnum.stepbackSearchIndex:
        content = 'Welcome! Configure stepback search parameters and start searching the index';
        break;
      case IndexesToolsEnum.stepbackSummaryIndex:
        content = 'Welcome! Configure stepback summary parameters and start summarizing the index';
        break;
      default:
        break;
    }
  }

  return {
    id: WELCOME_MESSAGE_ID,
    role: ROLES.Assistant,
    content,
    created_at: new Date().getTime(),
    participant_id: 'system',
  };
};

export const generateIndexDataPayload = ({
  projectId,
  values,
  toolInputVariables,
  selectedModel,
  llmSettings,
  tool,
}) => ({
  project_id: projectId,
  toolkit_config: {
    type: values.type, // The toolkit type (e.g., "github")
    toolkit_name: values.toolkit_name || values.type, // Use the actual toolkit_name from form data
    toolkit_id: values.id, // Add toolkit_id inside toolkit_config
    settings: values.settings || {}, // Use the toolkit settings from form
  },
  tool_name: tool,
  tool_params:
    toolInputVariables && typeof toolInputVariables === 'object' && !Array.isArray(toolInputVariables)
      ? toolInputVariables
      : {},
  llm_model: selectedModel?.name || 'gpt-4o-mini', // Use selected model
  llm_settings: {
    ...llmSettings,
    model_name: selectedModel?.name || 'gpt-4o-mini',
    model_project_id: selectedModel?.project_id,
  },
});

export const generateMockMessageTemplate = (content, participantId) => ({
  id: uuidv4(),
  role: ROLES.Assistant, // Use Assistant role so it renders with AIAnswer (supports markdown)
  content,
  created_at: new Date().getTime(),
  participant_id: participantId,
});

const SUMMARY_BODY_SEPARATOR = '\n\n\n';

const renderToolExecutionSummary = toolActions =>
  (toolActions ?? [])
    .slice()
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    .map(action => {
      const status = [ToolActionStatus.cancelled, ToolActionStatus.error].includes(action.status)
        ? '❌'
        : '✅';
      const execTime = action.execution_time_seconds ? ` (${action.execution_time_seconds.toFixed(3)}s)` : '';

      return `${status} \`${action.name}\`${execTime}`;
    })
    .join('  \n');

const withToolExecutionSummary = msg => {
  const summary = renderToolExecutionSummary(msg.toolActions);

  return summary ? `${summary}${SUMMARY_BODY_SEPARATOR}${msg.content}` : msg.content;
};

const fenceLongerThanBackticksIn = text =>
  '`'.repeat(Math.max(3, ...(text.match(/`+/g) ?? []).map(run => run.length + 1)));

const renderOversizedResultNotice = body => {
  const preview = body.slice(0, 2_000);
  const fence = fenceLongerThanBackticksIn(preview);

  return (
    `⚠️ The result is too large to display (${(body.length / 1_000_000).toFixed(1)} MB). ` +
    `Showing the first 2,000 characters:\n\n${fence}text\n${preview}\n${fence}`
  );
};

const renderToolBody = (rawContent, contentType) => {
  const body = convertJsonToString(rawContent);

  if (body?.length > 1_000_000) return renderOversizedResultNotice(body);

  return contentType === 'json' ? formatJsonBlock(rawContent) : body;
};

const asIndexingReport = parsed => (parsed?.report ? normalizeIndexingReport(parsed) : null);

const renderFailedRunBody = rawContent => {
  const body = convertJsonToString(rawContent);

  try {
    const report = asIndexingReport(JSON.parse(body));

    return report ? formatIndexingReportText(report) : body;
  } catch {
    return body;
  }
};

// Find a message by id, or append a fresh loading placeholder so streaming events that arrive
// after a route hop (CreateIndex → RunIndex) still land in the UI. Without this, events whose
// StartTask fired against a now-unmounted chat context would be silently dropped.
const findOrCreateStreamingMessage = (history, message_id, task_id) => {
  let idx = history.findIndex(msg => msg.id === message_id);

  if (idx < 0) {
    history.push({
      id: message_id,
      role: ROLES.Assistant,
      content: '',
      isLoading: true,
      isStreaming: true,
      task_id,
      toolActions: [],
      created_at: new Date().getTime(),
      participant_id: 'system',
    });
    idx = history.length - 1;
  }

  return idx;
};

export const generateChatMessageBasedOnResponse = ({ message, chatHistory, onFinish }) => {
  const { message_id, type: socketMessageType, response_metadata } = message;
  const { task_id } = message.content instanceof Object ? message.content : {};

  const updatedHistory = [...chatHistory];

  switch (socketMessageType) {
    case SocketMessageType.StartTask: {
      // The run already has its message when its first frame arrived late (a refusal that beat it)
      if (updatedHistory.some(msg => msg.id === message_id)) return updatedHistory;

      const loadingMessage = {
        id: message_id,
        role: ROLES.Assistant,
        content: `🔄 Testing tool...`,
        isLoading: true,
        isStreaming: true,
        task_id,
        toolActions: [],
        created_at: new Date().getTime(),
        participant_id: 'system',
      };

      return [...updatedHistory, loadingMessage];
    }

    case SocketMessageType.AgentToolStart: {
      const msgIndex = findOrCreateStreamingMessage(updatedHistory, message_id, task_id);

      {
        const msg = updatedHistory[msgIndex];

        if (!msg.toolActions) msg.toolActions = [];

        // Check if tool action already exists to prevent duplicates
        const existingAction = msg.toolActions.find(t => t.id === response_metadata?.tool_run_id);

        if (!existingAction) {
          // Extract and merge metadata from both sources
          // response_metadata.metadata contains toolkit_name and other metadata
          // response_metadata.tool_meta.metadata can contain additional tool-specific metadata
          const mergedMetadata = {
            ...(response_metadata?.tool_meta || {}),
            ...(response_metadata?.metadata || {}),
            ...(response_metadata?.tool_meta?.metadata || {}),
          };

          // Extract toolkit_name from description if not in metadata
          if (!mergedMetadata.toolkit_name && response_metadata?.tool_meta?.description) {
            const desc = response_metadata.tool_meta.description;
            // Try pattern: "Toolkit: name" in description
            const descMatch = desc.match(/(?:^|\n)Toolkit:\s*([^\n]+)/);
            if (descMatch) {
              mergedMetadata.toolkit_name = descMatch[1].trim();
            }
          }

          msg.toolActions.push({
            name: response_metadata?.tool_name,
            id: response_metadata?.tool_run_id,
            status: ToolActionStatus.processing,
            toolInputs: response_metadata?.tool_inputs,
            toolMeta: mergedMetadata,
            created_at: response_metadata?.timestamp_start || message.created_at,
            type: 'tool',
          });
        }
      }
      return updatedHistory;
    }

    case SocketMessageType.AgentToolEnd: {
      const toolMsgIndex = findOrCreateStreamingMessage(updatedHistory, message_id, task_id);

      {
        const msg = updatedHistory[toolMsgIndex];
        const toolAction = msg.toolActions?.find(t => t.id === response_metadata?.tool_run_id);

        if (toolAction) {
          toolAction.status = ToolActionStatus.complete;
          toolAction.toolOutputs = response_metadata?.tool_output;
          toolAction.content = convertJsonToString(message?.content ?? '');
          toolAction.ended_at = response_metadata?.timestamp_finish || message.created_at;

          // Calculate execution time if available
          if (toolAction.created_at && toolAction.ended_at) {
            const startTime = new Date(toolAction.created_at).getTime();
            const endTime = new Date(toolAction.ended_at).getTime();
            toolAction.execution_time_seconds = (endTime - startTime) / 1000;
          }
        }

        if (response_metadata?.finish_reason === 'error') {
          msg.content = renderFailedRunBody(message?.content ?? '');
        }
      }

      return updatedHistory;
    }

    case SocketMessageType.AgentThinkingStepUpdate:
    case SocketMessageType.AgentThinkingStep:
    case SocketMessageType.AgentResponse:
    case SocketMessageType.Chunk:
    case SocketMessageType.AIMessageChunk: {
      const responseMsgIndex = findOrCreateStreamingMessage(updatedHistory, message_id, task_id);

      {
        const msg = updatedHistory[responseMsgIndex];
        msg.content = renderToolBody(
          message.content || response_metadata.message,
          response_metadata?.content_type,
        );
        msg.isLoading = false;

        if (response_metadata?.finish_reason) {
          msg.isStreaming = false;
          onFinish(finishedIndexRunState(msg.toolActions));
          notifyTaskComplete();
          msg.content = withToolExecutionSummary(msg);
        }
      }
      return updatedHistory;
    }

    case SocketMessageType.AgentToolError: {
      const errorMsgIndex = findOrCreateStreamingMessage(updatedHistory, message_id, task_id);

      {
        const msg = updatedHistory[errorMsgIndex];
        const toolAction = msg.toolActions?.find(t => t.id === response_metadata?.tool_run_id);
        if (toolAction) {
          toolAction.status = ToolActionStatus.error;
          toolAction.content = convertJsonToString(message?.content ?? '');
          toolAction.ended_at = message.created_at;
        }
        msg.isLoading = false;
        msg.isStreaming = false;

        onFinish(IndexStatuses.fail);
        notifyTaskError();
      }
      return updatedHistory;
    }

    case SocketMessageType.Error:
    case SocketMessageType.AgentException: {
      // Handle general errors
      notifyTaskError();
      const finalMsgIndex = updatedHistory.findIndex(msg => msg.id === message_id);

      if (finalMsgIndex >= 0) {
        const msg = updatedHistory[finalMsgIndex];
        msg.isLoading = false;
        msg.isStreaming = false;
        msg.exception = message.content;
        msg.continuationError = normalizeContinuationError(response_metadata?.continuation_error);
        // Without the scope the headline stays "🔄 Testing tool...", which reads as still
        // running, and the block goes unexplained until the page is reloaded
        msg.budgetErrorCode = response_metadata?.budget_error_code;
        // A run the worker refused for governance (C-1009) carries `{code, error}`: with no headline the
        // refusal card shows its text and code
        const refusal = parseRunRefusal(message.content, message_id);
        if (msg.budgetErrorCode || refusal) msg.content = '';

        onFinish(IndexStatuses.fail, refusal ? { refusal } : undefined);
      } else {
        // The worker can refuse before the first frame of the run (StartTask) is delivered: no message exists yet
        const refusal = parseRunRefusal(message.content, message_id);
        if (refusal) {
          onFinish(IndexStatuses.fail, { refusal });

          return [
            ...updatedHistory,
            { ...generateMockMessageTemplate('', 'toolkit'), id: message_id, exception: message.content },
          ];
        }

        // Add new error message if no existing message found
        const errorMessage = generateMockMessageTemplate(
          `❌ Error occurred during tool testing:\n\n**Error:** ${convertJsonToString(message.content)}`,
          'toolkit',
        );

        return [...updatedHistory, errorMessage];
      }

      return updatedHistory;
    }

    default:
      return updatedHistory;
  }
};

const deepMerge = (target, source) => {
  if (typeof target !== 'object' || target === null) return structuredClone(source);

  const output = structuredClone(target);

  for (const [key, value] of Object.entries(source)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      output[key] = deepMerge(output[key] ?? {}, value);
    } else {
      output[key] = value;
    }
  }

  return output;
};

export const adjustIndexDataSchema = (schema, adjustments = {}) => {
  if (!schema || typeof schema !== 'object' || !schema.properties) {
    // eslint-disable-next-line no-console
    console.warn('Invalid schema object provided:', schema);
    return schema;
  }

  const newSchema = structuredClone(schema);

  for (const [propName, updates] of Object.entries(adjustments)) {
    // Only adjust properties that exist in the original schema
    if (newSchema.properties[propName]) {
      const current = newSchema.properties[propName];
      newSchema.properties[propName] = deepMerge(current, updates);
    }
  }

  return newSchema;
};
