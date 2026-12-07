// What the skill's side card of the Discover list holds, in the shared frame of the agents' card (ConceptDiscoverPanel),
// in place of the team's centred SkillHubModal (src/[fsd]/features/skill-hub/ui/SkillHubModal.jsx).
// Kept from SkillHubModal as on dev: the details request when it opens, Run (useRunCatalogSkill), Add to Agent opening
// the team's AttachToAgentDialog, ⋯ Export, Fork, Share and Run History (Fork now «Copy to my project», as the
// agents' button). Changed as the prototype decided: Run is the main button and first, Add to Agent outlined, both one
// width, right under the description; Enter = Run; the name alone in the head, the description under it in 12 px.
// New, as on the agents' card: the rating by the bookmark, «Already in your agents» (only when one has it), Similar
// skills, Instructions and Versions as the last folds, closed. The versions are a fold as on the agents' card, not
// dev's version select by Run: Run runs the default version.
import { memo, useCallback, useMemo, useState } from 'react';

import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import { Box, Typography } from '@mui/material';

import { ELITEA_CATALOG_TOUR_TARGET_IDS } from '@/[fsd]/features/interactive-tours';
import { useCanRunSkill, useForkSkill, useSkillExport } from '@/[fsd]/features/skill';
import { useGetPublicSkillDetailsQuery } from '@/[fsd]/features/skill-hub/api';
import { SkillHubConstants } from '@/[fsd]/features/skill-hub/lib/constants';
import { useRunCatalogSkill } from '@/[fsd]/features/skill-hub/lib/hooks';
import AttachToAgentDialog from '@/[fsd]/features/skill-hub/ui/AttachToAgentDialog';
import { AccordionConstants } from '@/[fsd]/shared/lib/constants';
import { NavigationHelpers } from '@/[fsd]/shared/lib/helpers';
import { Accordion, Button } from '@/[fsd]/shared/ui';
import { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import { EntityIcon } from '@/[fsd]/shared/ui/icon';
import Markdown from '@/[fsd]/shared/ui/markdown';
import ClockIcon from '@/assets/clock_icon.svg?react';
import { ChatParticipantType, PUBLIC_PROJECT_ID } from '@/common/constants';
import { useCopyLinkMenu } from '@/components/CopyLinkToEntityButton.jsx';
import ApplicationsIcon from '@/components/Icons/ApplicationsIcon';
import ExportIcon from '@/components/Icons/ExportIcon';
import ForkIcon from '@/components/Icons/ForkIcon';
import RouteDefinitions, { getBasename } from '@/routes';

import ConceptAgentNote from './ConceptAgentNote';
import ConceptDiscoverPanel, { conceptPanelSectionStyles } from './ConceptDiscoverPanel';
import ConceptRatingValue from './ConceptRatingValue';
import ConceptSimilarItem from './ConceptSimilarItem';
import { useSkillFavorite } from './discover.favorites';
import { formatDate, ratingOf } from './discover.helpers';

const HISTORY_ICON_STYLE = { width: '1rem', height: '1rem' };

const ConceptSkillPanel = memo(props => {
  const { item: skill, similar = [], myRating, onRate, onSelect, onClose } = props;
  const navigate = useNavigate();
  const openWizard = useSelector(state => state.importWizard?.openWizard);
  const [isAttachOpen, setIsAttachOpen] = useState(false);
  const styles = conceptSkillPanelStyles();

  const { data: details } = useGetPublicSkillDetailsQuery({ skillId: skill.id }, { skip: !skill.id });
  const versionId = details?.version_details?.id;
  const instructions = details?.version_details?.instructions || '';
  const publishedVersions = useMemo(() => details?.versions ?? [], [details]);
  const inYourAgents = skill.in_your_agents || [];

  // SkillHubModal › handleRun, as on dev
  const canRunSkill = useCanRunSkill({ isCatalogSkill: true });
  const { runCatalogSkill, isStartingRun } = useRunCatalogSkill();
  const onRun = useCallback(async () => {
    if (!canRunSkill || isStartingRun) return;
    const hasStarted = await runCatalogSkill({ skill, versionId });
    if (hasStarted) onClose();
  }, [canRunSkill, isStartingRun, onClose, runCatalogSkill, skill, versionId]);

  const onOpenAttach = useCallback(() => setIsAttachOpen(true), []);
  const onCloseAttach = useCallback(() => setIsAttachOpen(false), []);

  // Fork uses «Copy to my project» to match the agents' menu wording.
  const link = useMemo(() => {
    const pathPrefix = getBasename() || '';
    return `${window.location.protocol}//${window.location.host}${pathPrefix}${RouteDefinitions.SkillsDiscover}?${SkillHubConstants.SKILL_ID}=${skill.id}`;
  }, [skill.id]);
  const { doExport } = useSkillExport(PUBLIC_PROJECT_ID);
  const { doFork, isForking } = useForkSkill(PUBLIC_PROJECT_ID);
  const { copyLinkMenuItem: shareMenuItem } = useCopyLinkMenu({ key: 'share-skill', label: 'Share', link });
  const menuItems = useMemo(
    () => [
      {
        key: 'export',
        label: 'Export',
        icon: <ExportIcon sx={{ fontSize: '1rem' }} />,
        onClick: () => doExport({ skillId: skill.id, versionId, skillName: skill.name }),
      },
      {
        key: 'fork',
        label: 'Copy to my project',
        icon: <ForkIcon sx={{ fontSize: '1rem' }} />,
        disabled: isForking || openWizard,
        onClick: () => doFork({ skillId: skill.id, versionId, skillName: skill.name }),
      },
      shareMenuItem,
      {
        key: 'run-history',
        label: 'Run History',
        icon: <ClockIcon style={HISTORY_ICON_STYLE} />,
        onClick: () =>
          navigate(
            NavigationHelpers.buildRoute(RouteDefinitions.CatalogSkillRunHistory, { skillId: skill.id }),
          ),
        slotProps: { MenuItem: { 'data-testid': 'catalog-skill-run-history-menu-item' } },
      },
    ],
    [doExport, doFork, isForking, navigate, openWizard, shareMenuItem, skill.id, skill.name, versionId],
  );

  const folds = [
    {
      title: 'Instructions',
      testId: 'concept-discover-fold-instructions',
      defaultExpanded: false,
      content: <Box sx={styles.instructions}>{instructions ? <Markdown>{instructions}</Markdown> : '—'}</Box>,
    },
    {
      title: 'Versions',
      testId: 'concept-discover-fold-versions',
      defaultExpanded: false,
      content: publishedVersions.map(version => (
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
    <>
      <ConceptDiscoverPanel
        item={skill}
        myRating={myRating}
        onRate={onRate}
        useFavorite={useSkillFavorite}
        favoriteTestId="catalog-skill-modal-like-button"
        menuItems={menuItems}
        menuTestId="skill-hub-modal-menu-button"
        closeTestId="catalog-skill-modal-close-button"
        onPrimary={onRun}
        onClose={onClose}
      >
        <Box sx={styles.headBlock}>
          <Box sx={styles.head}>
            <EntityIcon
              icon={skill.icon_meta}
              entityType={ChatParticipantType.Skills}
              projectId={PUBLIC_PROJECT_ID}
              editable={false}
            />
            <Typography
              component="div"
              variant="headingMedium"
              sx={[styles.name, styles.headText]}
              data-testid="catalog-skill-modal-skill-name"
            >
              {skill.name}
            </Typography>
          </Box>
          <Typography
            variant="bodySmall2"
            sx={styles.description}
            data-testid="catalog-skill-modal-description"
          >
            {skill.description || 'No description available.'}
          </Typography>
        </Box>
        <Box sx={styles.actions}>
          {canRunSkill && (
            <Button.BaseBtn
              data-tour={ELITEA_CATALOG_TOUR_TARGET_IDS.primaryActionButton}
              data-testid="catalog-skill-modal-run-button"
              variant={BUTTON_VARIANTS.elitea}
              color={BUTTON_COLORS.primary}
              disabled={isStartingRun || !details}
              onClick={onRun}
              sx={styles.halfButton}
            >
              Run
            </Button.BaseBtn>
          )}
          <Button.BaseBtn
            data-tour={canRunSkill ? undefined : ELITEA_CATALOG_TOUR_TARGET_IDS.primaryActionButton}
            data-testid="concept-discover-add-to-agent"
            variant={BUTTON_VARIANTS.elitea}
            color={BUTTON_COLORS.secondary}
            disabled={!details}
            onClick={onOpenAttach}
            sx={styles.halfButton}
          >
            Add to Agent
          </Button.BaseBtn>
        </Box>
        {inYourAgents.length > 0 && (
          <ConceptAgentNote
            icon={ApplicationsIcon}
            testId="concept-discover-in-your-agents-note"
          >
            Already in your agents: <b>{inYourAgents.map(agent => agent.name).join(', ')}</b>.
          </ConceptAgentNote>
        )}
        {similar.length > 0 && (
          <Box sx={styles.stack}>
            <Typography
              variant="subtitle"
              sx={styles.stackTitle}
            >
              SIMILAR SKILLS
            </Typography>
            {similar.map(other => (
              <ConceptSimilarItem
                key={other.id}
                item={other}
                entityType={ChatParticipantType.Skills}
                line={
                  <>
                    {other.category}
                    {ratingOf(other).count > 0 && (
                      <>
                        {' · '}
                        <ConceptRatingValue {...ratingOf(other)} />
                      </>
                    )}
                  </>
                }
                onSelect={onSelect}
              />
            ))}
          </Box>
        )}
        <Accordion.BasicAccordion
          key={skill.id}
          items={folds}
          showMode={AccordionConstants.AccordionShowMode.RightMode}
          defaultExpanded={false}
          style={styles.folds}
          accordionSX={styles.fold}
          accordionDetailsSX={styles.foldDetails}
        />
      </ConceptDiscoverPanel>
      <AttachToAgentDialog
        open={isAttachOpen}
        onClose={onCloseAttach}
        skill={skill}
        versionId={versionId}
      />
    </>
  );
});

ConceptSkillPanel.displayName = 'ConceptSkillPanel';

/** @type {MuiSx} */
const conceptSkillPanelStyles = () => ({
  ...conceptPanelSectionStyles(),
  // the description 12 px under the name (prototype: the card's 24 px gap less 12)
  headBlock: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
});

export default ConceptSkillPanel;
