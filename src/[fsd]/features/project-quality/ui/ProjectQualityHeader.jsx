import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import ProjectQualityAbout from './ProjectQualityAbout';

// Title, the open tab's own controls (they portal into `slot`), the page's Export and ⓘ
const ProjectQualityHeader = memo(props => {
  const { tab, slotRef, exportButton } = props;
  const styles = projectQualityHeaderStyles();

  return (
    <Box
      sx={styles.root}
      data-testid="project-quality-header"
    >
      <Typography
        variant="headingSmall"
        color="text.secondary"
      >
        Project Quality
      </Typography>
      <Box
        ref={slotRef}
        sx={styles.slot}
      />
      {exportButton}
      <ProjectQualityAbout tab={tab} />
    </Box>
  );
});

ProjectQualityHeader.displayName = 'ProjectQualityHeader';

/** @type {MuiSx} */
const projectQualityHeaderStyles = () => ({
  root: ({ palette }) => ({
    height: '3.8rem',
    minHeight: '3.8rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0 1.5rem',
    boxSizing: 'border-box',
    backgroundColor: palette.background.default.tertiary,
  }),
  slot: { marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.75rem' },
});

export default ProjectQualityHeader;
