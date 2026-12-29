import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useDispatch } from 'react-redux';

import { useToastHandlers } from '@/[fsd]/shared/lib/hooks';
import { useDismissSurveyMutation, useGetCurrentSurveysQuery, useSubmitSurveyResponseMutation } from '@/api';
import { eliteaApi } from '@/api/eliteaApi.js';

import { TAG_CURRENT_SURVEYS } from '../../api';
import { NPS_SUBMIT_ERROR_MESSAGE, NPS_THANK_YOU_DELAY_MS, PHASE } from '../constants';
import { buildNpsPayload, getSurveyPlacement, isNpsLayoutSurvey, sortQuestions } from '../helpers';

const useNpsSurvey = () => {
  const dispatch = useDispatch();
  // Mounted on every page: the handlers only, so the page's own toast position is left alone
  const { toastError } = useToastHandlers();
  const thankYouTimerRef = useRef(null);
  // The loading flag of the mutation updates one render late, so a fast second click would pass it
  const submittingRef = useRef(false);

  const [phase, setPhase] = useState(PHASE.idle);
  const [answers, setAnswers] = useState(new Map());

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  // After a failed submit the user can always close the card, also when the survey has no "Not now"
  const [hasSubmitFailed, setHasSubmitFailed] = useState(false);

  // "Not now" is saved on the server; this list only covers the current page session
  const [dismissedIds, setDismissedIds] = useState([]);

  const { data: surveys = [] } = useGetCurrentSurveysQuery();
  const [submitSurveyResponse, { isLoading: isSubmitting }] = useSubmitSurveyResponseMutation();
  const [dismissSurveyRequest] = useDismissSurveyMutation();

  const activeSurvey = useMemo(
    () => surveys.find(s => !dismissedIds.includes(s.id)) ?? null,
    [surveys, dismissedIds],
  );

  const prevSurveyIdRef = useRef(activeSurvey?.id);

  const sortedQuestions = useMemo(() => sortQuestions(activeSurvey), [activeSurvey]);

  const isNpsLayout = useMemo(() => isNpsLayoutSurvey(activeSurvey), [activeSurvey]);
  const surveyPlacement = useMemo(() => getSurveyPlacement(activeSurvey), [activeSurvey]);

  const totalQuestions = sortedQuestions.length;
  const canDismiss = Boolean(activeSurvey?.dismissible) || hasSubmitFailed;
  const currentQuestion = sortedQuestions[currentQuestionIndex] ?? null;
  const selectedAnswer = currentQuestion ? (answers.get(currentQuestion.id) ?? null) : null;
  const allAnswered = totalQuestions > 0 && answers.size >= totalQuestions;

  // The one-card layout only asks for the score; the step card needs every question answered
  const canSubmit = isNpsLayout ? answers.has(sortedQuestions[0]?.id) : allAnswered;

  useEffect(() => {
    if (phase === PHASE.thankyou) return;
    if (activeSurvey && phase === PHASE.idle) setPhase(PHASE.active);
    if (!activeSurvey && phase === PHASE.active) setPhase(PHASE.hidden);
  }, [activeSurvey, phase]);

  useEffect(() => {
    if (activeSurvey?.id === prevSurveyIdRef.current) return;

    prevSurveyIdRef.current = activeSurvey?.id;

    if (phase === PHASE.thankyou) return;

    setAnswers(new Map());
    setCurrentQuestionIndex(0);
    setHasSubmitFailed(false);
  }, [activeSurvey?.id, phase]);

  useEffect(
    () => () => {
      if (thankYouTimerRef.current) clearTimeout(thankYouTimerRef.current);
    },
    [],
  );

  const transitionAfterThankYou = useCallback(
    surveyId => {
      thankYouTimerRef.current = setTimeout(() => {
        setDismissedIds(prev => [...prev, surveyId]);
        setAnswers(new Map());
        setCurrentQuestionIndex(0);
        dispatch(eliteaApi.util.invalidateTags([TAG_CURRENT_SURVEYS]));
        setPhase(prev => {
          if (prev !== PHASE.thankyou) return prev;
          return PHASE.idle;
        });
      }, NPS_THANK_YOU_DELAY_MS);
    },
    [dispatch],
  );

  const handleSelectAnswer = useCallback(
    (questionId, answer) => {
      setAnswers(prev => {
        const next = new Map(prev);
        next.set(questionId, answer);
        return next;
      });

      setCurrentQuestionIndex(prev => {
        if (prev < sortedQuestions.length - 1) return prev + 1;

        return prev;
      });
    },
    [sortedQuestions],
  );

  // One-card layout: picking (or changing) the score must not move to another step
  const handleSelectScore = useCallback((questionId, score) => {
    setAnswers(prev => {
      const next = new Map(prev);
      next.set(questionId, score);
      return next;
    });
  }, []);

  // Radio chips (and an optional second slider): selecting the chosen value again clears it
  const handleToggleRadio = useCallback((questionId, value) => {
    setAnswers(prev => {
      const next = new Map(prev);

      if (next.get(questionId) === value) next.delete(questionId);
      else next.set(questionId, value);

      return next;
    });
  }, []);

  const handleToggleCheckbox = useCallback((questionId, value) => {
    setAnswers(prev => {
      const next = new Map(prev);
      const current = Array.isArray(next.get(questionId)) ? [...next.get(questionId)] : [];
      const index = current.indexOf(value);

      if (index >= 0) current.splice(index, 1);
      else current.push(value);

      if (current.length > 0) next.set(questionId, current);
      else next.delete(questionId);

      return next;
    });
  }, []);

  const handleTextChange = useCallback((questionId, text) => {
    setAnswers(prev => {
      const next = new Map(prev);
      if (text.trim().length > 0) next.set(questionId, text);
      else next.delete(questionId);

      return next;
    });
  }, []);

  const handleNextQuestion = useCallback(() => {
    setCurrentQuestionIndex(prev => {
      if (prev < sortedQuestions.length - 1) return prev + 1;
      return prev;
    });
  }, [sortedQuestions]);

  const handleSubmit = useCallback(async () => {
    if (!activeSurvey || !canSubmit || submittingRef.current) return;

    submittingRef.current = true;

    const payload = isNpsLayout
      ? buildNpsPayload(sortedQuestions, answers)
      : sortedQuestions.map(q => ({
          question_id: q.id,
          answer: answers.get(q.id),
        }));

    try {
      await submitSurveyResponse({
        surveyId: activeSurvey.id,
        answers: payload,
      }).unwrap();

      setHasSubmitFailed(false);
      setPhase(PHASE.thankyou);
      transitionAfterThankYou(activeSurvey.id);
    } catch {
      // The card stays open with every answer kept, so the user can try again or close it
      setHasSubmitFailed(true);
      toastError(NPS_SUBMIT_ERROR_MESSAGE);
    } finally {
      submittingRef.current = false;
    }
  }, [
    activeSurvey,
    canSubmit,
    isNpsLayout,
    sortedQuestions,
    answers,
    submitSurveyResponse,
    transitionAfterThankYou,
    toastError,
  ]);

  const handleDismiss = useCallback(async () => {
    // A submit in flight would finish on whatever survey is shown by then
    if (!activeSurvey || submittingRef.current) return;

    const surveyId = activeSurvey.id;
    const nextDismissed = [...dismissedIds, surveyId];
    const shouldSave = activeSurvey.dismissible;

    // Close first: the card closes and stays closed until the next page load even when saving fails
    setDismissedIds(nextDismissed);
    setAnswers(new Map());
    setCurrentQuestionIndex(0);
    setHasSubmitFailed(false);

    const nextSurvey = surveys.find(s => !nextDismissed.includes(s.id)) ?? null;
    setPhase(nextSurvey ? PHASE.active : PHASE.hidden);

    // A survey without "Not now" is closed only for this page session: the admin wants it answered, so it
    // comes back at the next page load
    if (!shouldSave) return;

    try {
      await dismissSurveyRequest({ surveyId }).unwrap();
    } catch {
      // No error is shown for a failed "Not now"
    }
  }, [activeSurvey, dismissedIds, surveys, dismissSurveyRequest]);

  return {
    activeSurvey,
    sortedQuestions,
    currentQuestion,
    currentQuestionIndex,
    totalQuestions,
    selectedAnswer,
    answers,
    allAnswered,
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
  };
};

export default useNpsSurvey;
