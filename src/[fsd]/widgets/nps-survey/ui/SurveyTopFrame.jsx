import { memo } from 'react';

import { Box, Fade } from '@mui/material';

import { FADE_TIMEOUT } from '../lib/constants';

/** Top of the window, centered. The card grows downwards and the page stays usable. */
const SurveyTopFrame = memo(props => {
  const { open, children } = props;

  const styles = surveyTopFrameStyles();

  return (
    <Fade
      in={open}
      timeout={FADE_TIMEOUT}
      unmountOnExit
    >
      <Box
        role="region"
        aria-label="Survey"
        data-testid="nps-survey-frame-top"
        sx={styles.container}
      >
        {children}
      </Box>
    </Fade>
  );
});

SurveyTopFrame.displayName = 'SurveyTopFrame';

/** @type {MuiSx} */
const surveyTopFrameStyles = () => ({
  container: {
    position: 'fixed',
    top: '1rem',
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: 1300,
    width: '42rem',
    maxWidth: 'calc(100vw - 2rem)',
  },
});

export default SurveyTopFrame;
