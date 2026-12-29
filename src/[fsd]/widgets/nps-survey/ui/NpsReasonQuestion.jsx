import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { getOpenQuestionMaxLength, getOpenQuestionTitle } from '../lib/helpers';
import TextQuestion from './TextQuestion';

/**
 * Open question of the one-card layout: the title follows the score, the helper text is the same for
 * every score, and a counter shows how much of the character limit is used.
 */
const NpsReasonQuestion = memo(props => {
  const { question, score, selectedAnswer, onTextChange, testId } = props;

  const styles = npsReasonQuestionStyles();

  const title = getOpenQuestionTitle(question, score);
  const helperText = question.options?.description?.trim();
  const maxLength = getOpenQuestionMaxLength(question);
  const value = selectedAnswer ?? '';

  return (
    <Box sx={styles.container}>
      <Box sx={styles.heading}>
        <Typography sx={styles.title}>{title}</Typography>
        {helperText && (
          <Typography
            sx={styles.helperText}
            data-testid="nps-survey-reason-helper"
          >
            {helperText}
          </Typography>
        )}
      </Box>
      <TextQuestion
        question={question}
        selectedAnswer={value}
        onTextChange={onTextChange}
        maxLength={maxLength}
        ariaLabel={title}
        testId={testId}
      />
      <Typography
        sx={styles.counter}
        data-testid="nps-survey-reason-counter"
      >
        {value.length} / {maxLength}
      </Typography>
    </Box>
  );
});

NpsReasonQuestion.displayName = 'NpsReasonQuestion';

/** @type {MuiSx} */
const npsReasonQuestionStyles = () => ({
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    width: '100%',
  },
  heading: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  title: ({ palette }) => ({
    fontFamily: '"Montserrat", sans-serif',
    fontWeight: 600,
    fontSize: '0.875rem',
    lineHeight: '1.5rem',
    color: palette.text.alwaysDark,
  }),
  helperText: ({ palette }) => ({
    fontFamily: '"Montserrat", sans-serif',
    fontWeight: 500,
    fontSize: '0.75rem',
    lineHeight: '1rem',
    color: palette.components.npsSurvey.text.label,
  }),
  counter: ({ palette }) => ({
    alignSelf: 'flex-end',
    fontFamily: '"Montserrat", sans-serif',
    fontWeight: 500,
    fontSize: '0.75rem',
    lineHeight: '1rem',
    color: palette.components.npsSurvey.text.label,
  }),
});

export default NpsReasonQuestion;
