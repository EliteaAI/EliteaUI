import { memo, useCallback, useMemo } from 'react';

import { Box, IconButton, Typography } from '@mui/material';

import StyledTooltip from '@/ComponentsLib/Tooltip';
import { useCardLink, useDataViewMode, useProjectType, useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { AppLink } from '@/[fsd]/shared/ui';
import { useEliteaAssistantRef, useGetSupportAssistantConfigQuery } from '@/[fsd]/widgets/support-assistant';
import EliteaAssistantIcon from '@/assets/icons/elitea-assistant-icon.svg?react';
import PinIconFilled from '@/assets/pin-filled-icon.svg?react';
import PublishIcon from '@/assets/publish-version.svg?react';
import { isApplicationCard } from '@/common/checkCardType';
import { getEntityTypeByCardType } from '@/common/utils';
import { IconLinkWithToolTip } from '@/components/Fork/IconLinkWithToolTip.jsx';
import HighlightQuery from '@/components/HighlightQuery';
import FolderIcon from '@/components/Icons/FolderIcon';

const DataTableNameCell = memo(props => {
  const styles = dataTableNameCellStyles();
  const { row, cardType, viewMode, showFolders = true } = props;
  const { id, status, folder_id: folderId, is_pinned: isPinned, is_forked: isForked, meta } = row;
  const projectId = useSelectedProjectId();
  const { isPublic: isPublicProject } = useProjectType();
  const { data: supportAssistantConfig } = useGetSupportAssistantConfigQuery({ enabled: false });
  const assistantRef = useEliteaAssistantRef();
  const dataViewMode = useDataViewMode(viewMode, row);
  const cardLink = useCardLink({
    viewMode: dataViewMode,
    id,
    type: row.cardType || cardType,
    name: row.name,
  });
  const handleAssistantClick = useCallback(
    event => {
      event.stopPropagation();
      event.preventDefault();
      assistantRef?.current?.showPopup();
    },
    [assistantRef],
  );

  const isSupportAssistant = useMemo(
    () =>
      isApplicationCard(cardType) &&
      supportAssistantConfig?.agent_id === id &&
      supportAssistantConfig?.support_project_id === projectId,
    [supportAssistantConfig, id, projectId, cardType],
  );

  return (
    <Box sx={styles.nameContainer}>
      <StyledTooltip
        placement="top"
        enterDelay={1000}
        enterNextDelay={1000}
        title={
          <>
            <Typography sx={styles.tooltipTitle}>{row.name || ''}</Typography>
            <Typography sx={styles.tooltipDescription}>{row.description || ''}</Typography>
          </>
        }
      >
        <Box
          // Only the text is the link: the icons and the assistant button beside it must not be nested in it
          component={AppLink}
          {...cardLink}
          sx={styles.textContainer}
        >
          <Typography
            variant="headingSmall"
            component="div"
            data-testid={String(cardType).toLowerCase().includes('mcp') ? 'mcp-table-row-name' : undefined}
            sx={styles.nameText}
          >
            <HighlightQuery
              color="text.secondary"
              text={row.name}
              variant="headingSmall"
            />
          </Typography>
          <Typography
            variant="bodySmall"
            component="div"
            sx={styles.descriptionText}
          >
            <HighlightQuery
              color="text.primary"
              text={row.description}
              variant="bodySmall"
            />
          </Typography>
        </Box>
      </StyledTooltip>
      {status === 'published' && isApplicationCard(cardType) && (
        <StyledTooltip
          placement="top"
          title="Published"
        >
          <Box
            sx={({ palette }) => ({
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              svg: { path: { fill: `${palette.icon.success} !important` } },
            })}
          >
            <PublishIcon sx={{ fontSize: '1rem' }} />
          </Box>
        </StyledTooltip>
      )}
      {isSupportAssistant && (
        <IconButton
          disableRipple
          onClick={handleAssistantClick}
          sx={styles.supportAssistantContainer}
        >
          <Box
            component={EliteaAssistantIcon}
            sx={{ width: '1.45rem', height: '1.45rem' }}
          />
        </IconButton>
      )}
      {isForked && (
        <Box
          data-testid="data-table-row-forked-icon"
          sx={styles.statusIcon}
        >
          <IconLinkWithToolTip
            meta={meta}
            type={getEntityTypeByCardType(row.cardType || cardType)}
            disabled
          />
        </Box>
      )}
      {showFolders && folderId && !isPublicProject && (
        <StyledTooltip
          placement="top"
          title={row.folder_name || 'In folder'}
        >
          <Box
            sx={({ palette }) => ({
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              color: palette.icon.default,
            })}
          >
            <FolderIcon sx={{ fontSize: '1rem' }} />
          </Box>
        </StyledTooltip>
      )}
      {isPinned && (
        <StyledTooltip
          placement="top"
          title="Pinned"
        >
          <Box
            data-testid="data-table-row-pinned-icon"
            sx={styles.pinnedIcon}
          >
            <PinIconFilled />
          </Box>
        </StyledTooltip>
      )}
    </Box>
  );
});
DataTableNameCell.displayName = 'DataTableNameCell';

/** @type {MuiSx} */
const dataTableNameCellStyles = () => ({
  tooltipTitle: {
    fontWeight: 700,
    fontSize: '0.75rem',
    lineHeight: '1.25rem',
    width: '100%',
    wordWrap: 'wrap',
    overflowWrap: 'break-word',
    textOverflow: 'ellipsis',
    overflow: 'hidden',
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: '2',
    whiteSpaceCollapse: 'preserve',
  },
  tooltipDescription: {
    fontWeight: 400,
    fontSize: '0.75rem',
    lineHeight: '1.25rem',
    width: '100%',
    wordWrap: 'wrap',
    overflowWrap: 'break-word',
    textOverflow: 'ellipsis',
    overflow: 'hidden',
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: '4',
    whiteSpaceCollapse: 'preserve',
  },
  nameContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    minWidth: 0,
    overflow: 'hidden',
    width: '100%',
  },
  textContainer: {
    overflow: 'hidden',
    flex: 1,
  },
  nameText: {
    maxWidth: '100%',
    overflow: 'hidden',
    wordWrap: 'break-word',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
    whiteSpaceCollapse: 'preserve',
  },
  descriptionText: {
    maxWidth: '100%',
    overflow: 'hidden',
    wordWrap: 'break-word',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
  },
  statusIcon: {
    display: 'flex',
    flexShrink: 0,
  },
  pinnedIcon: ({ palette }) => ({
    display: 'flex',
    flexShrink: 0,
    justifyContent: 'center',
    alignItems: 'center',
    width: '1.75rem',
    height: '1.75rem',
    color: palette.icon.default,
  }),
  supportAssistantContainer: ({ palette }) => ({
    width: '1.75rem',
    height: '1.75rem',
    minWidth: '1.75rem',
    padding: 0,
    color: palette.icon.default,
    svg: { path: { fill: `${palette.icon.default} !important` } },

    '&:hover': {
      backgroundColor: palette.background.surface.interactive.active,
    },
  }),
});

export default DataTableNameCell;
