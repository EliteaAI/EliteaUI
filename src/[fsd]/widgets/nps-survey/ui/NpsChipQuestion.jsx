import { memo, useCallback } from 'react';

import { Box, Typography } from '@mui/material';

import { QUESTION_TYPE } from '../lib/constants';
import NpsSelectableChip from './NpsSelectableChip';

/** Radio (one choice) or checkbox (several choices) question of the one-card layout, drawn as chips. */
const NpsChipQuestion = memo(props => {
  const { question, selectedAnswer, onToggle } = props;

  const styles = npsChipQuestionStyles();

  const choices = question.options?.choices ?? [];
  const isMultiple = question.question_type === QUESTION_TYPE.checkbox;
  const selectedValues = isMultiple
    ? Array.isArray(selectedAnswer)
      ? selectedAnswer
      : []
    : [selectedAnswer];

  const handleToggle = useCallback(value => onToggle(question.id, value), [onToggle, question.id]);

  return (
    <Box sx={styles.container}>
      <Typography sx={styles.title}>{question.title}</Typography>
      <Box sx={styles.chips}>
        {choices.map((choice, index) => {
          const value = typeof choice === 'string' ? choice : choice.value;
          const label = typeof choice === 'string' ? choice : choice.label;

          return (
            <NpsSelectableChip
              key={value ?? index}
              label={label}
              value={value}
              isSelected={selectedValues.includes(value)}
              onToggle={handleToggle}
              testId={`nps-survey-q${question.id}-${index}-chip`}
            />
          );
        })}
      </Box>
    </Box>
  );
});

NpsChipQuestion.displayName = 'NpsChipQuestion';

/** @type {MuiSx} */
const npsChipQuestionStyles = () => ({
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
  chips: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.5rem',
  },
});

export default NpsChipQuestion;
