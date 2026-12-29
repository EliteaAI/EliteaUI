import {
  DEFAULT_REASON_MAX_LENGTH,
  DEFAULT_SURVEY_PLACEMENT,
  NPS_LAYOUT,
  NPS_SCORE_MAX,
  NPS_SCORE_MIN,
  QUESTION_TYPE,
  SCORE_BAND,
  SURVEY_PLACEMENT,
} from '../constants';

const KNOWN_PLACEMENTS = Object.values(SURVEY_PLACEMENT);

export const sortQuestions = survey =>
  (survey?.questions ?? []).slice().sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || a.id - b.id);

/** The question with the lowest position (the lowest id on a tie). */
export const getFirstQuestion = survey => sortQuestions(survey)[0] ?? null;

/** Placement is stored in the options of the first question. Anything unknown means the corner. */
export const getSurveyPlacement = survey => {
  const placement = getFirstQuestion(survey)?.options?.placement;

  return KNOWN_PLACEMENTS.includes(placement) ? placement : DEFAULT_SURVEY_PLACEMENT;
};

/**
 * The one-card layout needs a first question that is a slider from 0 to 10 with the layout flag.
 * Anything else (for example a survey saved through the API) keeps the step card.
 */
export const isNpsLayoutSurvey = survey => {
  const firstQuestion = getFirstQuestion(survey);
  const options = firstQuestion?.options;

  return (
    firstQuestion?.question_type === QUESTION_TYPE.slider &&
    options?.layout === NPS_LAYOUT &&
    options?.min === NPS_SCORE_MIN &&
    options?.max === NPS_SCORE_MAX
  );
};

export const getScoreBand = score => {
  if (score <= 6) return SCORE_BAND.low;
  if (score <= 8) return SCORE_BAND.mid;

  return SCORE_BAND.high;
};

/** Title of an open question: the one for the score range, or the question title when that is empty. */
export const getOpenQuestionTitle = (question, score) => {
  const titleForScore = score == null ? '' : question?.options?.score_titles?.[getScoreBand(score)];

  return typeof titleForScore === 'string' && titleForScore.trim() ? titleForScore : (question?.title ?? '');
};

export const getOpenQuestionMaxLength = question => {
  const maxLength = question?.options?.max_length;

  return Number.isInteger(maxLength) && maxLength > 0 ? maxLength : DEFAULT_REASON_MAX_LENGTH;
};

const getEmptyAnswer = question => {
  if (question.question_type === QUESTION_TYPE.checkbox) return [];

  return '';
};

/**
 * One item for every question. A skipped question is an empty string (an empty list for checkbox), never
 * null: the report would print "[object Object]" for null.
 */
export const buildNpsPayload = (sortedQuestions, answers) =>
  sortedQuestions.map((question, index) => {
    const answer = answers.get(question.id);
    const isScoreQuestion = index === 0;

    if (answer === undefined || answer === null) {
      return { question_id: question.id, answer: getEmptyAnswer(question) };
    }

    // The score and any other slider are sent as numbers
    if (isScoreQuestion || question.question_type === QUESTION_TYPE.slider) {
      return { question_id: question.id, answer: Number(answer) };
    }

    return { question_id: question.id, answer };
  });

/**
 * A survey waits while a platform banner is open in the same place, or in the center (the banner there
 * blocks the whole page). A banner in another place does not hold it back.
 */
export const shouldHoldSurvey = (surveyPlacement, bannerPlacement) => {
  if (!bannerPlacement) return false;

  return bannerPlacement === surveyPlacement || bannerPlacement === SURVEY_PLACEMENT.center;
};
