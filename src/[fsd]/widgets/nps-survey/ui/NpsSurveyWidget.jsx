import { memo, useCallback, useEffect, useRef, useState } from 'react';

import { useSelector } from 'react-redux';

import { Box, Fade } from '@mui/material';

import { selectActiveBannerPlacement } from '@/slices/settings';

import { FADE_TIMEOUT, PHASE } from '../lib/constants';
import { shouldHoldSurvey } from '../lib/helpers';
import { useNpsSurvey } from '../lib/hooks';
import NpsLayoutCard from './NpsLayoutCard';
import NpsSurveyCard from './NpsSurveyCard';
import NpsSurveyThankYou from './NpsSurveyThankYou';
import SurveyPlacementFrame from './SurveyPlacementFrame';

const NpsSurveyWidget = memo(() => {
  const {
    activeSurvey,
    sortedQuestions,
    currentQuestion,
    currentQuestionIndex,
    totalQuestions,
    selectedAnswer,
    answers,
    canSubmit,
    isNpsLayout,
    surveyPlacement,
    phase,
    isSubmitting,
    handleSelectAnswer,
    handleSelectScore,
    handleToggleRadio,
    handleToggleCheckbox,
    handleTextChange,
    handleNextQuestion,
    handleSubmit,
    handleDismiss,
  } = useNpsSurvey();

  // A platform banner in the same place as the survey (or in the center) takes the spot; the survey waits
  // until that banner is closed. A banner in another place does not hold it back
  const bannerPlacement = useSelector(selectActiveBannerPlacement);

  const [contentVisible, setContentVisible] = useState(true);
  const [showingThankYou, setShowingThankYou] = useState(false);

  const surveyRef = useRef(null);
  const questionRef = useRef(null);
  const selectedAnswerRef = useRef(null);
  const placementRef = useRef(surveyPlacement);
  const isNpsLayoutRef = useRef(isNpsLayout);
  const sortedQuestionsRef = useRef(sortedQuestions);

  if (activeSurvey) {
    surveyRef.current = activeSurvey;
    // Keep the last survey's values while the card fades out after the survey is gone
    placementRef.current = surveyPlacement;
    isNpsLayoutRef.current = isNpsLayout;
    sortedQuestionsRef.current = sortedQuestions;
  }
  if (currentQuestion) questionRef.current = currentQuestion;
  if (contentVisible) selectedAnswerRef.current = selectedAnswer;

  const isHeld = shouldHoldSurvey(placementRef.current, bannerPlacement);
  const isVisible = (phase === PHASE.active || phase === PHASE.thankyou) && !isHeld;

  useEffect(() => {
    if (phase === PHASE.thankyou && !showingThankYou) setContentVisible(false);

    if (phase === PHASE.active) {
      setShowingThankYou(false);
      setContentVisible(true);
    }
  }, [phase, showingThankYou]);

  const handleContentExited = useCallback(() => {
    if (phase === PHASE.thankyou) {
      setShowingThankYou(true);
      setContentVisible(true);
    }
  }, [phase]);

  const renderCard = () => {
    if (!surveyRef.current) return null;

    if (isNpsLayoutRef.current) {
      return (
        <NpsLayoutCard
          survey={surveyRef.current}
          sortedQuestions={sortedQuestionsRef.current}
          answers={answers}
          canSubmit={canSubmit}
          isSubmitting={isSubmitting}
          onSelectScore={handleSelectScore}
          onToggleRadio={handleToggleRadio}
          onToggleCheckbox={handleToggleCheckbox}
          onTextChange={handleTextChange}
          onSubmit={handleSubmit}
          onDismiss={handleDismiss}
        />
      );
    }

    if (!questionRef.current) return null;

    return (
      <NpsSurveyCard
        survey={surveyRef.current}
        currentQuestion={questionRef.current}
        currentQuestionIndex={currentQuestionIndex}
        totalQuestions={totalQuestions}
        selectedAnswer={selectedAnswerRef.current}
        allAnswered={canSubmit}
        isSubmitting={isSubmitting}
        onSelectAnswer={handleSelectAnswer}
        onToggleCheckbox={handleToggleCheckbox}
        onTextChange={handleTextChange}
        onNextQuestion={handleNextQuestion}
        onSubmit={handleSubmit}
        onDismiss={handleDismiss}
      />
    );
  };

  return (
    <SurveyPlacementFrame
      placement={placementRef.current}
      open={isVisible}
    >
      <Fade
        in={contentVisible}
        timeout={FADE_TIMEOUT}
        onExited={handleContentExited}
      >
        <Box>{showingThankYou ? <NpsSurveyThankYou /> : renderCard()}</Box>
      </Fade>
    </SurveyPlacementFrame>
  );
});

NpsSurveyWidget.displayName = 'NpsSurveyWidget';

export default NpsSurveyWidget;
