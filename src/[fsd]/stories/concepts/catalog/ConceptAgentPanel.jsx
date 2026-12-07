// What the agent's side card of the Discover list holds, in the shared frame (ConceptDiscoverPanel), in place of the
// team's centred AgentModal (src/[fsd]/features/agent-hub/ui/AgentModal.jsx). Kept from AgentModal as on dev: the
// details request when it opens, Start Chat (the same setSelectedAgentInfo and navigation to a new chat), the chat
// starters, Export and Share (⋯), Fork (now «Copy to my project»), ✕ and Esc to close, Enter = Start Chat, the tour
// target on Start Chat. New in the card: the rating by the bookmark, the model under the name, the greeting as a
// bubble, «Works with», «Calls N other agents», Similar agents, Instructions and Versions as folds.
import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import { Box, Typography } from '@mui/material';

import { AgentHubConstants } from '@/[fsd]/features/agent-hub/lib/constants';
import { useAgentHubExport, useForkAgentHub } from '@/[fsd]/features/agent-hub/lib/hooks';
import AgentConversationStarters from '@/[fsd]/features/agent-hub/ui/AgentConversationStarters';
import { conversationStartersHelpers } from '@/[fsd]/features/agent/lib/helpers';
import { ELITEA_CATALOG_TOUR_TARGET_IDS } from '@/[fsd]/features/interactive-tours';
import { AccordionConstants } from '@/[fsd]/shared/lib/constants';
import { Accordion, Button } from '@/[fsd]/shared/ui';
import { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import { EntityIcon } from '@/[fsd]/shared/ui/icon';
import Markdown from '@/[fsd]/shared/ui/markdown';
import { useLazyPublicApplicationDetailsQuery } from '@/api';
import { ChatParticipantType, PUBLIC_PROJECT_ID, ViewMode } from '@/common/constants';
import { useCopyLinkMenu } from '@/components/CopyLinkToEntityButton.jsx';
import ApplicationsIcon from '@/components/Icons/ApplicationsIcon';
import ExportIcon from '@/components/Icons/ExportIcon';
import ToolIcon from '@/components/Icons/ToolIcon';
import RouteDefinitions, { getBasename } from '@/routes';
import { actions } from '@/slices/chat';

import ConceptAgentNote from './ConceptAgentNote';
import ConceptDiscoverPanel, { conceptPanelSectionStyles } from './ConceptDiscoverPanel';
import ConceptSimilarItem from './ConceptSimilarItem';
import ConceptWelcomeBubble from './ConceptWelcomeBubble';
import { useAgentFavorite } from './discover.favorites';
import { formatDate, plural, runsOf } from './discover.helpers';

const APPLICATION_TOOL = 'application';

const ConceptAgentPanel = memo(props => {
  const { item: agent, similar = [], myRating, onRate, onSelect, onClose } = props;
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const openWizard = useSelector(state => state.importWizard?.openWizard);
  const [agentDetails, setAgentDetails] = useState(null);
  const [getPublicApplicationDetail, { isFetching }] = useLazyPublicApplicationDetailsQuery();
  const { doFork, isForking } = useForkAgentHub(PUBLIC_PROJECT_ID);
  const { doExport } = useAgentHubExport(PUBLIC_PROJECT_ID);
  const styles = conceptAgentPanelStyles();

  const details = agentDetails?.id === agent.id ? agentDetails : null;
  const versionDetails = details?.version_details;
  const versionId = versionDetails?.id;
  const welcome = versionDetails?.welcome_message?.trim() || '';
  const subagents = (versionDetails?.tools || []).filter(tool => tool.type === APPLICATION_TOOL);
  const hasStarters = conversationStartersHelpers.countFilled(versionDetails?.conversation_starters) > 0;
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

  // ⋯ as the team's AgentHubModalMenu without Fork, which became the «Copy to my project» button
  const { copyLinkMenuItem: shareMenuItem } = useCopyLinkMenu({ key: 'share-agent', label: 'Share', link });
  const onExport = useCallback(() => {
    doExport({ agentId: agent.id, versionId, agentName: agent.name });
  }, [doExport, agent.id, versionId, agent.name]);
  const menuItems = useMemo(
    () => [
      { key: 'export', label: 'Export', icon: <ExportIcon sx={{ fontSize: '1rem' }} />, onClick: onExport },
      shareMenuItem,
    ],
    [onExport, shareMenuItem],
  );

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
    <ConceptDiscoverPanel
      item={agent}
      myRating={myRating}
      onRate={onRate}
      useFavorite={useAgentFavorite}
      favoriteTestId="catalog-agent-modal-like-button"
      menuItems={menuItems}
      menuTestId="agent-hub-modal-menu-button"
      closeTestId="catalog-agent-modal-close-button"
      onPrimary={onStartChat}
      onClose={onClose}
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
          sx={styles.halfButton}
        >
          Start Chat
        </Button.BaseBtn>
        <Button.BaseBtn
          data-testid="concept-discover-copy"
          variant={BUTTON_VARIANTS.elitea}
          color={BUTTON_COLORS.secondary}
          disabled={!details || isForking || openWizard}
          onClick={onFork}
          sx={styles.halfButton}
        >
          Copy to my project
        </Button.BaseBtn>
      </Box>
      {works.length > 0 && (
        <ConceptAgentNote
          icon={ToolIcon}
          testId="concept-discover-works-note"
        >
          Works with <b>{works.join(', ')}</b>. Connect {works.length > 1 ? 'them' : 'it'} in your project, or
          paste the content into the chat.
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
      {hasStarters && (
        <Box sx={styles.starters}>
          <AgentConversationStarters
            conversation_starters={versionDetails.conversation_starters}
            onSelectStarter={onStartConversation}
            testId="catalog-agent-modal-chat-starters-section"
          />
        </Box>
      )}
      {similar.length > 0 && (
        <Box sx={styles.stack}>
          <Typography
            variant="subtitle"
            sx={styles.stackTitle}
          >
            SIMILAR AGENTS
          </Typography>
          {similar.map(other => (
            <ConceptSimilarItem
              key={other.id}
              item={other}
              entityType={ChatParticipantType.Applications}
              line={`${other.category} · ${runsOf(other) ? `Run in ${plural(runsOf(other), 'chat')}` : 'Not run yet'}`}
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
        accordionDetailsSX={styles.foldDetails}
      />
    </ConceptDiscoverPanel>
  );
});

ConceptAgentPanel.displayName = 'ConceptAgentPanel';

/** @type {MuiSx} */
const conceptAgentPanelStyles = () => ({
  ...conceptPanelSectionStyles(),
  model: ({ palette }) => ({
    color: palette.text.primary,
    minHeight: '1rem',
  }),
  // the team's starters centre their title; the card's titles start at its left edge
  starters: {
    '& > [data-testid="catalog-agent-modal-chat-starters-section"]': { alignItems: 'flex-start' },
  },
});

export default ConceptAgentPanel;
