// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import darkPalette from '@/darkPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import NpsSurveyWidget from '../NpsSurveyWidget';

const mocks = vi.hoisted(() => ({
  bannerPlacement: null,
  survey: null,
}));

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ settings: { activeBannerPlacement: mocks.bannerPlacement } }),
}));

vi.mock('../../lib/hooks', () => ({
  useNpsSurvey: () => {
    const survey = mocks.survey;
    const sortedQuestions = survey.questions;

    return {
      activeSurvey: survey,
      sortedQuestions,
      currentQuestion: sortedQuestions[0],
      currentQuestionIndex: 0,
      totalQuestions: sortedQuestions.length,
      selectedAnswer: null,
      answers: new Map(),
      canSubmit: false,
      isNpsLayout: sortedQuestions[0].options?.layout === 'nps',
      surveyPlacement: sortedQuestions[0].options?.placement ?? 'bottom_right',
      phase: 'active',
      isSubmitting: false,
      handleSelectAnswer: vi.fn(),
      handleSelectScore: vi.fn(),
      handleToggleRadio: vi.fn(),
      handleToggleCheckbox: vi.fn(),
      handleTextChange: vi.fn(),
      handleNextQuestion: vi.fn(),
      handleSubmit: vi.fn(),
      handleDismiss: vi.fn(),
    };
  },
}));

const theme = createTheme({ palette: darkPalette });

const makeSurvey = (options, layout = 'nps') => ({
  id: 1,
  dismissible: true,
  questions: [
    {
      id: 10,
      position: 0,
      question_type: 'slider',
      title: 'Score',
      options: {
        min: 0,
        max: 10,
        min_label: 'No',
        max_label: 'Yes',
        ...(layout ? { layout } : {}),
        ...options,
      },
    },
  ],
});

const renderWidget = () =>
  render(
    <ThemeProvider theme={theme}>
      <NpsSurveyWidget />
    </ThemeProvider>,
  );

beforeEach(() => {
  mocks.bannerPlacement = null;
  mocks.survey = makeSurvey({});
});

afterEach(() => cleanup());

describe('NpsSurveyWidget', () => {
  it('shows the one-card layout in the corner by default', () => {
    renderWidget();

    expect(screen.getByTestId('nps-survey-frame-bottom_right')).toBeInTheDocument();
    expect(screen.getByTestId('nps-survey-card')).toBeInTheDocument();
  });

  it('shows the step card for a survey without the layout flag', () => {
    mocks.survey = makeSurvey({}, null);
    renderWidget();

    expect(screen.queryByTestId('nps-survey-card')).not.toBeInTheDocument();
    expect(screen.getByText('Score')).toBeInTheDocument();
  });

  it('places the survey where its first question says', () => {
    mocks.survey = makeSurvey({ placement: 'top' });
    renderWidget();

    expect(screen.getByTestId('nps-survey-frame-top')).toBeInTheDocument();
  });

  it('waits for a corner banner when the survey is in the corner', () => {
    mocks.bannerPlacement = 'bottom_right';
    renderWidget();

    expect(screen.queryByTestId('nps-survey-card')).not.toBeInTheDocument();
  });

  it('is not held back by a banner in another place', () => {
    mocks.bannerPlacement = 'top';
    renderWidget();

    expect(screen.getByTestId('nps-survey-card')).toBeInTheDocument();
  });

  it('waits for a banner in the center, wherever the survey is', () => {
    mocks.bannerPlacement = 'center';
    mocks.survey = makeSurvey({ placement: 'top' });
    renderWidget();

    expect(screen.queryByTestId('nps-survey-card')).not.toBeInTheDocument();
  });

  it('waits for a top banner when the survey is at the top', () => {
    mocks.bannerPlacement = 'top';
    mocks.survey = makeSurvey({ placement: 'top' });
    renderWidget();

    expect(screen.queryByTestId('nps-survey-card')).not.toBeInTheDocument();
  });
});
