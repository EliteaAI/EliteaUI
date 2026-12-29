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
      canDismiss: survey.dismissible,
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

  it.each(['top', 'center', 'bottom_right'])('waits for a banner in its own place (%s)', place => {
    mocks.bannerPlacement = place;
    mocks.survey = makeSurvey({ placement: place });
    renderWidget();

    expect(screen.queryByTestId('nps-survey-card')).not.toBeInTheDocument();
  });

  it.each(['top', 'bottom_right'])(
    'waits for a banner in the center when the survey is in the %s place',
    place => {
      mocks.bannerPlacement = 'center';
      mocks.survey = makeSurvey({ placement: place });
      renderWidget();

      expect(screen.queryByTestId('nps-survey-card')).not.toBeInTheDocument();
    },
  );

  it('shows the corner survey while a top banner is open', () => {
    mocks.bannerPlacement = 'top';
    mocks.survey = makeSurvey({ placement: 'bottom_right' });
    renderWidget();

    expect(screen.getByTestId('nps-survey-card')).toBeInTheDocument();
  });

  it('shows the top survey while a corner banner is open', () => {
    mocks.bannerPlacement = 'bottom_right';
    mocks.survey = makeSurvey({ placement: 'top' });
    renderWidget();

    expect(screen.getByTestId('nps-survey-card')).toBeInTheDocument();
  });

  it('shows the survey when no banner is open', () => {
    mocks.bannerPlacement = null;
    renderWidget();

    expect(screen.getByTestId('nps-survey-card')).toBeInTheDocument();
  });
});
