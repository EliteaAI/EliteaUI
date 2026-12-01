// The agent's side card of the Discover list, in place of the team's centred AgentModal (src/[fsd]/features/agent-hub/
// ui/AgentModal.jsx). It sits next to the list and pushes it
// narrower; the filter column steps aside while it is open. Kept from AgentModal as on dev: the details request when
// it opens, Start Chat (the same setSelectedAgentInfo and navigation to a new chat), the chat starters, Export and
// Share (⋯), Fork (now «Copy to my project»), ✕ and Esc to close, Enter = Start Chat, the tour target on Start Chat.
// New in the card: the rating by the bookmark, the model under the name, the greeting as a bubble, «Works with»,
// «Calls N other agents», Similar agents, Instructions and Versions as folds.
import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import { Box, Typography } from '@mui/material';

import { AgentHubConstants } from '@/[fsd]/features/agent-hub/lib/constants';
import { useForkAgentHub } from '@/[fsd]/features/agent-hub/lib/hooks';
import AgentConversationStarters from '@/[fsd]/features/agent-hub/ui/AgentConversationStarters';
import { ELITEA_CATALOG_TOUR_TARGET_IDS } from '@/[fsd]/features/interactive-tours';
import { AccordionConstants } from '@/[fsd]/shared/lib/constants';
import { Accordion, Button } from '@/[fsd]/shared/ui';
import { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import { EntityIcon } from '@/[fsd]/shared/ui/icon';
import Markdown from '@/[fsd]/shared/ui/markdown';
import { useLazyPublicApplicationDetailsQuery } from '@/api';
import { ChatParticipantType, PUBLIC_PROJECT_ID, ViewMode } from '@/common/constants';
import ApplicationsIcon from '@/components/Icons/ApplicationsIcon';
import CloseIcon from '@/components/Icons/CloseIcon';
import ToolIcon from '@/components/Icons/ToolIcon';
import RouteDefinitions, { getBasename } from '@/routes';
import { actions } from '@/slices/chat';

import ConceptAgentMenu from './ConceptAgentMenu';
import ConceptAgentNote from './ConceptAgentNote';
import ConceptFavoriteButton from './ConceptFavoriteButton';
import ConceptRatingButton from './ConceptRatingButton';
import ConceptSimilarAgent from './ConceptSimilarAgent';
import ConceptWelcomeBubble from './ConceptWelcomeBubble';
import { formatDate } from './discover.helpers';

const APPLICATION_TOOL = 'application';

const ConceptAgentPanel = memo(props => {
  const { agent, similar = [], myRating, onRate, onSelect, onClose } = props;
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const openWizard = useSelector(state => state.importWizard?.openWizard);
  const [agentDetails, setAgentDetails] = useState(null);
  const [getPublicApplicationDetail, { isFetching }] = useLazyPublicApplicationDetailsQuery();
  const { doFork, isForking } = useForkAgentHub(PUBLIC_PROJECT_ID);
  const styles = conceptAgentPanelStyles();

  const details = agentDetails?.id === agent.id ? agentDetails : null;
  const versionDetails = details?.version_details;
  const versionId = versionDetails?.id;
  const welcome = versionDetails?.welcome_message?.trim() || '';
  const subagents = (versionDetails?.tools || []).filter(tool => tool.type === APPLICATION_TOOL);
  const works = agent.works_with || [];
  const link = useMemo(() => {
    const pathPrefix = getBasename() || '';
    return `${window.location.protocol}//${window.location.host}${pathPrefix}${RouteDefinitions.AgentsDiscover}?${AgentHubConstants.AGENT_ID}=${agent.id}`;
  }, [agent.id]);

  // The details of the open agent, as AgentModal asks for them when it opens
  useEffect(() => {
    let isCurrent = true;
    getPublicApplicationDetail({ projectId: PUBLIC_PROJECT_ID, applicationId: agent.id }).then(result => {
      if (isCurrent) setAgentDetails(result?.data || null);
    });
    return () => {
      isCurrent = false;
    };
  }, [agent.id, getPublicApplicationDetail]);

  // AgentModal › onStartConversation, as on dev
  const onStartConversation = useCallback(
    starter => {
      if (!details) return;
      dispatch(
        actions.setSelectedAgentInfo({
          agent: {
            participantType: ChatParticipantType.Applications,
            ...agent,
            ...details,
            project_id: PUBLIC_PROJECT_ID,
            entity_name: ChatParticipantType.Agents,
            entity_meta: { id: agent.id, project_id: PUBLIC_PROJECT_ID },
            entity_settings: {
              agent_type: versionDetails.agent_type,
              llm_settings: versionDetails.llm_settings,
              variables: versionDetails.variables,
              version_id: versionDetails.id,
            },
            meta: { name: details.name, mcp: details.meta?.mcp },
            originalLatestVersionId: versionDetails?.id,
          },
          starter,
        }),
      );
      setTimeout(() => {
        navigate(
          { pathname: RouteDefinitions.Chat, search: 'create=1' },
          {
            replace: false,
            state: {
              routeStack: [{ breadCrumb: 'Chat', viewMode: ViewMode.Owner, pagePath: RouteDefinitions.Chat }],
            },
          },
        );
      }, 0);
    },
    [agent, details, dispatch, navigate, versionDetails],
  );

  const onStartChat = useCallback(() => onStartConversation(), [onStartConversation]);

  const onFork = useCallback(() => {
    doFork({ agentId: agent.id, versionId, agentName: agent.name });
  }, [agent.id, agent.name, doFork, versionId]);

  // Esc closes, Enter starts the chat (AgentModal › handleKeyDown), unless a field, button or link has the focus
  useEffect(() => {
    const onKeyDown = event => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape' && !document.querySelector('.MuiPopover-root, .MuiMenu-root')) {
        onClose();
        return;
      }
      if (
        event.key === 'Enter' &&
        !event.target.closest?.('input, textarea, select, button, a, [role="button"], [contenteditable]')
      ) {
        event.preventDefault();
        onStartChat();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onStartChat]);

  const folds = [
    {
      title: 'Instructions',
      testId: 'concept-discover-fold-instructions',
      defaultExpanded: false,
      content: (
        <Box sx={styles.instructions}>
          {/* as dev's «Show instructions» (StyledShowContextModal: <Markdown>{context}</Markdown>) */}
          {versionDetails?.instructions ? <Markdown>{versionDetails.instructions}</Markdown> : '—'}
        </Box>
      ),
    },
    {
      title: 'Versions',
      testId: 'concept-discover-fold-versions',
      defaultExpanded: false,
      content: (details?.versions || []).map(version => (
        <Box
          key={version.id}
          sx={styles.versionRow}
        >
          <Typography variant="bodySmall">{version.name}</Typography>
          <Typography
            variant="bodySmall"
            sx={styles.foldHint}
          >
            {formatDate(version.created_at)}
          </Typography>
        </Box>
      )),
    },
  ];

  return (
    <Box
      component="aside"
      aria-label={agent.name}
      sx={styles.panel}
      data-testid="concept-discover-panel"
    >
      <Box sx={styles.top}>
        <ConceptRatingButton
          agent={agent}
          mine={myRating}
          onRate={onRate}
        />
        <ConceptFavoriteButton
          agent={agent}
          testId="catalog-agent-modal-like-button"
        />
        <ConceptAgentMenu
          agentId={agent.id}
          agentName={agent.name}
          versionId={versionId}
          link={link}
        />
        <Button.BaseBtn
          data-testid="catalog-agent-modal-close-button"
          variant={BUTTON_VARIANTS.tertiary}
          aria-label="close"
          onClick={onClose}
          startIcon={<CloseIcon />}
        />
      </Box>
      <Box
        sx={styles.body}
        data-testid="concept-discover-panel-body"
      >
        <Box sx={styles.head}>
          <EntityIcon
            icon={agent.icon_meta}
            entityType={ChatParticipantType.Applications}
            projectId={PUBLIC_PROJECT_ID}
            editable={false}
          />
          <Box sx={styles.headText}>
            <Typography
              component="div"
              variant="headingMedium"
              sx={styles.name}
              data-testid="catalog-agent-modal-agent-name"
            >
              {agent.name}
            </Typography>
            <Typography
              component="div"
              variant="bodySmall"
              sx={styles.model}
              data-testid="concept-discover-model"
            >
              {versionDetails?.llm_settings?.model_name || (isFetching ? ' ' : '')}
            </Typography>
          </Box>
        </Box>
        {welcome ? (
          <ConceptWelcomeBubble text={welcome} />
        ) : (
          <Typography
            variant="bodySmall2"
            sx={styles.description}
            data-testid="catalog-agent-modal-description"
          >
            {agent.description || 'No description available.'}
          </Typography>
        )}
        <Box sx={styles.actions}>
          <Button.BaseBtn
            data-tour={ELITEA_CATALOG_TOUR_TARGET_IDS.primaryActionButton}
            data-testid="concept-discover-start-chat"
            variant={BUTTON_VARIANTS.elitea}
            color={BUTTON_COLORS.primary}
            disabled={!details}
            onClick={onStartChat}
            sx={styles.startChat}
          >
            Start Chat
          </Button.BaseBtn>
          <Button.BaseBtn
            data-testid="concept-discover-copy"
            variant={BUTTON_VARIANTS.elitea}
            color={BUTTON_COLORS.secondary}
            disabled={!details || isForking || openWizard}
            onClick={onFork}
          >
            Copy to my project
          </Button.BaseBtn>
        </Box>
        {works.length > 0 && (
          <ConceptAgentNote
            icon={ToolIcon}
            testId="concept-discover-works-note"
          >
            Works with <b>{works.join(', ')}</b>. Connect {works.length > 1 ? 'them' : 'it'} in your project,
            or paste the content into the chat.
          </ConceptAgentNote>
        )}
        {subagents.length > 0 && (
          <ConceptAgentNote
            icon={ApplicationsIcon}
            testId="concept-discover-calls-note"
          >
            Calls {subagents.length} other agent{subagents.length > 1 ? 's' : ''}:{' '}
            {subagents.map(tool => tool.name).join(', ')}.
          </ConceptAgentNote>
        )}
        <AgentConversationStarters
          conversation_starters={versionDetails?.conversation_starters || []}
          onSelectStarter={onStartConversation}
          testId="catalog-agent-modal-chat-starters-section"
        />
        {similar.length > 0 && (
          <Box sx={styles.stack}>
            <Typography
              variant="subtitle"
              sx={styles.stackTitle}
            >
              SIMILAR AGENTS
            </Typography>
            {similar.map(other => (
              <ConceptSimilarAgent
                key={other.id}
                agent={other}
                onSelect={onSelect}
              />
            ))}
          </Box>
        )}
        <Accordion.BasicAccordion
          key={agent.id}
          items={folds}
          showMode={AccordionConstants.AccordionShowMode.RightMode}
          defaultExpanded={false}
          style={styles.folds}
          accordionSX={styles.fold}
        />
      </Box>
    </Box>
  );
});

ConceptAgentPanel.displayName = 'ConceptAgentPanel';

/** @type {MuiSx} */
const conceptAgentPanelStyles = () => ({
  // As wide as the prototype's card (clamp 400–560 px by the window); the agent modal's ground
  panel: ({ palette }) => ({
    width: 'clamp(25rem, 38vw, 35rem)',
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    backgroundColor: palette.background.default.secondary,
    borderLeft: `0.0625rem solid ${palette.border.lines}`,
    borderTop: `0.0625rem solid ${palette.border.lines}`,
    borderTopLeftRadius: '0.75rem',
  }),
  top: {
    display: 'flex',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.875rem 1rem 0',
  },
  body: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    padding: '0.25rem 1.75rem 1.75rem',
    display: 'flex',
    flexDirection: 'column',
    // one gap between every section of the card, so the sections breathe
    gap: '1.5rem',
  },
  head: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.875rem',
  },
  headText: {
    flex: 1,
    minWidth: 0,
  },
  name: ({ palette }) => ({
    color: palette.text.secondary,
  }),
  model: ({ palette }) => ({
    color: palette.text.primary,
    minHeight: '1rem',
  }),
  description: ({ palette }) => ({
    color: palette.text.primary,
  }),
  actions: {
    display: 'flex',
    gap: '0.625rem',
  },
  startChat: {
    flex: 1,
  },
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  stackTitle: ({ palette }) => ({
    color: palette.text.tertiary,
  }),
  // the folds lie on the card's ground: MUI's Accordion paints its own paper colour otherwise
  // the fold's row without the 40 px min height: the gap above «Instructions» is the card's section gap, not 12 px more
  fold: {
    backgroundColor: 'transparent',
    backgroundImage: 'none',
    // the same selector as StyledAccordion's 2.5rem row, so this one wins
    '& .MuiButtonBase-root.MuiAccordionSummary-root': { minHeight: 0, padding: '0.375rem 0.75rem' },
  },
  folds: {
    margin: '-0.375rem 0',
  },
  foldHint: ({ palette }) => ({
    color: palette.text.primary,
  }),
  // the instructions in the card's sizes: headings and text 12 px as the greeting (bodySmall2),
  // headings bold in the main text colour
  instructions: ({ palette, typography }) => ({
    color: palette.text.primary,
    '& h1, & h2, & h3, & h4, & h5, & h6': {
      ...typography.bodySmall2,
      fontWeight: 600,
      color: palette.text.secondary,
      margin: '0.75rem 0 0.25rem',
    },
    '& p, & li, & td, & th': {
      ...typography.bodySmall2,
    },
  }),
  versionRow: ({ palette }) => ({
    display: 'flex',
    justifyContent: 'space-between',
    padding: '0.375rem 0',
    borderBottom: `0.0625rem solid ${palette.border.lines}`,
  }),
});

export default ConceptAgentPanel;
