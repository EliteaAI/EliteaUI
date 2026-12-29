import { memo, useCallback } from 'react';

import { Box, Dialog, DialogActions, DialogContent, DialogTitle, Typography, useTheme } from '@mui/material';

import { ModalConstants } from '@/[fsd]/shared/lib/constants';
import { ModalHelpers } from '@/[fsd]/shared/lib/helpers';
import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import CloseIcon from '@/components/Icons/CloseIcon';

const BaseModal = memo(props => {
  const {
    open,
    title,
    titleIcon,
    onClose,
    onConfirm,
    content,
    actions,
    hideSections = false,
    titleVariant = 'headingSmall',
    sx = {},
    onKeyDown,
    dialogSx = {},
    variant = ModalConstants.MODAL_VARIANT.complex,
    fullscreen = false,
    headerActions,
    confirmButtonText = 'Confirm',
    cancelButtonText = 'Cancel',
    alarm = false,
    confirming = false,
    'data-testid': dataTestId,
    titleTestId,
    closeButtonTestId,
    confirmButtonTestId,
    cancelButtonTestId,
    footer,
    showCloseButton = true,
    disableBackdropClose = false,
    ariaLabel,
  } = props;

  const theme = useTheme();

  const isSimple = variant === ModalConstants.MODAL_VARIANT.simple;
  const isFullscreen = variant === ModalConstants.MODAL_VARIANT.complex && fullscreen;

  const handleKeyDown = useCallback(
    event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose?.();
      }
      onKeyDown?.(event);
    },
    [onClose, onKeyDown],
  );

  const handleDialogClose = useCallback(
    (event, reason) => {
      if (disableBackdropClose && reason === 'backdropClick') return;
      onClose?.(event, reason);
    },
    [disableBackdropClose, onClose],
  );

  const hasActions = !!(actions || onConfirm);
  const styles = modalStyles({ isSimple, isFullscreen, hideSections, hasActions });

  const renderIconType = typeIcon => {
    const Icon = ModalConstants.MODAL_ICONS[typeIcon];
    if (!Icon) return null;

    return (
      <Icon style={styles.typeIcon(theme.palette.icon[ModalConstants.MODAL_ICON_COLOR_KEYS[typeIcon]])} />
    );
  };

  const renderTitle = () => {
    if (typeof title === 'string') {
      return (
        <Typography
          variant={titleVariant}
          color="text.secondary"
        >
          {title}
        </Typography>
      );
    }
    return title;
  };

  const renderActions = () => {
    if (actions) return actions;
    if (!onConfirm) return null;

    return (
      <>
        {onClose && (
          <Button.BaseBtn
            variant={BUTTON_VARIANTS.elitea}
            color={BUTTON_COLORS.secondary}
            onClick={onClose}
            autoFocus
            data-testid={cancelButtonTestId}
          >
            {cancelButtonText}
          </Button.BaseBtn>
        )}
        <Button.BaseBtn
          variant={BUTTON_VARIANTS.elitea}
          color={alarm ? BUTTON_COLORS.alarm : BUTTON_COLORS.primary}
          onClick={onConfirm}
          autoFocus={!onClose}
          disabled={confirming}
          data-testid={confirmButtonTestId}
        >
          {confirmButtonText}
        </Button.BaseBtn>
      </>
    );
  };

  return (
    <Dialog
      open={!!open}
      aria-labelledby="alert-dialog-title"
      aria-describedby="alert-dialog-description"
      maxWidth={false}
      data-testid={dataTestId}
      slotProps={{
        paper: {
          sx: [styles.dialogPaper, sx],
          // The paper is the element with the dialog role. An explicit name replaces the two label links,
          // which point to ids that no element in this modal carries
          ...(ariaLabel && {
            'aria-label': ariaLabel,
            'aria-labelledby': undefined,
            'aria-describedby': undefined,
          }),
        },
      }}
      onClose={handleDialogClose}
      onKeyDown={handleKeyDown}
    >
      <DialogTitle
        id="variables-dialog-title"
        sx={styles.dialogTitle}
      >
        <Box
          data-testid={titleTestId}
          sx={styles.titleWrapper}
        >
          {isSimple && titleIcon && renderIconType(titleIcon)}
          {renderTitle()}
        </Box>
        <Box sx={styles.headerRight}>
          {!isSimple && headerActions}
          {showCloseButton && (
            <Button.BaseBtn
              variant={BUTTON_VARIANTS.tertiary}
              aria-label="Close"
              data-testid={closeButtonTestId}
              startIcon={<CloseIcon />}
              onClick={onClose}
              sx={styles.closeButton}
            />
          )}
        </Box>
      </DialogTitle>

      <DialogContent sx={[styles.dialogContent, dialogSx].flat().filter(Boolean)}>{content}</DialogContent>
      {(actions || onConfirm) && !isFullscreen && (
        <DialogActions sx={styles.dialogActions}>{renderActions()}</DialogActions>
      )}
      {footer}
    </Dialog>
  );
});

BaseModal.displayName = 'BaseModal';

/** @type {MuiSx} */
const modalStyles = ({ isSimple, isFullscreen, hideSections, hasActions }) => ({
  // SVGR icon: plain style object, not sx.
  typeIcon: color => ({
    width: ModalConstants.MODAL_ICON_SIZE.width,
    height: ModalConstants.MODAL_ICON_SIZE.height,
    color,
  }),
  dialogPaper: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    width: isFullscreen ? '80vw' : isSimple ? '31.25rem' : '37.5rem',
    maxWidth: isFullscreen ? '80vw' : '60%',
    borderRadius: '1rem',
    border: `0.0625rem solid ${palette.border.lines}`,
    background: isSimple ? palette.background.default.secondary : palette.background.default.tertiary,
    ...(isFullscreen && {
      height: 'calc(100vh - 10rem)',
    }),
  }),
  titleWrapper: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    minWidth: 0,
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  closeButton: {
    '& .MuiButton-startIcon': {
      width: '1.35rem',
      height: '1.35rem',
    },
    '& .MuiButton-startIcon > svg': {
      width: '1.35rem',
      height: '1.35rem',
    },
  },
  dialogTitle: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: '3.75rem',
    gap: '0.5rem',
  },
  dialogContent: ({ palette }) => ({
    width: '100%',
    overflow: 'auto',
    maxHeight: isFullscreen ? 'none' : 'calc(100vh - 23.75rem)',
    boxSizing: 'border-box',
    padding: ModalHelpers.getContentPadding(isFullscreen, isSimple),
    overflowY: 'scroll',
    gap: '1rem',
    color: palette.text.secondary,
    ...(isFullscreen && {
      flex: 1,
      minHeight: 0,
    }),

    ...(isSimple || hideSections
      ? { background: 'transparent' }
      : {
          background: palette.background.default.secondary,
          borderTop: `.0625rem solid ${palette.border.lines}`,
          ...(hasActions && { borderBottom: `.0625rem solid ${palette.border.lines}` }),
        }),
  }),
  dialogActions: ({ palette }) => ({
    justifyContent: 'flex-end',
    alignSelf: 'flex-end',
    alignItems: 'center',
    flexDirection: 'row',
    padding: '.75rem 1.5rem !important',
    '& > :not(style) ~ :not(style)': {
      marginLeft: 0,
    },
    gap: '.75rem',
    height: '3.75rem',
    ...(isSimple && {
      background: palette.background.default.secondary,
    }),
  }),
});

export default BaseModal;
