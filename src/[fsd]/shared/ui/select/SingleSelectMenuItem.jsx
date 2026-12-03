import { memo } from 'react';

import { Box, ListItemIcon, MenuItem, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';

import AppLink from '@/[fsd]/shared/ui/app-link';
import { TypographyWithConditionalTooltip } from '@/[fsd]/shared/ui/tooltip';
import CheckedIcon from '@/assets/checked-icon.svg?react';
import RemoveIcon from '@/assets/remove-icon.svg?react';

const SingleSelectMenuItem = memo(props => {
  const {
    option,
    isSelected,
    onClear,
    customRenderOption,
    showOptionIcon = false,
    showOptionDescription = false,
    iconPosition = 'left',
    optionsWithAvatar = false,
    menuItemIconSX,
    onDeleteOption,
    optionTextColumnSx,
    sx: muiSx,
    onClick: muiOnClick,
    ...restProps
  } = props;

  const styles = menuItemStyles(option);
  const theme = useTheme();
  const selectedBackground = isSelected ? theme.palette.background.interactiveItem.active : undefined;

  // An option with `to` is a real link, so the browser can open it in a new tab
  const hasLink = Boolean(option.to) && !option.disabled;

  const handleClick = event => {
    if (isSelected && onClear) {
      event.preventDefault();
      event.stopPropagation();
      onClear(event);
      return;
    }
    // The link is only a carrier for the href; a plain click keeps the select's own handling
    if (hasLink) event.preventDefault();
    if (muiOnClick) {
      muiOnClick(event);
    }
  };

  const renderIcon = position => {
    if (iconPosition !== position) return null;
    const rightSx = position === 'right' ? { marginRight: '0rem', marginLeft: '0.5rem' } : {};
    const iconSx = optionsWithAvatar
      ? [styles.menuItemIconWithAvatar, rightSx]
      : [styles.menuItemIcon, menuItemIconSX, rightSx];
    return <ListItemIcon sx={iconSx}>{option.icon}</ListItemIcon>;
  };

  const renderTextBlock = () => {
    const primaryLabel = showOptionIcon
      ? `${option.label}${option.date ? ' - ' + option.date : ''}`
      : option.label;
    const fullTitle = `${primaryLabel}${option.description ? ' — ' + option.description : ''}`;

    if (!showOptionDescription) {
      return (
        <TypographyWithConditionalTooltip
          title={primaryLabel}
          placement="top"
          variant="labelMedium"
          color="text.secondary"
          sx={styles.optionLabel}
        >
          {primaryLabel}
        </TypographyWithConditionalTooltip>
      );
    }

    return (
      <Box
        sx={[styles.optionTextColumn, optionTextColumnSx].filter(Boolean)}
        title={fullTitle}
      >
        <TypographyWithConditionalTooltip
          title={primaryLabel}
          placement="top"
          variant="labelMedium"
          color="text.secondary"
          sx={styles.optionLabelPrimaryWithDescription}
        >
          {primaryLabel}
        </TypographyWithConditionalTooltip>
        {option?.description && (
          <Typography
            variant="bodySmall"
            color="text.secondary"
            sx={styles.optionDescriptionLine}
          >
            {option.description}
          </Typography>
        )}
      </Box>
    );
  };

  const renderContent = () => {
    if (customRenderOption) return customRenderOption(option, isSelected);
    if (showOptionIcon) {
      return (
        <Box sx={[styles.iconContainer, showOptionDescription && styles.iconContainerWithDescription]}>
          {renderIcon('left')}
          {renderTextBlock()}
          {renderIcon('right')}
        </Box>
      );
    }
    return renderTextBlock();
  };

  return (
    <MenuItem
      {...(hasLink ? { component: AppLink, to: option.to } : {})}
      {...restProps}
      data-testid={option.testId ?? `select-option-${option.value}`}
      sx={[
        muiSx,
        styles.menuItem,
        selectedBackground && { background: `${selectedBackground} !important` },
        option.style,
      ]}
      onClick={handleClick}
    >
      {renderContent()}
      {option.canDelete && onDeleteOption ? (
        <ListItemIcon
          sx={[styles.menuItemIcon, styles.menuItemSelectedIcon, styles.deleteIcon]}
          onClick={e => {
            e.stopPropagation();
            onDeleteOption(option.value);
          }}
        >
          <RemoveIcon />
        </ListItemIcon>
      ) : (
        isSelected && (
          <ListItemIcon sx={[styles.menuItemIcon, styles.menuItemSelectedIcon]}>
            <CheckedIcon />
          </ListItemIcon>
        )
      )}
    </MenuItem>
  );
});

SingleSelectMenuItem.displayName = 'SingleSelectMenuItem';

/** @type {MuiSx} */
const menuItemStyles = option => ({
  menuItem: ({ palette }) => ({
    justifyContent: 'space-between',
    alignItems: 'center',
    '&:hover #show-on-hover': {
      display: 'flex',
    },
    // `dividerAfter` separates this option from the next, like the divider under an action row
    borderBottom:
      option.variant === 'action' || option.dividerAfter ? `0.0625rem solid ${palette.border.lines}` : 'none',
  }),
  iconContainer: {
    display: 'flex',
    alignItems: 'center !important',
    gap: '0.5rem',
  },
  iconContainerWithDescription: {
    alignItems: 'flex-start',
  },
  optionTextColumn: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.125rem',
    alignItems: 'flex-start',
    flex: 1,
    minWidth: 0,
    maxWidth: 'inherit',
  },
  optionLabel: {
    whiteSpaceCollapse: 'preserve',
    maxWidth: 'inherit',
    width: '100%',
  },
  optionLabelPrimaryWithDescription: {
    whiteSpaceCollapse: 'preserve',
    maxWidth: '100%',
    width: '100%',
  },
  optionDescriptionLine: {
    whiteSpaceCollapse: 'preserve',
    maxWidth: '100%',
  },
  menuItemIconWithAvatar: {
    width: '1rem',
    height: '1rem',
    fontSize: '1rem',
    marginRight: '0.5rem',
    minWidth: '1rem !important',
    '& svg': {
      fontSize: '1rem',
      color: 'text.secondary',
    },
  },
  menuItemIcon: {
    width: '1rem',
    height: '1rem',
    fontSize: '1rem',
    minWidth: '1rem !important',
    '& svg': {
      fontSize: '1rem',
      color: 'text.secondary',
    },
  },
  menuItemSelectedIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: '0rem',
    marginLeft: '1rem',
  },
  deleteIcon: {
    cursor: 'pointer',
  },
});

export default SingleSelectMenuItem;
