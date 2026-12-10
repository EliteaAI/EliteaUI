import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Box, Collapse, Tooltip, Typography, useTheme } from '@mui/material';

import { useSelectedChatModelContext } from '@/[fsd]/features/chat/lib/context/SelectedChatModelContext';
import {
  PERSONAL_CREDENTIAL_LABEL,
  getDiscoveryToolTitle,
  usesPersonalCredential,
} from '@/[fsd]/features/chat/lib/helpers/discoveryTools.helpers';
import { isUnappliedSkillLoad } from '@/[fsd]/features/chat/lib/helpers/mentionSkillTrace.helpers';
import { resolveModelChipLabel } from '@/[fsd]/features/chat/lib/helpers/modelChip.helpers';
import { DurationLabel } from '@/[fsd]/features/chat/ui/duration-label';
import { GovernanceReadinessCard, ProjectGovernanceHelpers } from '@/[fsd]/features/project-governance';
import { DurationHelpers } from '@/[fsd]/shared/lib/helpers';
import { useGetComponentWidth, useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import Markdown, { UntrustedMarkdownBoundary } from '@/[fsd]/shared/ui/markdown';
import { useLazyMessageTraceQuery } from '@/api';
import { useListModelsQuery } from '@/api/configurations';
import CodeIcon from '@/assets/code-icon.svg?react';
import { TOOL_ACTION_TYPES, ToolActionStatus } from '@/common/constants';
import { getToolInfoFromAction } from '@/common/toolActionUitls';
import { getToolIconByType } from '@/common/toolkitUtils';

import EliteAImage from '../EliteAImage';
import ModelIcon from '../Icons/ModelIcon';
import UserIcon from '../Icons/UserIcon';
import { StyledCircleProgress } from './StyledComponents';
import ToolModal from './ToolModal';

// Number of visible lines in streaming content window (collapsed/expanded).
// Collapsed shows a compact ~5-row preview; "Show more" expands it.
const STREAMING_WINDOW_LINES_COLLAPSED = 5;
const STREAMING_WINDOW_LINES_EXPANDED = 30;
// Approximate line height in pixels for calculating window height
const LINE_HEIGHT_PX = 20;

// Separate component for previous execution - thinking collapsed, content shown
const PreviousExecutionView = memo(({ execution, index, styles }) => {
  const [thinkingExpanded, setThinkingExpanded] = useState(false);

  const onToggleThinking = useCallback(() => {
    setThinkingExpanded(prev => !prev);
  }, []);

  return (
    <>
      {execution.thinking && execution.thinking.trim() && (
        <Box sx={styles.thinkingContainer}>
          <Box
            sx={styles.thinkingHeader}
            onClick={onToggleThinking}
          >
            <Typography
              variant="bodySmall"
              sx={styles.thinkingLabel}
            >
              Thinking {index + 1} (completed)
            </Typography>
            {thinkingExpanded ? (
              <ExpandLessIcon sx={styles.thinkingIcon} />
            ) : (
              <ExpandMoreIcon sx={styles.thinkingIcon} />
            )}
          </Box>
          <Collapse in={thinkingExpanded}>
            <Box sx={styles.thinkingContent}>
              <Typography
                variant="bodySmall"
                sx={styles.thinkingText}
              >
                {execution.thinking}
              </Typography>
            </Box>
          </Collapse>
        </Box>
      )}
      {execution.content && execution.content.trim() && (
        <Box sx={styles.previousResponseContent}>
          <Typography
            variant="bodyMedium"
            component="pre"
            sx={styles.previousResponseText}
          >
            {execution.content}
          </Typography>
        </Box>
      )}
    </>
  );
});

PreviousExecutionView.displayName = 'PreviousExecutionView';

const CODE_MODE_CHIP_HINT = 'Called from a Code Mode program (execute_code)';

const ActionView = memo(props => {
  const {
    action,
    showProgress = false,
    tools,
    onlyShowToolkit = false,
    width = '100%',
    onAuth,
    isStreaming = false,
  } = props;
  const [openModalView, setOpenModalView] = useState(false);
  const [thinkingExpanded, setThinkingExpanded] = useState(true);
  const [streamingWindowExpanded, setStreamingWindowExpanded] = useState(false);
  const [autoScrollEnabled, setAutoScrollEnabled] = useState(true);
  // Heavy fields for a reloaded pin (TS-4) are fetched lazily on expand; live pins already carry them.
  const [fetchedDetail, setFetchedDetail] = useState(null);
  const streamingContentRef = useRef(null);

  // Auto-scroll to bottom when streaming content updates (if enabled)
  useEffect(() => {
    if (isStreaming && autoScrollEnabled && streamingContentRef.current) {
      streamingContentRef.current.scrollTop = streamingContentRef.current.scrollHeight;
    }
  }, [isStreaming, autoScrollEnabled, action.content, action.originalContent]);

  // Reset window and auto-scroll settings when streaming ends
  useEffect(() => {
    if (!isStreaming) {
      setStreamingWindowExpanded(false);
      setAutoScrollEnabled(true);
    }
  }, [isStreaming]);

  // Calculate window height based on expanded state
  const streamingWindowLines = streamingWindowExpanded
    ? STREAMING_WINDOW_LINES_EXPANDED
    : STREAMING_WINDOW_LINES_COLLAPSED;

  const theme = useTheme();
  const { componentRef, componentWidth } = useGetComponentWidth();
  const { toolName, toolkitName, toolkitType, toolContent, message, iconMeta, thinking, originalToolName } =
    getToolInfoFromAction(action, tools);

  // Resolve human-readable display name for LLM chips.
  // toolkitName for model chips is the raw model key (e.g. "gpt-4o"); look up the display_name.
  const projectId = useSelectedProjectId();
  const [getMessageTrace, { isFetching: isFetchingDetail }] = useLazyMessageTraceQuery();
  const { data: { items: modelsList = [] } = {} } = useListModelsQuery(
    { projectId, include_shared: true },
    { skip: toolkitType !== 'model' || !projectId },
  );
  const selectedChatModel = useSelectedChatModelContext();
  const resolvedToolkitName = useMemo(
    () =>
      toolkitType === 'model'
        ? resolveModelChipLabel(toolkitName, modelsList, selectedChatModel)
        : toolkitName || '',
    [toolkitType, toolkitName, modelsList, selectedChatModel],
  );

  const styles = actionViewStyles();
  // #7580: calls a Code Mode program made through execute_code
  const isViaCodeMode = Boolean(action?.toolMeta?.via_code_mode);

  const needAuthAction = useMemo(
    () => action.status === ToolActionStatus.actionRequired && !!action?.toolMeta?.server_url,
    [action.status, action?.toolMeta?.server_url],
  );

  // Not memoized: socket handlers mutate the action in place.
  const durationMs = showProgress ? null : DurationHelpers.getSettledActionDurationMs(action);

  // Check if this is a named LLM action (pipeline node like Start, Chat) vs generic "Thinking step"
  const isNamedLlmAction = useMemo(
    () => action.type === TOOL_ACTION_TYPES.Llm && action.name && action.name !== 'Thinking step',
    [action.type, action.name],
  );

  // Check by type only - streaming uses actual tool names, history uses constants
  // During streaming: show inline content for named LLM actions (user sees content as it comes)
  // After streaming (history): hide inline content for named LLM actions (use modal instead)
  // SwarmChild type always shows inline content (sub-agent responses)
  const showInlineContent = useMemo(
    () =>
      (action.type === TOOL_ACTION_TYPES.SwarmChild && toolContent) ||
      ((action.type === TOOL_ACTION_TYPES.Llm || action.type === TOOL_ACTION_TYPES.Toolkit) &&
        !onlyShowToolkit &&
        toolContent &&
        (isStreaming || !isNamedLlmAction)),
    [action.type, onlyShowToolkit, toolContent, isNamedLlmAction, isStreaming],
  );

  // Hide header (badge + label) only for generic "Thinking step" that has content - just show the text
  // Named LLM actions (pipeline nodes) should always show the header/chip
  const showHeader = useMemo(
    () => !(action.type === TOOL_ACTION_TYPES.Llm && toolContent && !showProgress && !isNamedLlmAction),
    [action.type, toolContent, showProgress, isNamedLlmAction],
  );

  const showMessage = useMemo(
    () => !onlyShowToolkit && action.type === TOOL_ACTION_TYPES.Tool && message,
    [onlyShowToolkit, action.type, message],
  );

  // Show inline thinking for LLM actions when thinking content is available
  const showInlineThinking = useMemo(
    () => !onlyShowToolkit && action.type === TOOL_ACTION_TYPES.Llm && thinking,
    [onlyShowToolkit, action.type, thinking],
  );

  // Previous executions from merged same-name actions (for streaming)
  const previousExecutions = useMemo(() => action.previousExecutions || [], [action.previousExecutions]);

  const isUnappliedSkill = isUnappliedSkillLoad(action);

  const loadedSkillName = useMemo(() => {
    if (action?.toolMeta?.toolkit_name !== 'skills' || isUnappliedSkill) return null;
    let inputs = action?.toolInputs;
    if (typeof inputs === 'string') {
      try {
        inputs = JSON.parse(inputs);
      } catch {
        inputs = null;
      }
    }
    if (typeof inputs?.skill === 'string' && inputs.skill.trim()) return inputs.skill.trim();
    // Reloaded trace rows carry no tool_inputs; the indexer stamps the served
    // skill's name onto tool_meta so the chip keeps its identity after reload.
    const stamped = action?.toolMeta?.loaded_skill;
    return typeof stamped === 'string' && stamped.trim() ? stamped.trim() : null;
  }, [action?.toolMeta?.toolkit_name, action?.toolMeta?.loaded_skill, action?.toolInputs, isUnappliedSkill]);

  // Helper to build title with tool name appended when relevant
  const buildTitle = useCallback(
    (separator, includeToolNameCheck = false) => {
      if (loadedSkillName) {
        return `Skill${separator}${loadedSkillName}`;
      }

      const discoveryToolTitle = getDiscoveryToolTitle(
        {
          type: action.type,
          name: action.name,
          original_name: action.original_name,
          toolMeta: {
            display_name: action.toolMeta?.display_name,
            toolkit_name: action.toolMeta?.toolkit_name,
            discovered_ref: action.toolMeta?.discovered_ref,
          },
        },
        separator,
      );
      if (discoveryToolTitle) return discoveryToolTitle;

      let title = resolvedToolkitName || '';

      // Determine if tool name should be appended
      const isDifferentName =
        toolName && toolName !== resolvedToolkitName && toolName !== title.replace(/\s/g, '');
      const isOriginalNameFromTools =
        action.parent_agent_name || (originalToolName && originalToolName !== resolvedToolkitName);
      const shouldInclude = includeToolNameCheck
        ? isDifferentName && !onlyShowToolkit && action.type !== TOOL_ACTION_TYPES.Llm
        : isDifferentName;
      if (shouldInclude) {
        title += `${separator}${toolName}${isOriginalNameFromTools ? ` (${action.parent_agent_name || originalToolName})` : ''}`;
      } else {
        title += `${isOriginalNameFromTools ? ` (${action.parent_agent_name || originalToolName})` : ''}`;
      }

      return title;
    },
    [
      loadedSkillName,
      resolvedToolkitName,
      toolName,
      action.type,
      action.name,
      action.original_name,
      action.toolMeta?.display_name,
      action.toolMeta?.toolkit_name,
      action.toolMeta?.discovered_ref,
      action.parent_agent_name,
      originalToolName,
      onlyShowToolkit,
    ],
  );

  // Badge title uses ": " separator and respects onlyShowToolkit mode
  const displayTitle = useMemo(() => buildTitle(': ', true), [buildTitle]);

  // Modal title uses " - " separator and always shows tool name if different
  const modalTitle = useMemo(() => buildTitle(' - ', true), [buildTitle]);

  const modalInput = useMemo(() => {
    // Reloaded pins carry no inputs until fetched (TS-4); prefer the fetched detail.
    const inputs = fetchedDetail?.tool_inputs ?? action.toolInputs;
    if (typeof inputs === 'string') return inputs;
    if (typeof inputs === 'object') return JSON.stringify(inputs, null, 2);
    return inputs || '';
  }, [fetchedDetail, action.toolInputs]);

  const modalOutput = useMemo(() => {
    const outputData =
      fetchedDetail?.tool_output ||
      fetchedDetail?.text ||
      action.toolOutputs ||
      action.content ||
      action.originalContent;
    let result = '';
    if (typeof outputData === 'string') result = outputData;
    else if (typeof outputData === 'object') result = JSON.stringify(outputData, null, 2);
    else result = outputData || '';

    // Prepend thinking/reasoning if available (live action, or fetched for a reloaded pin).
    const thinkingText = thinking || fetchedDetail?.thinking;
    if (thinkingText) {
      result = `**💭 Thinking:**\n\n${thinkingText}\n\n---\n\n**📝 Response:**\n\n${result}`;
    }
    return result;
  }, [fetchedDetail, action.toolOutputs, action.content, action.originalContent, thinking]);

  // A reloaded action carries no tool output until its trace detail is fetched (as ``modalOutput`` reads it)
  const governedCreation = useMemo(
    () =>
      ProjectGovernanceHelpers.governanceRequestOf(
        fetchedDetail?.tool_output || action.toolOutputs || action.content,
      ),
    [fetchedDetail?.tool_output, action.toolOutputs, action.content],
  );

  const contentBoxWidth = useMemo(
    () => (componentWidth ? `${componentWidth - 24}px` : '100%'),
    [componentWidth],
  );

  const onClickToolkit = useCallback(() => {
    setOpenModalView(true);
    // A reloaded pin (TS-4) carries a traceStepId but no heavy content — fetch it on first expand.
    // Live pins have no traceStepId (or already carry content), so they never fetch.
    const needsFetch =
      action.traceStepId && !fetchedDetail && !action.toolInputs && !action.toolOutputs && !action.content;
    if (needsFetch) {
      getMessageTrace({
        projectId,
        stepId: action.traceStepId,
        messageGroupId: action.traceMessageGroupId,
      }).then(r => {
        if (r.data) setFetchedDetail(r.data);
      });
    }
  }, [
    action.traceStepId,
    action.traceMessageGroupId,
    action.toolInputs,
    action.toolOutputs,
    action.content,
    fetchedDetail,
    getMessageTrace,
    projectId,
  ]);

  const onCloseModalView = useCallback(() => {
    setOpenModalView(false);
  }, []);

  const onToggleThinking = useCallback(() => {
    setThinkingExpanded(prev => !prev);
  }, []);

  const onToggleStreamingWindow = useCallback(() => {
    setStreamingWindowExpanded(prev => !prev);
  }, []);

  const onToggleAutoScroll = useCallback(() => {
    setAutoScrollEnabled(prev => !prev);
  }, []);

  const renderIcon = useCallback(() => {
    if (iconMeta?.url && (toolkitType === 'application' || toolkitType === 'pipeline' || loadedSkillName)) {
      return (
        <EliteAImage
          style={styles.imageStyle}
          image={iconMeta}
        />
      );
    }
    if (toolkitType !== 'model') {
      return getToolIconByType(toolkitType, theme, { internalToolkitName: action?.toolMeta?.toolkit_name });
    }
    return <ModelIcon style={styles.modelIconStyle} />;
  }, [
    iconMeta,
    toolkitType,
    loadedSkillName,
    theme,
    action?.toolMeta?.toolkit_name,
    styles.imageStyle,
    styles.modelIconStyle,
  ]);

  // A mid-turn interjection is the user's own words, not agent activity. Render it as a
  // chip sized like its neighbours — injected text can run to a few thousand characters,
  // which inline would stretch the wrap row and squeeze the surrounding pins — and put
  // the full text in the same click-through modal the other pins use.
  if (action.type === TOOL_ACTION_TYPES.MidturnInjection) {
    const injectedText = action.content || action.toolOutputs || '';
    return (
      <>
        <Box sx={styles.container(width)}>
          <Box sx={styles.header}>
            <Tooltip
              title={injectedText}
              placement="top"
            >
              <Box
                sx={styles.injectionBadge}
                onClick={() => setOpenModalView(true)}
                data-testid="midturn-injection-pin"
              >
                <Box sx={styles.iconContainer}>
                  <UserIcon sx={styles.injectionIconStyle} />
                </Box>
                <Typography
                  variant="bodySmall2"
                  color="text.secondary"
                  sx={styles.toolkitName}
                >
                  You interjected: {injectedText}
                </Typography>
              </Box>
            </Tooltip>
          </Box>
        </Box>
        {/* The text is the modal's INPUT: an interjection is something the user fed the
            run, not something the run produced. */}
        <ToolModal
          open={openModalView}
          onClose={onCloseModalView}
          toolData={action}
          title="You interjected"
          input={injectedText}
        />
      </>
    );
  }

  return (
    <>
      <Box sx={styles.container(width)}>
        {showHeader && (
          <Box sx={styles.header}>
            <Tooltip
              title={isViaCodeMode ? CODE_MODE_CHIP_HINT : ''}
              placement="top"
            >
              <Box
                sx={[styles.toolkitBadge, isViaCodeMode && styles.codeModeBadge]}
                onClick={onClickToolkit}
                data-testid={toolkitType === 'model' ? 'chat-answer-model-chip' : 'chat-answer-tool-chip'}
                data-via-code-mode={isViaCodeMode || undefined}
              >
                <Box sx={styles.iconContainer}>
                  {showProgress ? (
                    <StyledCircleProgress
                      size={14}
                      sx={styles.progress}
                    />
                  ) : (
                    renderIcon()
                  )}
                </Box>
                <Typography
                  variant="bodySmall2"
                  color="text.secondary"
                  sx={styles.toolkitName}
                >
                  {displayTitle}
                </Typography>
                <DurationLabel
                  durationMs={durationMs}
                  includesApprovalWait={durationMs != null && DurationHelpers.includesApprovalWait(action)}
                  testId="chat-answer-chip-duration"
                />
                {usesPersonalCredential(action) && (
                  <Typography
                    variant="bodySmall2"
                    sx={styles.personalCredentialLabel}
                    data-testid="chat-answer-chip-personal-credential"
                  >
                    {PERSONAL_CREDENTIAL_LABEL}
                  </Typography>
                )}
                {isViaCodeMode && (
                  <Box
                    component={CodeIcon}
                    sx={styles.codeModeIcon}
                    data-testid="chat-answer-chip-code-mode"
                  />
                )}
              </Box>
            </Tooltip>
            {needAuthAction && onAuth && (
              <Button.BaseBtn
                variant={BUTTON_VARIANTS.elitea}
                color={BUTTON_COLORS.secondary}
                onClick={onAuth}
                sx={styles.authButton}
              >
                Authorize
              </Button.BaseBtn>
            )}
          </Box>
        )}

        {/* (#7269) what the run created through the Elitea MCP and requested for you: its status */}
        {governedCreation?.entities.map(entity => (
          <Fragment key={`${entity.entityKind}:${entity.entityId}`}>
            {entity.refused && (
              <Typography
                variant="bodySmall"
                color="text.secondary"
                data-testid="chat-governance-auto-request-refused"
              >
                {ProjectGovernanceHelpers.autoRequestRefusedText(entity.refused)}
              </Typography>
            )}
            <GovernanceReadinessCard
              entityKind={entity.entityKind}
              entityId={entity.entityId}
              testId="chat-governance-readiness"
            />
          </Fragment>
        ))}
        {governedCreation?.versionsMore > 0 && (
          <Typography
            variant="bodySmall"
            color="text.secondary"
            data-testid="chat-governance-versions-more"
          >
            {ProjectGovernanceHelpers.versionsMoreText(governedCreation.versionsMore)}
          </Typography>
        )}

        {/* Previous executions from merged same-name actions - thinking collapsed, content shown */}
        {previousExecutions.map((execution, idx) => (
          <PreviousExecutionView
            key={`prev-exec-${idx}`}
            execution={execution}
            index={idx}
            styles={styles}
          />
        ))}

        {showInlineThinking && (
          <Box sx={styles.thinkingContainer}>
            <Box
              sx={styles.thinkingHeader}
              onClick={onToggleThinking}
            >
              <Typography
                variant="bodySmall"
                sx={styles.thinkingLabel}
              >
                {previousExecutions.length > 0 ? `Thinking ${previousExecutions.length + 1}` : 'Thinking'}
              </Typography>
              {thinkingExpanded ? (
                <ExpandLessIcon sx={styles.thinkingIcon} />
              ) : (
                <ExpandMoreIcon sx={styles.thinkingIcon} />
              )}
            </Box>
            <Collapse in={thinkingExpanded}>
              <Box sx={styles.thinkingContent}>
                <Typography
                  variant="bodySmall"
                  sx={styles.thinkingText}
                >
                  {thinking}
                </Typography>
              </Box>
            </Collapse>
          </Box>
        )}

        {showMessage && (
          <Box sx={styles.messageContainer}>
            <Box sx={styles.messageContent(contentBoxWidth)}>
              {action.markdown ? (
                <Markdown renderHtml={action.renderHtml || false}>{message}</Markdown>
              ) : (
                <Typography
                  variant="bodyMedium"
                  sx={styles.messageText}
                >
                  {message || ''}
                </Typography>
              )}
            </Box>
          </Box>
        )}

        {showInlineContent && (
          <Box
            ref={componentRef}
            sx={styles.contentContainer}
          >
            <Box
              ref={streamingContentRef}
              sx={styles.contentBox(contentBoxWidth, isStreaming, streamingWindowLines)}
            >
              {action.markdown ? (
                <UntrustedMarkdownBoundary>
                  <Markdown renderHtml={action.renderHtml || false}>{toolContent}</Markdown>
                </UntrustedMarkdownBoundary>
              ) : (
                <Typography
                  variant="bodyMedium"
                  sx={styles.contentText}
                >
                  {toolContent || ''}
                </Typography>
              )}
            </Box>
            {isStreaming && (
              <Box sx={styles.streamingControlsContainer}>
                <Typography
                  data-testid="chat-answer-pause-scroll-toggle"
                  onClick={onToggleAutoScroll}
                  variant="bodySmall"
                  sx={styles.streamingToggleButton}
                >
                  {autoScrollEnabled ? 'Pause scroll' : 'Resume scroll'}
                </Typography>
                <Typography
                  onClick={onToggleStreamingWindow}
                  variant="bodySmall"
                  sx={styles.streamingToggleButton}
                >
                  {streamingWindowExpanded ? 'Show less' : 'Show more'}
                </Typography>
              </Box>
            )}
          </Box>
        )}
      </Box>
      <ToolModal
        open={openModalView}
        onClose={onCloseModalView}
        toolData={action}
        title={modalTitle}
        input={modalInput}
        output={modalOutput}
        isLoading={isFetchingDetail}
      />
    </>
  );
});

ActionView.displayName = 'ActionView';

/** @type {MuiSx} */
const actionViewStyles = () => ({
  container: width => ({
    width,
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  }),
  injectionBadge: ({ palette }) => ({
    height: '1.75rem',
    // Injected text is only capped at a few KB, so the chip must not size to its
    // content: without this it stretches the flex-wrap row and squeezes its neighbours.
    maxWidth: '22rem',
    display: 'flex',
    padding: '0.125rem 0.75rem',
    gap: '0.5rem',
    borderRadius: '0.5rem',
    border: `0.0625rem dashed ${palette.border.lines}`,
    alignItems: 'center',
    cursor: 'pointer',
    fontStyle: 'italic',
    '&:hover': {
      background: palette.background.interactiveItem.hover,
    },
  }),
  injectionIconStyle: {
    width: '0.875rem',
    height: '0.875rem',
  },
  header: {
    width: '100%',
    height: 'auto',
    display: 'flex',
    gap: '0.75rem',
    alignItems: 'center',
    overflowX: 'auto',
  },
  toolkitBadge: ({ palette }) => ({
    height: '1.75rem',
    display: 'flex',
    padding: '0.125rem 0.75rem',
    gap: '0.5rem',
    borderRadius: '0.5rem',
    border: `0.0625rem solid ${palette.border.lines}`,
    alignItems: 'center',
    cursor: 'pointer',
    '&:hover': {
      background: palette.background.interactiveItem.hover,
    },
  }),
  codeModeBadge: {
    borderStyle: 'dashed',
    opacity: 0.85,
  },
  personalCredentialLabel: ({ palette }) => ({
    flexShrink: 0,
    color: palette.text.secondary,
    fontStyle: 'italic',
  }),
  codeModeIcon: ({ palette }) => ({
    width: '0.75rem',
    height: '0.75rem',
    flexShrink: 0,
    color: palette.icon.default,
  }),
  iconContainer: ({ palette }) => ({
    width: '1rem',
    height: '1rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    color: palette.icon.default,
    '& svg': {
      fill: `${palette.icon.default} !important`,
    },
  }),
  modelIconStyle: {
    fontSize: '1rem',
  },
  imageStyle: { width: 16, height: 16, borderRadius: '50%', overflow: 'hidden' },
  toolkitName: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  progressContainer: {
    width: '1rem',
    height: '1rem',
    marginRight: '0.75rem',
  },
  authButton: {
    minWidth: '5.625rem',
  },
  progress: ({ palette }) => ({
    color: palette.text.info,
    minWidth: '14px',
    minHeight: '14px',
    flexShrink: 0,
  }),
  thinkingContainer: ({ palette }) => ({
    borderRadius: '0.5rem',
    border: `1px solid ${palette.border.lines}`,
    backgroundColor: palette.background.default.secondary,
    overflow: 'hidden',
  }),
  thinkingHeader: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0.5rem 0.75rem',
    cursor: 'pointer',
    backgroundColor: palette.background.default.secondary,
    '&:hover': {
      backgroundColor: palette.background.interactiveItem.hover,
    },
  }),
  thinkingLabel: ({ palette }) => ({
    color: palette.text.secondary,
    fontStyle: 'italic',
  }),
  thinkingIcon: ({ palette }) => ({
    fontSize: '1rem',
    color: palette.text.secondary,
  }),
  thinkingContent: ({ palette }) => ({
    padding: '0.5rem 0.75rem',
    borderTop: `1px solid ${palette.border.lines}`,
    color: palette.text.secondary,
    fontStyle: 'italic',
    '& p': {
      margin: 0,
    },
  }),
  thinkingText: {
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    margin: 0,
    fontFamily: 'inherit',
  },
  previousResponseContent: {
    padding: '0.5rem 0',
  },
  previousResponseText: {
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    margin: 0,
    fontFamily: 'inherit',
  },
  messageContainer: {
    borderRadius: '0.5rem',
    padding: '0rem 0.5rem',
  },
  messageContent: contentBoxWidth => ({
    overflowWrap: 'break-word',
    whiteSpace: 'pre-wrap',
    width: contentBoxWidth,
    overflow: 'scroll',
  }),
  messageText: ({ palette }) => ({
    color: palette.text.metrics,
  }),
  contentContainer: {
    borderRadius: '0.5rem',
    padding: '0rem 0.5rem',
  },
  contentBox: (contentBoxWidth, isStreaming, windowLines) => ({
    overflowWrap: 'break-word',
    whiteSpace: 'pre-wrap',
    width: contentBoxWidth,
    // During streaming: fixed height window with auto-scroll
    // After streaming: show full content without height limit
    ...(isStreaming
      ? {
          maxHeight: `${windowLines * LINE_HEIGHT_PX}px`,
          overflowY: 'auto',
          overflowX: 'hidden',
          // Smooth scrolling for better UX
          scrollBehavior: 'smooth',
        }
      : {
          overflow: 'visible',
        }),
  }),
  streamingControlsContainer: {
    marginTop: '0.5rem',
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '1rem',
  },
  streamingToggleButton: ({ palette }) => ({
    color: palette.text.showMore,
    cursor: 'pointer',
    '&:hover': {
      textDecoration: 'underline',
    },
  }),
  contentText: ({ palette }) => ({
    color: palette.text.metrics,
  }),
});

export default ActionView;
