import { memo, useCallback } from 'react';

import { Box, Typography } from '@mui/material';

import { NPS_SCORE_MAX, NPS_SCORE_MIN } from '../lib/constants';
import ScoreButton from './ScoreButton';

/** An extra slider question of the one-card layout: optional, with its own min and max. */
const NpsSliderQuestion = memo(props => {
  const { question, selectedAnswer, onToggle } = props;

  const styles = npsSliderQuestionStyles();

  const min = question.options?.min ?? NPS_SCORE_MIN;
  const max = question.options?.max ?? NPS_SCORE_MAX;
  const scores = Array.from({ length: Math.max(max - min + 1, 0) }, (_, index) => min + index);

  const handleSelect = useCallback(score => onToggle(question.id, score), [onToggle, question.id]);

  return (
    <Box sx={styles.container}>
      <Typography sx={styles.title}>{question.title}</Typography>
      <Box sx={styles.scores}>
        {scores.map(score => (
          <ScoreButton
            key={score}
            score={score}
            isSelected={selectedAnswer === score}
            onClick={handleSelect}
            ariaLabel={`${question.title}: ${score}`}
            testId={`nps-survey-q${question.id}-${score}-chip`}
          />
        ))}
      </Box>
      <Box sx={styles.labels}>
        <Typography sx={styles.label}>{question.options?.min_label ?? ''}</Typography>
        <Typography sx={styles.label}>{question.options?.max_label ?? ''}</Typography>
      </Box>
    </Box>
  );
});

NpsSliderQuestion.displayName = 'NpsSliderQuestion';

/** @type {MuiSx} */
const npsSliderQuestionStyles = () => ({
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    width: '100%',
  },
  title: ({ palette }) => ({
    fontFamily: '"Montserrat", sans-serif',
    fontWeight: 600,
    fontSize: '0.875rem',
    lineHeight: '1.5rem',
    color: palette.text.alwaysDark,
  }),
  scores: {
    display: 'flex',
    gap: '0.25rem',
    flexWrap: 'wrap',
  },
  labels: {
    display: 'flex',
    justifyContent: 'space-between',
    width: '100%',
  },
  label: ({ palette }) => ({
    fontFamily: '"Montserrat", sans-serif',
    fontWeight: 500,
    fontSize: '0.625rem',
    lineHeight: '1rem',
    color: palette.components.npsSurvey.text.label,
  }),
});

export default NpsSliderQuestion;
