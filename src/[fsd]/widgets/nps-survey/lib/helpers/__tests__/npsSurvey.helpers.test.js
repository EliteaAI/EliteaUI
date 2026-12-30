import { describe, expect, it } from 'vitest';

import {
  buildNpsPayload,
  getFirstQuestion,
  getOpenQuestionMaxLength,
  getOpenQuestionTitle,
  getScoreBand,
  getSurveyPlacement,
  isNpsLayoutSurvey,
  shouldHoldSurvey,
  sortQuestions,
} from '../npsSurvey.helpers';

const scoreQuestion = (overrides = {}) => ({
  id: 1,
  position: 0,
  question_type: 'slider',
  title: 'How likely?',
  options: { min: 0, max: 10, min_label: 'No', max_label: 'Yes', layout: 'nps' },
  ...overrides,
});

const survey = (questions, overrides = {}) => ({ id: 7, dismissible: true, questions, ...overrides });

describe('getFirstQuestion', () => {
  it('returns the question with the lowest position', () => {
    const first = getFirstQuestion(
      survey([
        { id: 2, position: 3 },
        { id: 1, position: 1 },
      ]),
    );

    expect(first.id).toBe(1);
  });

  it('uses the lowest id on a tie', () => {
    const first = getFirstQuestion(
      survey([
        { id: 9, position: 0 },
        { id: 4, position: 0 },
      ]),
    );

    expect(first.id).toBe(4);
  });

  it('returns null for a survey without questions or no survey', () => {
    expect(getFirstQuestion(survey([]))).toBeNull();
    expect(getFirstQuestion(null)).toBeNull();
  });
});

describe('sortQuestions', () => {
  it('does not change the original list', () => {
    const questions = [
      { id: 2, position: 2 },
      { id: 1, position: 1 },
    ];

    sortQuestions(survey(questions));

    expect(questions.map(q => q.id)).toEqual([2, 1]);
  });
});

describe('getSurveyPlacement', () => {
  it.each(['top', 'center', 'bottom_right'])('returns the saved placement %s', placement => {
    const result = getSurveyPlacement(survey([scoreQuestion({ options: { placement } })]));

    expect(result).toBe(placement);
  });

  it('falls back to the corner when the placement is missing', () => {
    expect(getSurveyPlacement(survey([scoreQuestion()]))).toBe('bottom_right');
  });

  it('falls back to the corner for an unknown placement saved through the API', () => {
    expect(getSurveyPlacement(survey([scoreQuestion({ options: { placement: 'left' } })]))).toBe(
      'bottom_right',
    );
  });

  it('reads the placement from the first question only', () => {
    const result = getSurveyPlacement(
      survey([
        scoreQuestion({ options: { placement: 'top' } }),
        { id: 2, position: 1, question_type: 'open', options: { placement: 'center' } },
      ]),
    );

    expect(result).toBe('top');
  });

  it('falls back to the corner when there is no survey or no question', () => {
    expect(getSurveyPlacement(null)).toBe('bottom_right');
    expect(getSurveyPlacement(survey([]))).toBe('bottom_right');
  });
});

describe('isNpsLayoutSurvey', () => {
  it('is true for a first slider from 0 to 10 with the layout flag', () => {
    expect(isNpsLayoutSurvey(survey([scoreQuestion()]))).toBe(true);
  });

  it('is false without the layout flag', () => {
    const noFlag = scoreQuestion({ options: { min: 0, max: 10 } });

    expect(isNpsLayoutSurvey(survey([noFlag]))).toBe(false);
  });

  it('is false when the flagged question is not first', () => {
    const second = scoreQuestion({ id: 2, position: 1 });
    const first = { id: 1, position: 0, question_type: 'open', options: null };

    expect(isNpsLayoutSurvey(survey([first, second]))).toBe(false);
  });

  it('is false when the flagged question is not a slider', () => {
    const radio = scoreQuestion({ question_type: 'radio', options: { layout: 'nps', min: 0, max: 10 } });

    expect(isNpsLayoutSurvey(survey([radio]))).toBe(false);
  });

  it.each([
    [1, 10],
    [0, 5],
    [0, 100],
  ])('is false when the scale is %i to %i', (min, max) => {
    const question = scoreQuestion({ options: { min, max, layout: 'nps' } });

    expect(isNpsLayoutSurvey(survey([question]))).toBe(false);
  });

  it('is false for no survey, no questions or a flag with another value', () => {
    expect(isNpsLayoutSurvey(null)).toBe(false);
    expect(isNpsLayoutSurvey(survey([]))).toBe(false);
    expect(isNpsLayoutSurvey(survey([scoreQuestion({ options: { min: 0, max: 10, layout: 'x' } })]))).toBe(
      false,
    );
  });
});

describe('getScoreBand', () => {
  it.each([
    [0, 'low'],
    [6, 'low'],
    [7, 'mid'],
    [8, 'mid'],
    [9, 'high'],
    [10, 'high'],
  ])('score %i is in the %s band', (score, band) => {
    expect(getScoreBand(score)).toBe(band);
  });
});

describe('getOpenQuestionTitle', () => {
  const question = {
    title: 'Main reason',
    options: { score_titles: { low: 'Sorry', mid: 'Almost', high: 'Great' } },
  };

  it.each([
    [0, 'Sorry'],
    [6, 'Sorry'],
    [7, 'Almost'],
    [8, 'Almost'],
    [9, 'Great'],
    [10, 'Great'],
  ])('score %i shows %s', (score, expected) => {
    expect(getOpenQuestionTitle(question, score)).toBe(expected);
  });

  it('uses the question title when the title for the range is empty or blank', () => {
    const partial = { title: 'Main reason', options: { score_titles: { low: '', mid: '   ' } } };

    expect(getOpenQuestionTitle(partial, 3)).toBe('Main reason');
    expect(getOpenQuestionTitle(partial, 7)).toBe('Main reason');
    expect(getOpenQuestionTitle(partial, 10)).toBe('Main reason');
  });

  it('uses the question title when there are no score titles or no score yet', () => {
    expect(getOpenQuestionTitle({ title: 'Main reason', options: null }, 5)).toBe('Main reason');
    expect(getOpenQuestionTitle(question, undefined)).toBe('Main reason');
  });
});

describe('getOpenQuestionMaxLength', () => {
  it('uses the saved limit', () => {
    expect(getOpenQuestionMaxLength({ options: { max_length: 250 } })).toBe(250);
  });

  it.each([undefined, null, 0, -5, 1.5, '300'])('uses 600 when the saved limit is %s', value => {
    expect(getOpenQuestionMaxLength({ options: { max_length: value } })).toBe(600);
  });

  it('uses 600 when the question has no options', () => {
    expect(getOpenQuestionMaxLength({ options: null })).toBe(600);
  });
});

describe('buildNpsPayload', () => {
  const questions = [
    scoreQuestion({ id: 1 }),
    { id: 2, position: 1, question_type: 'open', title: 'Why' },
    { id: 3, position: 2, question_type: 'radio', title: 'Type' },
    { id: 4, position: 3, question_type: 'checkbox', title: 'Area' },
    { id: 5, position: 4, question_type: 'slider', title: 'Second', options: { min: 1, max: 5 } },
  ];

  it('sends the score as a number and an empty value for every skipped question', () => {
    const payload = buildNpsPayload(questions, new Map([[1, 9]]));

    expect(payload).toEqual([
      { question_id: 1, answer: 9 },
      { question_id: 2, answer: '' },
      { question_id: 3, answer: '' },
      { question_id: 4, answer: [] },
      { question_id: 5, answer: '' },
    ]);
  });

  it('sends score 0 as the number 0, not as a skipped answer', () => {
    const payload = buildNpsPayload(questions, new Map([[1, 0]]));

    expect(payload[0]).toEqual({ question_id: 1, answer: 0 });
  });

  it('sends the answers of the other questions as they are', () => {
    const answers = new Map([
      [1, 7],
      [2, 'More reports'],
      [3, 'Feature idea'],
      [4, ['Agents', 'Models']],
      [5, 3],
    ]);

    expect(buildNpsPayload(questions, answers)).toEqual([
      { question_id: 1, answer: 7 },
      { question_id: 2, answer: 'More reports' },
      { question_id: 3, answer: 'Feature idea' },
      { question_id: 4, answer: ['Agents', 'Models'] },
      { question_id: 5, answer: 3 },
    ]);
  });

  it('sends one item for every question and never null', () => {
    const payload = buildNpsPayload(questions, new Map([[1, 10]]));

    expect(payload).toHaveLength(questions.length);
    expect(payload.every(item => item.answer !== null && item.answer !== undefined)).toBe(true);
  });

  it('treats an answer stored as null like a skipped question', () => {
    const payload = buildNpsPayload(
      questions,
      new Map([
        [1, 5],
        [2, null],
      ]),
    );

    expect(payload[1]).toEqual({ question_id: 2, answer: '' });
  });
});

describe('shouldHoldSurvey', () => {
  it('does not hold the survey when no banner is open', () => {
    expect(shouldHoldSurvey(null, 'top')).toBe(false);
    expect(shouldHoldSurvey(undefined, 'bottom_right')).toBe(false);
  });

  it.each(['top', 'center', 'bottom_right'])(
    'holds a survey in the %s place for a banner in the same place',
    place => {
      expect(shouldHoldSurvey(place, place)).toBe(true);
    },
  );

  it.each(['top', 'bottom_right'])('holds every survey for a banner in the center (survey in %s)', place => {
    expect(shouldHoldSurvey('center', place)).toBe(true);
  });

  it.each([
    ['top', 'bottom_right'],
    ['top', 'center'],
    ['bottom_right', 'top'],
    ['bottom_right', 'center'],
  ])(
    'does not hold the survey for a banner in the %s place when the survey is in the %s place',
    (banner, surveyPlace) => {
      expect(shouldHoldSurvey(banner, surveyPlace)).toBe(false);
    },
  );
});
