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
    canDismiss,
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

  // The survey waits while a banner is open in its place or in the center, and appears when that banner is closed
  const bannerPlacement = useSelector(selectActiveBannerPlacement);

  const [contentVisible, setContentVisible] = useState(true);
  const [showingThankYou, setShowingThankYou] = useState(false);

  const surveyRef = useRef(null);
  const questionRef = useRef(null);
  const selectedAnswerRef = useRef(null);
  const placementRef = useRef(surveyPlacement);
  const isNpsLayoutRef = useRef(isNpsLayout);
  const sortedQuestionsRef = useRef(sortedQuestions);
  const canDismissRef = useRef(canDismiss);
  const answersRef = useRef(answers);
  const canSubmitRef = useRef(canSubmit);

  if (activeSurvey) {
    surveyRef.current = activeSurvey;
    // Keep the last survey's values while the card fades out after the survey is gone
    placementRef.current = surveyPlacement;
    isNpsLayoutRef.current = isNpsLayout;
    sortedQuestionsRef.current = sortedQuestions;
    // Closing the card clears the answers and drops the survey, so the card keeps what it showed
    canDismissRef.current = canDismiss;
    answersRef.current = answers;
    canSubmitRef.current = canSubmit;
  }
  if (currentQuestion) questionRef.current = currentQuestion;
  if (contentVisible) selectedAnswerRef.current = selectedAnswer;

  const isHeld = shouldHoldSurvey(bannerPlacement, placementRef.current);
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
          sortedQuestions={sortedQuestionsRef.current}
          answers={answersRef.current}
          canSubmit={canSubmitRef.current}
          canDismiss={canDismissRef.current}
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
        currentQuestion={questionRef.current}
        currentQuestionIndex={currentQuestionIndex}
        totalQuestions={totalQuestions}
        selectedAnswer={selectedAnswerRef.current}
        allAnswered={canSubmitRef.current}
        canDismiss={canDismissRef.current}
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
