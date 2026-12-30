import { memo } from 'react';

import { Box, Fade } from '@mui/material';

import { FADE_TIMEOUT } from '../lib/constants';

/** Bottom-right corner: the place of the survey before placement existed. The page stays usable. */
const SurveyCornerFrame = memo(props => {
  const { open, children } = props;

  const styles = surveyCornerFrameStyles();

  return (
    <Fade
      in={open}
      timeout={FADE_TIMEOUT}
      unmountOnExit
    >
      <Box
        role="region"
        aria-label="Survey"
        data-testid="nps-survey-frame-bottom_right"
        sx={styles.container}
      >
        {children}
      </Box>
    </Fade>
  );
});

SurveyCornerFrame.displayName = 'SurveyCornerFrame';

/** @type {MuiSx} */
const surveyCornerFrameStyles = () => ({
  container: {
    position: 'fixed',
    bottom: '1.5rem',
    right: '1.5rem',
    zIndex: 1300,
    width: '27.375rem',
    maxWidth: 'calc(100vw - 3rem)',
  },
});

export default SurveyCornerFrame;
