// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { act, cleanup, renderHook } from '@testing-library/react';

import { PHASE } from '../../constants';
import useNpsSurvey from '../useNpsSurvey.hooks';

const mocks = vi.hoisted(() => ({
  surveys: [],
  submit: vi.fn(),
  dismiss: vi.fn(),
  toastError: vi.fn(),
  dispatch: vi.fn(),
  isLoading: false,
}));

vi.mock('react-redux', () => ({ useDispatch: () => mocks.dispatch }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useToastHandlers: () => ({ toastError: mocks.toastError }) }));
vi.mock('@/api/eliteaApi.js', () => ({ eliteaApi: { util: { invalidateTags: vi.fn() } } }));
vi.mock('@/api', () => ({
  useGetCurrentSurveysQuery: () => ({ data: mocks.surveys }),
  useSubmitSurveyResponseMutation: () => [mocks.submit, { isLoading: mocks.isLoading }],
  useDismissSurveyMutation: () => [mocks.dismiss],
}));
vi.mock('../../../api', () => ({ TAG_CURRENT_SURVEYS: 'CurrentSurveys' }));

const npsSurvey = (overrides = {}) => ({
  id: 5,
  dismissible: true,
  questions: [
    {
      id: 11,
      position: 0,
      question_type: 'slider',
      title: 'Score',
      options: { min: 0, max: 10, layout: 'nps', placement: 'center' },
    },
    { id: 12, position: 1, question_type: 'open', title: 'Why', options: { max_length: 600 } },
    { id: 13, position: 2, question_type: 'radio', title: 'Type', options: { choices: ['A', 'B'] } },
    { id: 14, position: 3, question_type: 'checkbox', title: 'Area', options: { choices: ['X', 'Y'] } },
  ],
  ...overrides,
});

const stepSurvey = () => ({
  id: 6,
  dismissible: true,
  questions: [
    { id: 21, position: 0, question_type: 'slider', title: 'Score', options: { min: 0, max: 10 } },
    { id: 22, position: 1, question_type: 'radio', title: 'Type', options: { choices: ['A', 'B'] } },
  ],
});

const flush = () => act(async () => {});

beforeEach(() => {
  mocks.surveys = [npsSurvey()];
  mocks.isLoading = false;
  mocks.submit.mockReset();
  mocks.dismiss.mockReset();
  mocks.toastError.mockReset();
  mocks.dispatch.mockReset();
  mocks.submit.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  mocks.dismiss.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  // Node 26 can leave jsdom without a usable localStorage, so the test brings its own
  const store = new Map();
  vi.stubGlobal('localStorage', {
    getItem: key => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: key => store.delete(key),
    clear: () => store.clear(),
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useNpsSurvey: one-card layout', () => {
  it('detects the layout and the placement from the first question', async () => {
    const { result } = renderHook(() => useNpsSurvey());
    await flush();

    expect(result.current.isNpsLayout).toBe(true);
    expect(result.current.surveyPlacement).toBe('center');
    expect(result.current.phase).toBe(PHASE.active);
  });

  it('cannot submit before a score and can submit with only the score', async () => {
    const { result } = renderHook(() => useNpsSurvey());
    await flush();

    expect(result.current.canSubmit).toBe(false);

    act(() => result.current.handleSelectScore(11, 9));

    expect(result.current.canSubmit).toBe(true);
    expect(result.current.currentQuestionIndex).toBe(0);
  });

  it('accepts score 0 as an answer', async () => {
    const { result } = renderHook(() => useNpsSurvey());
    await flush();

    act(() => result.current.handleSelectScore(11, 0));

    expect(result.current.canSubmit).toBe(true);
  });

  it('keeps the text and chips when the score changes', async () => {
    const { result } = renderHook(() => useNpsSurvey());
    await flush();

    act(() => {
      result.current.handleSelectScore(11, 9);
      result.current.handleTextChange(12, 'Fast');
      result.current.handleToggleRadio(13, 'A');
      result.current.handleToggleCheckbox(14, 'X');
    });
    act(() => result.current.handleSelectScore(11, 3));

    expect(result.current.answers.get(11)).toBe(3);
    expect(result.current.answers.get(12)).toBe('Fast');
    expect(result.current.answers.get(13)).toBe('A');
    expect(result.current.answers.get(14)).toEqual(['X']);
  });

  it('selects one radio choice at a time and clears it when selected again', async () => {
    const { result } = renderHook(() => useNpsSurvey());
    await flush();

    act(() => result.current.handleToggleRadio(13, 'A'));
    act(() => result.current.handleToggleRadio(13, 'B'));
    expect(result.current.answers.get(13)).toBe('B');

    act(() => result.current.handleToggleRadio(13, 'B'));
    expect(result.current.answers.has(13)).toBe(false);
  });

  it('submits one item for every question with empty values for skipped ones', async () => {
    const { result } = renderHook(() => useNpsSurvey());
    await flush();

    act(() => result.current.handleSelectScore(11, 9));
    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(mocks.submit).toHaveBeenCalledWith({
      surveyId: 5,
      answers: [
        { question_id: 11, answer: 9 },
        { question_id: 12, answer: '' },
        { question_id: 13, answer: '' },
        { question_id: 14, answer: [] },
      ],
    });
    expect(result.current.phase).toBe(PHASE.thankyou);
  });

  it('sends score 0 as the number 0', async () => {
    const { result } = renderHook(() => useNpsSurvey());
    await flush();

    act(() => result.current.handleSelectScore(11, 0));
    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(mocks.submit.mock.calls[0][0].answers[0]).toEqual({ question_id: 11, answer: 0 });
  });
});

describe('useNpsSurvey: submit', () => {
  it('sends only once when Submit is selected twice in a row', async () => {
    let resolveSubmit;
    mocks.submit.mockReturnValue({
      unwrap: () => new Promise(resolve => (resolveSubmit = resolve)),
    });

    const { result } = renderHook(() => useNpsSurvey());
    await flush();
    act(() => result.current.handleSelectScore(11, 8));

    let first;
    let second;
    await act(async () => {
      first = result.current.handleSubmit();
      second = result.current.handleSubmit();
    });
    await act(async () => {
      resolveSubmit({});
      await Promise.all([first, second]);
    });

    expect(mocks.submit).toHaveBeenCalledTimes(1);
  });

  it('keeps the card and the answers and shows an error toast when sending fails', async () => {
    mocks.submit.mockReturnValue({ unwrap: () => Promise.reject(new Error('boom')) });

    const { result } = renderHook(() => useNpsSurvey());
    await flush();
    act(() => {
      result.current.handleSelectScore(11, 7);
      result.current.handleTextChange(12, 'Slow');
    });
    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(mocks.toastError).toHaveBeenCalledWith('Your feedback was not sent. Try again.');
    expect(result.current.phase).toBe(PHASE.active);
    expect(result.current.answers.get(11)).toBe(7);
    expect(result.current.answers.get(12)).toBe('Slow');
  });

  it('can send again after a failure', async () => {
    mocks.submit
      .mockReturnValueOnce({ unwrap: () => Promise.reject(new Error('boom')) })
      .mockReturnValueOnce({ unwrap: () => Promise.resolve({}) });

    const { result } = renderHook(() => useNpsSurvey());
    await flush();
    act(() => result.current.handleSelectScore(11, 7));

    await act(async () => {
      await result.current.handleSubmit();
    });
    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(mocks.submit).toHaveBeenCalledTimes(2);
    expect(result.current.phase).toBe(PHASE.thankyou);
  });
});

describe('useNpsSurvey: a survey that is not dismissible', () => {
  const lockedSurvey = () => npsSurvey({ dismissible: false });

  it('cannot be closed before a submit has failed', async () => {
    mocks.surveys = [lockedSurvey()];

    const { result } = renderHook(() => useNpsSurvey());
    await flush();

    expect(result.current.canDismiss).toBe(false);
  });

  it('can be closed after a failed submit, and the answers are kept until then', async () => {
    mocks.surveys = [lockedSurvey()];
    mocks.submit.mockReturnValue({ unwrap: () => Promise.reject(new Error('boom')) });

    const { result } = renderHook(() => useNpsSurvey());
    await flush();
    act(() => result.current.handleSelectScore(11, 7));
    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(result.current.canDismiss).toBe(true);
    expect(result.current.answers.get(11)).toBe(7);
  });

  it('closes for this page session only, with nothing saved on the server', async () => {
    mocks.surveys = [lockedSurvey()];
    mocks.submit.mockReturnValue({ unwrap: () => Promise.reject(new Error('boom')) });

    const { result } = renderHook(() => useNpsSurvey());
    await flush();
    act(() => result.current.handleSelectScore(11, 7));
    await act(async () => {
      await result.current.handleSubmit();
    });
    await act(async () => {
      await result.current.handleDismiss();
    });

    expect(result.current.phase).toBe(PHASE.hidden);
    expect(mocks.dismiss).not.toHaveBeenCalled();
  });

  it('cannot be closed again after a later submit works', async () => {
    mocks.surveys = [lockedSurvey()];
    mocks.submit
      .mockReturnValueOnce({ unwrap: () => Promise.reject(new Error('boom')) })
      .mockReturnValueOnce({ unwrap: () => Promise.resolve({}) });

    const { result } = renderHook(() => useNpsSurvey());
    await flush();
    act(() => result.current.handleSelectScore(11, 7));
    await act(async () => {
      await result.current.handleSubmit();
    });
    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(result.current.canDismiss).toBe(false);
  });

  it('a dismissible survey can always be closed', async () => {
    const { result } = renderHook(() => useNpsSurvey());
    await flush();

    expect(result.current.canDismiss).toBe(true);
  });
});

describe('useNpsSurvey: Not now', () => {
  it('does nothing while an answer is being sent', async () => {
    let finishSubmit;
    mocks.submit.mockReturnValue({ unwrap: () => new Promise(resolve => (finishSubmit = resolve)) });

    const { result } = renderHook(() => useNpsSurvey());
    await flush();
    act(() => result.current.handleSelectScore(11, 7));
    let submitting;
    act(() => {
      submitting = result.current.handleSubmit();
    });

    await act(async () => {
      await result.current.handleDismiss();
    });

    expect(mocks.dismiss).not.toHaveBeenCalled();
    expect(result.current.phase).toBe(PHASE.active);
    expect(result.current.activeSurvey.id).toBe(5);

    await act(async () => {
      finishSubmit({});
      await submitting;
    });
    expect(result.current.phase).toBe(PHASE.thankyou);
  });

  it('closes the card and saves the choice on the server, not in the browser', async () => {
    const { result } = renderHook(() => useNpsSurvey());
    await flush();

    await act(async () => {
      await result.current.handleDismiss();
    });

    expect(mocks.dismiss).toHaveBeenCalledWith({ surveyId: 5 });
    expect(result.current.phase).toBe(PHASE.hidden);
    expect(localStorage.getItem('nps_survey_dismissed_ids')).toBeNull();
  });

  it('still closes the card, with no error, when saving fails', async () => {
    mocks.dismiss.mockReturnValue({ unwrap: () => Promise.reject(new Error('offline')) });

    const { result } = renderHook(() => useNpsSurvey());
    await flush();

    await act(async () => {
      await result.current.handleDismiss();
    });

    expect(result.current.phase).toBe(PHASE.hidden);
    expect(result.current.activeSurvey).toBeNull();
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it('opens the next waiting survey right after the first one is dismissed', async () => {
    mocks.surveys = [npsSurvey(), stepSurvey()];

    const { result } = renderHook(() => useNpsSurvey());
    await flush();

    await act(async () => {
      await result.current.handleDismiss();
    });

    expect(result.current.activeSurvey.id).toBe(6);
    expect(result.current.phase).toBe(PHASE.active);
  });
});

describe('useNpsSurvey: step card stays as before', () => {
  beforeEach(() => {
    mocks.surveys = [stepSurvey()];
  });

  it('is not the one-card layout and uses the corner', async () => {
    const { result } = renderHook(() => useNpsSurvey());
    await flush();

    expect(result.current.isNpsLayout).toBe(false);
    expect(result.current.surveyPlacement).toBe('bottom_right');
  });

  it('moves to the next step after a score and needs every question answered', async () => {
    const { result } = renderHook(() => useNpsSurvey());
    await flush();

    act(() => result.current.handleSelectAnswer(21, 8));

    expect(result.current.currentQuestionIndex).toBe(1);
    expect(result.current.canSubmit).toBe(false);

    act(() => result.current.handleSelectAnswer(22, 'A'));

    expect(result.current.canSubmit).toBe(true);
  });

  it('sends the answers in the old shape', async () => {
    const { result } = renderHook(() => useNpsSurvey());
    await flush();

    act(() => {
      result.current.handleSelectAnswer(21, 8);
      result.current.handleSelectAnswer(22, 'A');
    });
    await act(async () => {
      await result.current.handleSubmit();
    });

    expect(mocks.submit).toHaveBeenCalledWith({
      surveyId: 6,
      answers: [
        { question_id: 21, answer: 8 },
        { question_id: 22, answer: 'A' },
      ],
    });
  });
});
