import { forwardRef, memo } from 'react';

import { Box, IconButton, Typography } from '@mui/material';

import { ParticipantEntityConstants } from '@/[fsd]/shared/lib/constants';
import { Text } from '@/[fsd]/shared/ui';
import { EntityIcon } from '@/[fsd]/shared/ui/icon';
import AttachIcon from '@/assets/attach-icon.svg?react';
import { ChatParticipantType, PUBLIC_PROJECT_ID } from '@/common/constants';
import InfoIcon from '@/components/Icons/InfoIcon';

import ParticipantActions from '../participant-actions/ParticipantActions';
import ParticipantConnectionIcons from './ParticipantConnectionIcons';
import ParticipantWarning from './ParticipantWarning';

const ParticipantNormalCard = memo(
  forwardRef((props, ref) => {
    const {
      participant,
      collapsed,
      isActive,
      isAttachement,
      isBeingEdited,
      isSkippedContainer,
      isPipelineParticipant,
      displayName,
      versionName,
      entityIcon,
      status,
      originalDetails,
      onClickHandler,
      onMouseEnter,
      onMouseLeave,
      onEdit,
      onDelete,
      disabledEdit,
      showEditButton,
      isHovering,
      styles,
      ...restProps
    } = props;

    const { hasRemoteMcpLoggedIn, storedLoginConnection, openApiConfig, openAPIOAuthLoggedIn } = status;

    const containerInfoRow =
      !collapsed && isSkippedContainer ? (
        <Box sx={styles.infoMessageRow}>
          <Box sx={styles.infoIcon}>
            <InfoIcon />
          </Box>
          <Typography
            variant="bodySmall"
            color="text.secondary"
            sx={styles.attentionMessage}
          >
            <ParticipantWarning isSkippedContainer />
          </Typography>
        </Box>
      ) : null;

    return (
      <Box
        ref={ref}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        sx={styles.normalItemWrapper}
        {...restProps}
      >
        <Box
          onClick={onClickHandler}
          sx={styles.contentWrapper}
          data-testid={`chat-participant-row-${participant.id ?? participant.entity_meta?.id}`}
        >
          <EntityIcon
            icon={entityIcon}
            entityType={
              isPipelineParticipant
                ? 'pipeline'
                : participant.entity_name !== ChatParticipantType.Toolkits
                  ? participant.entity_name
                  : participant.meta?.mcp
                    ? 'mcp'
                    : participant.entity_name
            }
            editable={false}
            sx={styles.entityIcon}
            imageStyle={{ width: '1.5rem', height: '1.5rem' }}
            specifiedFontSize="0.875rem"
            isActive={isActive}
          />
          {!collapsed && (
            <Box sx={styles.nameWrapper}>
              <Box sx={styles.nameLeft}>
                <Text.EllipsisTypography
                  variant="bodyMedium"
                  color="text.secondary"
                  sx={styles.nameContent}
                >
                  {displayName}
                </Text.EllipsisTypography>
                {isAttachement && (
                  <IconButton
                    variant="elitea"
                    color="tertiary"
                    size="small"
                    disabled
                    sx={styles.attachmentButton}
                  >
                    <AttachIcon style={styles.attachIcon} />
                  </IconButton>
                )}
                {participant.entity_name === ChatParticipantType.Skills &&
                  Number(participant.entity_meta?.project_id) === PUBLIC_PROJECT_ID && (
                    <Typography
                      component="span"
                      variant="bodySmall"
                      sx={styles.catalogTag}
                      data-testid="chat-participant-catalog-tag"
                    >
                      {ParticipantEntityConstants.CATALOG_LABEL}
                    </Typography>
                  )}
                <ParticipantConnectionIcons
                  showMcp={!!originalDetails?.meta?.mcp}
                  mcpOnline={originalDetails?.online}
                  showStoredLogin={!!storedLoginConnection}
                  storedLoginConnected={storedLoginConnection?.isConnected}
                  showOpenApi={!!openApiConfig}
                  openApiLoggedIn={openAPIOAuthLoggedIn}
                />
              </Box>
              <Text.EllipsisTypography
                variant="bodyMedium"
                sx={styles.versionLabel}
              >
                {isBeingEdited
                  ? participant.entity_meta?.project_id != PUBLIC_PROJECT_ID
                    ? 'Editing...'
                    : 'Viewing...'
                  : versionName}
              </Text.EllipsisTypography>
            </Box>
          )}
          {!collapsed && !isBeingEdited && (
            <ParticipantActions
              participant={participant}
              onEdit={onEdit}
              onDelete={onDelete}
              disabledEdit={disabledEdit}
              disabledDeleteButton={disabledEdit}
              showButtons={isHovering}
              showEditButton={showEditButton}
              hasRemoteMcpLoggedIn={hasRemoteMcpLoggedIn}
              serverUrl={originalDetails?.settings?.url}
            />
          )}
        </Box>
        {containerInfoRow}
      </Box>
    );
  }),
);

ParticipantNormalCard.displayName = 'ParticipantNormalCard';

/** @type {MuiSx} */
export const participantNormalCardStyles = ({ collapsed, isActive, maxWidth, isBeingEdited }) => ({
  entityIcon: {
    width: '1.5rem',
    height: '1.5rem',
    minWidth: '1.5rem',
  },
  normalItemWrapper: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
  },
  contentWrapper: ({ palette }) => ({
    cursor: 'pointer',
    padding: collapsed ? '0 0' : '0.5rem 0.75rem',
    borderRadius: '0.5rem',
    gap: '0.5rem',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: collapsed ? 'center' : 'flex-start',
    width: '100%',
    height: '2.5rem',
    boxSizing: 'border-box',
    background: isActive
      ? palette.background.interactiveItem.active
      : palette.background.surface.interactive.default,
    border: isActive ? `0.0625rem solid ${palette.components.split.border.hover}` : undefined,
    ':hover': {
      background: palette.background.interactiveItem.hover,
    },
  }),
  nameWrapper: {
    flex: 1,
    maxWidth,
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '.5rem',
    overflow: 'hidden',
  },
  nameLeft: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
    flex: 1,
    gap: '.25rem',
    overflow: 'hidden',
  },
  nameContent: {
    marginRight: 0,
    minWidth: 0,
    width: 'auto',
    flexShrink: 1,
  },
  attachmentButton: ({ palette }) => ({
    marginTop: '0.15rem',
    marginLeft: '0.35rem',
    minWidth: '1.25rem !important',
    width: '1.25rem',
    height: '1.25rem',
    borderRadius: '1.3125rem',
    padding: '0rem !important',
    border: `0.0625rem solid ${palette.border.lines}`,
    '&:disabled': {
      color: palette.text.metrics,
    },
  }),
  attachIcon: {
    width: '0.75rem',
    height: '0.75rem',
  },
  catalogTag: ({ palette }) => ({
    flexShrink: 0,
    marginLeft: '.25rem',
    padding: '0 .375rem',
    borderRadius: '.875rem',
    border: `.0625rem solid ${palette.border.lines}`,
    color: palette.text.metrics,
  }),
  versionLabel: ({ palette }) => ({
    flexShrink: 0,
    width: 'fit-content',
    maxWidth: isBeingEdited ? 'none' : '2.5rem',
    marginRight: 0,
    color: isBeingEdited ? palette.primary.main : palette.text.primary,
  }),
  infoMessageRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: '.375rem',
    padding: '0 .75rem .25rem',
  },
  infoIcon: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: '1rem',
    height: '1rem',
    marginTop: '.0625rem',
    '& svg, & path': {
      fill: palette.icon.secondary,
    },
  }),
  attentionMessage: {
    wordBreak: 'break-word',
  },
});

export default ParticipantNormalCard;
