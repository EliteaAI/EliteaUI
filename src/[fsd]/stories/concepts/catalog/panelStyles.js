// The group titles of the concept's filter panel, as the team's Folders title (FolderSection.jsx › folderSectionStyles)
export const panelTitleStyle = ({ palette }) => ({
  color: palette.text.primary,
  textTransform: 'uppercase',
  fontWeight: 500,
  fontSize: '.75rem',
  lineHeight: '1rem',
  letterSpacing: '6%',
});

// A choice row of the panel («Created by», «Used by»): FolderItem.jsx › folderItemStyles, without the folder icon and
// the ⋯ menu
export const panelChoiceRowStyle =
  isSelected =>
  ({ palette }) => {
    const folder = palette.components.folder;
    const isDark = palette.mode === 'dark';
    const base = {
      display: 'flex',
      alignItems: 'center',
      height: '2.5rem',
      padding: '0.625rem 0.5rem 0.625rem 1rem',
      borderRadius: '0.625rem',
      boxSizing: 'border-box',
      cursor: 'pointer',
      position: 'relative',
      backgroundColor: isSelected ? folder.background.active : folder.background.default,
    };
    if (isDark) {
      if (isSelected) return { ...base, border: `0.0625rem solid ${folder.border.active}` };
      return {
        ...base,
        border: '0.0625rem solid transparent',
        '&::before': {
          content: '""',
          position: 'absolute',
          inset: 0,
          borderRadius: 'inherit',
          padding: '0.0625rem',
          background: folder.border.gradient,
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
          pointerEvents: 'none',
        },
        '&:hover': { border: `0.0625rem solid ${folder.border.hover}`, '&::before': { display: 'none' } },
      };
    }
    if (isSelected) {
      return {
        ...base,
        outline: `0.0625rem solid ${folder.border.active}`,
        outlineOffset: '-0.0625rem',
        boxShadow: folder.shadow,
      };
    }
    return {
      ...base,
      boxShadow: folder.shadow,
      '&:hover': { outline: `0.0625rem solid ${folder.border.hover}`, outlineOffset: '-0.0625rem' },
    };
  };

// A hover card that lists several lines (the agents that use a skill): the ground, line and corners of the Explore
// menu's list (ExploreMenu.jsx › paper), in place of the one-line tooltip's plate. Goes into a tooltip's slotProps.
export const conceptHoverCardStyle = ({ palette }) => ({
  maxWidth: '20rem',
  padding: '0.75rem',
  borderRadius: '0.75rem',
  border: `0.0625rem solid ${palette.border.lines}`,
  backgroundColor: palette.background.default.secondary,
  color: palette.text.primary,
  boxShadow: palette.components.tagEditor.shadow,
});
