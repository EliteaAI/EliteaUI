import { memo, useCallback, useMemo, useRef, useState } from 'react';

import { useNavigate } from 'react-router-dom';

import { Box, CardContent, Divider, Card as MuiCard, Typography } from '@mui/material';

import StyledTooltip from '@/ComponentsLib/Tooltip';
import { MoveToFolderButton } from '@/[fsd]/entities/folder/ui';
import { LikeButton, useApplicationLike } from '@/[fsd]/entities/like';
import { McpAuthHelpers, McpHeaderAuthHelpers } from '@/[fsd]/features/mcp/lib/helpers';
import { useMcpTokenChange } from '@/[fsd]/features/mcp/lib/hooks';
import {
  useCardLink,
  useCardResize,
  useDataViewMode,
  useIsFrom,
  useSelectedProjectId,
} from '@/[fsd]/shared/lib/hooks';
import { AppLink, Button } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import { EntityIcon } from '@/[fsd]/shared/ui/icon';
import { PinButton } from '@/[fsd]/widgets/pin-toggler/ui';
import { useEliteaAssistantRef, useGetSupportAssistantConfigQuery } from '@/[fsd]/widgets/support-assistant';
import EliteaAssistantIcon from '@/assets/icons/elitea-assistant-icon.svg?react';
import OfflineIcon from '@/assets/offline-icon.svg?react';
import OnlineIcon from '@/assets/online-icon.svg?react';
import PublishIcon from '@/assets/publish-version.svg?react';
import { isApplicationCard, isSkillCard, isToolkitCard } from '@/common/checkCardType';
import { ContentType, PUBLIC_PROJECT_ID, ViewMode } from '@/common/constants';
import { getEntityType, getEntityTypeByCardType } from '@/common/utils';
import AuthorContainer from '@/components/AuthorContainer';
import { IconLinkWithToolTip } from '@/components/Fork/IconLinkWithToolTip.jsx';
import HighlightQuery from '@/components/HighlightQuery';
import FolderIcon from '@/components/Icons/FolderIcon';
import RouteDefinitions from '@/routes';

import CardTagSection from './CardTagSection';

const EntityCard = memo(props => {
  const {
    data = {},
    viewMode: pageViewMode,
    type,
    index = 0,
    customTagClickHandler,
    cardDetails,
    disableCardActions = false,
    hideCardBottom = false,
    disableCardClick = false,
    onCardClick,
    showFolders = true,
  } = props;

  const projectId = useSelectedProjectId();
  const { data: supportAssistantConfig } = useGetSupportAssistantConfigQuery({ enabled: false });
  const assistantRef = useEliteaAssistantRef();

  const {
    id,
    name = '',
    authors = [],
    author = {},
    description,
    status,
    meta,
    is_forked: isForked,
    is_pinned: isPinned = false,
    has_published_version: hasPublishedVersion = false,
    folder_id: folderId,
    folder_name: folderName,
  } = data;

  const viewMode = useDataViewMode(pageViewMode, data);
  const likeProps = useApplicationLike({ data, type, viewMode: pageViewMode });
  const [isCardHovered, setIsCardHovered] = useState(false);
  const isPublicProject = projectId === PUBLIC_PROJECT_ID;

  const cardTitleRef = useRef(null);
  const cardRef = useRef(null);
  const { processTagsByCurrentCardWidth } = useCardResize(cardRef, index);
  const { processedTags, extraTagsCount } = processTagsByCurrentCardWidth(
    data.tags,
    type !== ContentType.ToolkitAll && type !== ContentType.ToolkitAdmin ? 0.5 : 0.68,
  );
  const cardAuthors = useMemo(() => {
    return !authors?.length ? (author ? [author] : []) : authors;
  }, [author, authors]);

  const authorsTooltipText = useMemo(() => {
    if (!cardAuthors?.length) return '';
    return cardAuthors
      .map(a => a.name)
      .filter(Boolean)
      .join(', ');
  }, [cardAuthors]);

  // Check if this is a pre-built MCP (e.g., mcp_github) or remote MCP
  const isPrebuildMcp = useMemo(() => McpAuthHelpers.isPrebuildMcpType(data.type), [data.type]);
  const isRemoteMcp = data.type === 'mcp';

  const isSupportAssistant = useMemo(
    () =>
      isApplicationCard(type) &&
      supportAssistantConfig?.agent_id === id &&
      supportAssistantConfig?.support_project_id === projectId,
    [supportAssistantConfig, id, projectId, type],
  );

  const navigate = useNavigate();
  const cardLink = useCardLink({ viewMode, id, type, name });

  const handleMouseEnter = useCallback(() => {
    setIsCardHovered(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setIsCardHovered(false);
  }, []);

  const handlePinChange = useCallback(() => {
    setIsCardHovered(false);
  }, []);

  const handleAssistantClick = useCallback(
    event => {
      event.stopPropagation();
      event.preventDefault();
      assistantRef?.current?.showPopup();
    },
    [assistantRef],
  );

  const handleCardClick = useCallback(() => {
    if (disableCardClick) return;

    if (onCardClick) {
      onCardClick(data);
      return;
    }

    navigate(cardLink.to, { replace: cardLink.replace, state: cardLink.state });
  }, [cardLink, data, disableCardClick, navigate, onCardClick]);

  // Monitor MCP token changes for both remote and pre-built MCP toolkits
  // For remote MCPs, use serverUrl; for pre-built MCPs, use toolkitType
  const mcpTokenOptions = useMemo(() => {
    if (isPrebuildMcp) {
      return { toolkitType: data.type };
    }
    if (isRemoteMcp) {
      return { serverUrl: data?.settings?.url || '' };
    }
    return {};
  }, [isPrebuildMcp, isRemoteMcp, data.type, data?.settings?.url]);

  const { isLoggedIn: hasMcpLoggedIn } = useMcpTokenChange(mcpTokenOptions);
  // A configured Authorization header is sent as is and never needs a browser login (#7988)
  const usesAuthorizationHeader = useMemo(
    () => isRemoteMcp && McpHeaderAuthHelpers.hasConfiguredAuthorization(data?.settings?.headers),
    [isRemoteMcp, data?.settings?.headers],
  );
  const isMcpConnected = data.online || hasMcpLoggedIn || usesAuthorizationHeader;

  const hasCardDetails = Boolean(cardDetails);
  const showCardBottom = !hideCardBottom;
  const isWholeCardClickable = hasCardDetails && Boolean(onCardClick) && !disableCardClick;
  // A card that plainly navigates is a real link (so the browser can open it in a new tab);
  // cards that select / pick something via onCardClick keep the click handler
  const isLinkCard = !onCardClick && !disableCardClick && Boolean(cardLink.to.pathname);
  const isClickable = !disableCardClick;
  const hasIndexes = isToolkitCard(type) && typeof data.indexes_count === 'number';
  const styles = entityCardStyles(
    hasCardDetails,
    showCardBottom,
    isWholeCardClickable,
    isClickable,
    hasIndexes,
  );

  const isOnApplicationsPage = useIsFrom(RouteDefinitions.Applications);
  const isOnSkillsPage = useIsFrom(RouteDefinitions.Skills);
  const isOnPipelinesPage = useIsFrom(RouteDefinitions.Pipelines);
  const showForkedFromLink = isForked && (isOnApplicationsPage || isOnSkillsPage || isOnPipelinesPage);

  return (
    <Box
      sx={styles.wrapper}
      ref={cardRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      data-testid="entity-card"
    >
      <MuiCard
        elevation={0}
        sx={styles.card}
        onClick={isWholeCardClickable ? handleCardClick : undefined}
      >
        <CardContent sx={styles.cardContent}>
          <Box
            sx={styles.cardTopSection}
            onClick={isWholeCardClickable || disableCardClick || isLinkCard ? undefined : handleCardClick}
          >
            <EntityIcon
              data-testid="entity-card-icon"
              imgTestId="entity-card-icon-img"
              icon={data.icon_meta}
              entityType={getEntityType(type)}
              projectId={projectId}
              editable={false}
            />
            <StyledTooltip
              key={`title-tooltip-${isPinned ? 'p' : 'u'}-${id}`}
              placement="top"
              enterDelay={1000}
              enterNextDelay={1000}
              title={
                <>
                  <Typography
                    variant="bodySmall2"
                    sx={styles.titleTooltip}
                  >
                    {name || ''}
                  </Typography>
                  <Typography
                    variant="bodySmall2"
                    sx={styles.descriptionTooltip}
                  >
                    {description || ''}
                  </Typography>
                </>
              }
            >
              <Box sx={styles.cardTitleWrapper}>
                <Typography
                  {...(isLinkCard ? { component: AppLink, ...cardLink } : {})}
                  ref={cardTitleRef}
                  color="text.secondary"
                  variant="headingSmall"
                  sx={isLinkCard ? [styles.cardTitle, styles.stretchedLink] : styles.cardTitle}
                  data-testid="entity-card-name"
                >
                  <HighlightQuery
                    text={name}
                    color="text.secondary"
                    variant="headingSmall"
                  />
                </Typography>
                {hasIndexes && (
                  <Typography
                    variant="bodySmall"
                    sx={styles.indexesCount}
                    color="text.primary"
                    data-testid="toolkit-indexes-count"
                  >
                    {`Indexes: ${data.indexes_count}`}
                  </Typography>
                )}
              </Box>
            </StyledTooltip>
            {!disableCardActions && (
              <Box
                sx={styles.topRightSection}
                onClick={event => event.stopPropagation()}
              >
                {isSupportAssistant && (
                  <Button.BaseBtn
                    variant={BUTTON_VARIANTS.tertiary}
                    disableRipple
                    aria-label="Open support assistant"
                    onClick={handleAssistantClick}
                    sx={styles.supportAssistantIconContainer}
                  >
                    <Box
                      component={EliteaAssistantIcon}
                      sx={{ width: '1.45rem', height: '1.45rem' }}
                    />
                  </Button.BaseBtn>
                )}
                {(((status === 'published' || status === 'embedded') && isApplicationCard(type)) ||
                  (hasPublishedVersion && isSkillCard(type))) && (
                  <StyledTooltip
                    placement="top"
                    title={status === 'embedded' ? 'Embedded' : 'Published'}
                  >
                    <Box sx={styles.publishIconContainer}>
                      <PublishIcon sx={{ fontSize: '1rem' }} />
                    </Box>
                  </StyledTooltip>
                )}
                {pageViewMode !== ViewMode.Owner && (
                  <Box sx={styles.likeContainer}>
                    <LikeButton {...likeProps} />
                  </Box>
                )}
                {(type === ContentType.MCPAdmin || type === ContentType.MCPAll) && (
                  <StyledTooltip
                    placement="top"
                    title={isMcpConnected ? 'Connected' : 'Disconnected'}
                  >
                    {isMcpConnected ? (
                      <Box sx={styles.mcpIconOnline}>
                        <OnlineIcon />
                      </Box>
                    ) : (
                      <Box sx={styles.mcpIconOffline}>
                        <OfflineIcon />
                      </Box>
                    )}
                  </StyledTooltip>
                )}
              </Box>
            )}
          </Box>
          {hasCardDetails && <Box sx={styles.cardDetailsSection}>{cardDetails}</Box>}
          {showCardBottom && (
            <Box sx={styles.cardBottomSection}>
              <Box sx={styles.bottomLeftSection}>
                <StyledTooltip
                  key={`nameAuthor-tooltip-${authorsTooltipText}-${id}`}
                  placement="top"
                  title={authorsTooltipText}
                >
                  <Box>
                    <AuthorContainer
                      authors={cardAuthors}
                      showName={false}
                      style={styles.authorContainer}
                    />
                  </Box>
                </StyledTooltip>
                {(showForkedFromLink || (showFolders && folderId) || data?.tags?.length > 0) && (
                  <Divider
                    orientation="vertical"
                    flexItem
                    sx={styles.sectionDivider}
                  />
                )}
                {showForkedFromLink && (
                  <>
                    <IconLinkWithToolTip
                      meta={meta}
                      type={getEntityTypeByCardType(type)}
                      disabled
                    />

                    {((showFolders && folderId) || data?.tags?.length > 0) && (
                      <Divider
                        orientation="vertical"
                        flexItem
                        sx={styles.sectionDivider}
                      />
                    )}
                  </>
                )}
                {showFolders && folderId && !isPublicProject && (
                  <>
                    <StyledTooltip
                      placement="top"
                      title={folderName || 'In folder'}
                    >
                      <Box sx={styles.folderIndicator}>
                        <FolderIcon sx={{ fontSize: '1rem' }} />
                      </Box>
                    </StyledTooltip>
                    {data?.tags?.length > 0 && (
                      <Divider
                        orientation="vertical"
                        flexItem
                        sx={styles.sectionDivider}
                      />
                    )}
                  </>
                )}
                <CardTagSection
                  tags={processedTags}
                  allTags={data.tags}
                  extraTagsCount={extraTagsCount}
                  dynamic={false}
                  customTagClickHandler={customTagClickHandler}
                />
              </Box>
              <Box sx={styles.bottomRightSection}>
                {!disableCardActions && (
                  <>
                    {showFolders && !isPublicProject && (
                      <MoveToFolderButton
                        entityId={id}
                        entityType={type}
                        currentFolderId={folderId}
                        isVisible={isCardHovered}
                        entityName={name}
                      />
                    )}
                    <PinButton
                      entityId={id}
                      entityType={type}
                      initialPinned={isPinned}
                      alwaysVisible={isCardHovered}
                      onPinChange={handlePinChange}
                    />
                  </>
                )}
              </Box>
            </Box>
          )}
        </CardContent>
      </MuiCard>
    </Box>
  );
});

EntityCard.displayName = 'EntityCard';

const lineClamp = lines => ({
  width: '100%',
  wordWrap: 'break-word',
  overflowWrap: 'break-word',
  textOverflow: 'ellipsis',
  overflow: 'hidden',
  display: '-webkit-box',
  WebkitBoxOrient: 'vertical',
  WebkitLineClamp: String(lines),
  whiteSpaceCollapse: 'preserve',
});

/** @type {MuiSx} */
const entityCardStyles = (hasCardDetails, showCardBottom, isWholeCardClickable, isClickable, hasIndexes) => ({
  wrapper: {
    width: '100%',
    ...(hasCardDetails ? { height: '100%' } : {}),
  },
  card: {
    background: 'transparent !important',
    margin: '0.625rem 1.375rem',
    display: hasCardDetails ? 'block' : 'inline',
    boxSizing: 'border-box',
    cursor: isWholeCardClickable ? 'pointer' : 'default',
    ...(hasCardDetails
      ? {
          height: 'calc(100% - 1.25rem)',
          overflow: 'hidden',
        }
      : {}),
    '& :last-child': {
      paddingBottom: '0 !important',
    },
  },
  cardContent: {
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
    height: '100%',
  },
  topRightSection: {
    position: 'relative',
    zIndex: 1,
    display: 'flex',
    gap: '0.125rem',
    alignItems: 'center',
    flexShrink: 0,
  },
  cardTopSection: {
    position: 'relative',
    maxHeight: hasCardDetails ? '3.75rem' : '4.5rem',
    height: hasCardDetails ? '3.75rem' : '4.5rem',
    cursor: isClickable ? 'pointer' : 'default',
    width: '100%',
    padding: hasCardDetails ? '1rem 0.875rem 0.75rem 1.25rem' : '1.25rem 0.875rem 1.25rem 1.25rem',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
    gap: '1rem',
  },
  cardTitleWrapper: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
  },
  // Stretched link: the title anchor's overlay covers the top section, so the whole area opens the entity
  // while right-click / Ctrl+Click / middle-click act on a real link
  stretchedLink: {
    '&::after': {
      content: '""',
      position: 'absolute',
      inset: 0,
    },
  },
  cardTitle: {
    maxHeight: hasIndexes ? '1.5rem' : '3rem',
    ...lineClamp(hasIndexes ? 1 : 2),
  },
  titleTooltip: {
    fontWeight: 700,
    ...lineClamp(2),
  },
  descriptionTooltip: {
    ...lineClamp(4),
  },
  cardDetailsSection: {
    px: '1.25rem',
    pb: showCardBottom ? '0.75rem' : '1rem',
    flex: 1,
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
  },
  cardBottomSection: {
    height: hasCardDetails ? '2.25rem' : '2.5rem',
    padding: hasCardDetails ? '0 0.75rem 0.75rem 1.125rem' : '0 0.75rem 0 1.125rem',
    boxSizing: 'border-box',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '0.5rem',
  },
  bottomLeftSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    minWidth: 0,
    overflow: 'hidden',
    flex: 1,
  },
  bottomRightSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem',
    flexShrink: 0,
  },
  authorContainer: {
    minWidth: '1.25rem',
  },
  mcpIconOnline: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    color: palette.icon.default,
    '& svg': {
      width: '1rem',
      height: '1rem',
    },
  }),
  mcpIconOffline: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    color: palette.icon.attention,
    '& svg': {
      width: '1rem',
      height: '1rem',
    },
  }),
  sectionDivider: {
    height: '0.9375rem',
    alignSelf: 'center',
  },
  folderIndicator: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    color: palette.icon.default,
  }),
  publishIconContainer: ({ palette }) => ({
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: '0.25rem',
    svg: { path: { fill: `${palette.icon.success} !important` } },
  }),
  supportAssistantIconContainer: ({ palette }) => ({
    width: '1.75rem',
    height: '1.75rem',
    minWidth: '1.75rem',
    padding: 0,
    color: palette.icon.default,
    svg: { path: { fill: `${palette.icon.default} !important` } },
  }),
  indexesCount: {
    display: 'inline-flex',
    alignItems: 'center',
    whiteSpace: 'nowrap',
  },
  likeContainer: {
    display: 'flex',
    minWidth: '3.25rem',
    height: '1.75rem',
    '& .icon-size': {
      width: '1rem',
      height: '1rem',
    },
  },
});

export default EntityCard;
