import { memo, useCallback } from 'react';

import { Box, Collapse, Typography } from '@mui/material';

import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_COLORS, BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';

import {
  NPS_MORE_QUESTIONS_ANNOUNCEMENT,
  NPS_SCORE_MAX,
  NPS_SCORE_MIN,
  QUESTION_TYPE,
  VISUALLY_HIDDEN,
} from '../lib/constants';
import NpsChipQuestion from './NpsChipQuestion';
import NpsReasonQuestion from './NpsReasonQuestion';
import NpsSliderQuestion from './NpsSliderQuestion';
import ScoreButton from './ScoreButton';

/**
 * The one-card survey: it opens with the score question only. After a score is picked, the other
 * questions appear below, all optional, and the user submits once.
 */
const NpsLayoutCard = memo(props => {
  const {
    survey,
    sortedQuestions,
    answers,
    canSubmit,
    isSubmitting,
    onSelectScore,
    onToggleRadio,
    onToggleCheckbox,
    onTextChange,
    onSubmit,
    onDismiss,
  } = props;

  const styles = npsLayoutCardStyles();

  const [scoreQuestion, ...otherQuestions] = sortedQuestions;
  const score = answers.get(scoreQuestion.id);
  const hasScore = score !== undefined && score !== null;

  const min = scoreQuestion.options?.min ?? NPS_SCORE_MIN;
  const max = scoreQuestion.options?.max ?? NPS_SCORE_MAX;
  const scores = Array.from({ length: max - min + 1 }, (_, index) => min + index);
  const firstOpenQuestionId = otherQuestions.find(q => q.question_type === QUESTION_TYPE.text)?.id;

  const handleSelectScore = useCallback(
    value => onSelectScore(scoreQuestion.id, value),
    [onSelectScore, scoreQuestion.id],
  );

  const renderQuestion = question => {
    switch (question.question_type) {
      case QUESTION_TYPE.text:
        return (
          <NpsReasonQuestion
            question={question}
            score={score}
            selectedAnswer={answers.get(question.id)}
            onTextChange={onTextChange}
            testId={
              question.id === firstOpenQuestionId
                ? 'nps-survey-reason-input'
                : `nps-survey-q${question.id}-input`
            }
          />
        );
      case QUESTION_TYPE.radio:
        return (
          <NpsChipQuestion
            question={question}
            selectedAnswer={answers.get(question.id)}
            onToggle={onToggleRadio}
          />
        );
      case QUESTION_TYPE.checkbox:
        return (
          <NpsChipQuestion
            question={question}
            selectedAnswer={answers.get(question.id)}
            onToggle={onToggleCheckbox}
          />
        );
      case QUESTION_TYPE.slider:
        return (
          <NpsSliderQuestion
            question={question}
            selectedAnswer={answers.get(question.id)}
            onToggle={onToggleRadio}
          />
        );
      default:
        return null;
    }
  };

  return (
    <Box
      sx={styles.card}
      data-testid="nps-survey-card"
    >
      <Box sx={styles.scrollArea}>
        <Box sx={styles.scoreSection}>
          <Typography sx={styles.title}>{scoreQuestion.title}</Typography>
          <Box sx={styles.scoresSection}>
            <Box sx={styles.scoresRow}>
              {scores.map(value => (
                <ScoreButton
                  key={value}
                  score={value}
                  isSelected={score === value}
                  onClick={handleSelectScore}
                  ariaLabel={`Score ${value} of ${max}`}
                  testId={`nps-survey-score-${value}-button`}
                />
              ))}
            </Box>
            <Box sx={styles.labelsRow}>
              <Typography sx={styles.label}>{scoreQuestion.options?.min_label ?? ''}</Typography>
              <Typography sx={styles.label}>{scoreQuestion.options?.max_label ?? ''}</Typography>
            </Box>
          </Box>
        </Box>

        {/* Empty until the first score, so a screen reader announces it once */}
        <Box
          role="status"
          sx={VISUALLY_HIDDEN}
        >
          {hasScore && otherQuestions.length > 0 ? NPS_MORE_QUESTIONS_ANNOUNCEMENT : ''}
        </Box>

        <Collapse
          in={hasScore && otherQuestions.length > 0}
          unmountOnExit
        >
          <Box sx={styles.otherQuestions}>
            {otherQuestions.map(question => (
              <Box
                key={question.id}
                sx={styles.questionItem}
              >
                {renderQuestion(question)}
              </Box>
            ))}
          </Box>
        </Collapse>
      </Box>

      <Box sx={styles.actionsRow}>
        {survey.dismissible && (
          <Button.BaseBtn
            variant={BUTTON_VARIANTS.elitea}
            color={BUTTON_COLORS.secondary}
            onClick={onDismiss}
            data-testid="nps-survey-dismiss-button"
            sx={styles.notNowBtn}
          >
            Not now
          </Button.BaseBtn>
        )}
        <Button.BaseBtn
          variant={BUTTON_VARIANTS.elitea}
          color={BUTTON_COLORS.primary}
          onClick={onSubmit}
          disabled={!canSubmit}
          loading={isSubmitting}
          data-testid="nps-survey-submit-button"
          sx={styles.submitBtn}
        >
          Submit
        </Button.BaseBtn>
      </Box>
    </Box>
  );
});

NpsLayoutCard.displayName = 'NpsLayoutCard';

/** @type {MuiSx} */
const npsLayoutCardStyles = () => ({
  card: ({ palette }) => ({
    position: 'relative',
    paddingTop: '1rem',
    paddingBottom: '1.5rem',
    paddingLeft: '1.5rem',
    paddingRight: '1.5rem',
    borderRadius: '1rem',
    background: palette.components.npsSurvey.background,
    border: `0.0625rem solid ${palette.components.npsSurvey.border}`,
    width: '100%',
    boxSizing: 'border-box',
    // The questions scroll and the buttons stay visible, even in a short window
    maxHeight: 'calc(100vh - 3rem)',
    display: 'flex',
    flexDirection: 'column',
    gap: '1.25rem',
  }),
  scrollArea: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '1.25rem',
    // room for the keyboard focus ring of the buttons
    padding: '0.25rem',
    margin: '-0.25rem',
  },
  scoreSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    alignItems: 'center',
    width: '100%',
  },
  title: ({ palette }) => ({
    fontFamily: '"Montserrat", sans-serif',
    fontWeight: 600,
    fontSize: '0.875rem',
    lineHeight: '1.5rem',
    color: palette.text.alwaysDark,
    textAlign: 'center',
    width: '100%',
  }),
  scoresSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
    width: '100%',
  },
  scoresRow: {
    display: 'flex',
    gap: '0.25rem',
    flexWrap: 'wrap',
  },
  labelsRow: {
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
  otherQuestions: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.25rem',
    // the first question is separated from the score by the scroll area gap
    paddingTop: '0.25rem',
  },
  questionItem: {
    width: '100%',
  },
  actionsRow: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '0.75rem',
    alignItems: 'center',
    width: '100%',
  },
  notNowBtn: ({ palette }) => ({
    background: palette.components.npsSurvey.button.secondary.default,
    color: palette.text.alwaysDark,
    '&:hover': {
      background: palette.components.npsSurvey.button.secondary.hover,
    },
    '&:active': {
      background: palette.components.npsSurvey.button.secondary.pressed,
      border: 'none',
    },
  }),
  submitBtn: ({ palette }) => ({
    background: palette.components.npsSurvey.button.primary.default,
    color: palette.text.alwaysWhite,
    '&:hover': {
      background: palette.components.npsSurvey.button.primary.hover,
    },
    '&:active': {
      background: palette.components.npsSurvey.button.primary.pressed,
    },
    '&:disabled': {
      background: palette.components.npsSurvey.button.primary.disabled,
      color: palette.text.alwaysWhite,
    },
  }),
});

export default NpsLayoutCard;
