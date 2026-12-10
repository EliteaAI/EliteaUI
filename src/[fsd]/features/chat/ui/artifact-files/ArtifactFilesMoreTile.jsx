import { memo } from 'react';

import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import { Box, ButtonBase, Typography } from '@mui/material';

import { Text } from '@/[fsd]/shared/ui';

const ArtifactFilesMoreTile = memo(props => {
  const { href, text } = props;

  const styles = artifactFilesMoreTileStyles();

  return (
    <ButtonBase
      component="a"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="artifact-file-tiles-truncation"
      aria-label="View all in Artifacts"
      sx={styles.root}
    >
      <Box sx={styles.icon}>
        <MoreHorizIcon sx={styles.dots} />
      </Box>
      <Box sx={styles.text}>
        <Text.EllipsisTypography
          variant="bodyMedium"
          sx={styles.title}
        >
          View all in Artifacts
        </Text.EllipsisTypography>
        <Typography
          noWrap
          color="text.primary"
          variant="bodySmall"
        >
          {text}
        </Typography>
      </Box>
    </ButtonBase>
  );
});

ArtifactFilesMoreTile.displayName = 'ArtifactFilesMoreTile';

/** @type {MuiSx} */
const artifactFilesMoreTileStyles = () => ({
  // The same card as a file tile
  root: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: '0.75rem',
    width: '22rem',
    maxWidth: '100%',
    padding: '0.375rem 0.75rem',
    borderRadius: '0.5rem',
    border: '0.0625rem solid transparent',
    backgroundColor: palette.background.interactiveItem.hover,
    cursor: 'pointer',
    textDecoration: 'none',
  }),
  icon: {
    width: '1rem',
    height: '1rem',
    flexShrink: 0,
  },
  dots: ({ palette }) => ({
    width: '1rem',
    height: '1rem',
    color: palette.icon.default,
  }),
  title: ({ palette }) => ({
    color: palette.text.link,
  }),
  text: {
    flex: 1,
    minWidth: 0,
    textAlign: 'left',
  },
});

export default ArtifactFilesMoreTile;
