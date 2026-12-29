// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import darkPalette from '@/darkPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

import NpsSurveyCard from '../NpsSurveyCard';

const theme = createTheme({ palette: darkPalette });

const firstQuestion = {
  id: 1,
  title: 'First question',
  question_type: 'radio',
  options: { options: ['A', 'B'] },
};
const secondQuestion = {
  id: 2,
  title: 'Second question',
  question_type: 'radio',
  options: { options: ['C', 'D'] },
};

const renderCard = (currentQuestion, isSubmitting = false) => (
  <ThemeProvider theme={theme}>
    <NpsSurveyCard
      currentQuestion={currentQuestion}
      currentQuestionIndex={0}
      totalQuestions={2}
      selectedAnswer={null}
      allAnswered={false}
      canDismiss
      isSubmitting={isSubmitting}
      onSelectAnswer={vi.fn()}
      onToggleCheckbox={vi.fn()}
      onTextChange={vi.fn()}
      onNextQuestion={vi.fn()}
      onSubmit={vi.fn()}
      onDismiss={vi.fn()}
    />
  </ThemeProvider>
);

afterEach(cleanup);

describe('NpsSurveyCard', () => {
  it('starts the next question at its title, not where the previous one was scrolled to', async () => {
    const { rerender } = render(renderCard(firstQuestion));
    // The title sits in the question box, which sits in the scrolling box
    const scrollArea = screen.getByText('First question').parentElement.parentElement;
    let scrollTop = 120;
    Object.defineProperty(scrollArea, 'scrollTop', {
      configurable: true,
      get: () => scrollTop,
      set: value => {
        scrollTop = value;
      },
    });

    rerender(renderCard(secondQuestion));

    await waitFor(() => expect(screen.getByText('Second question')).toBeInTheDocument());
    expect(scrollTop).toBe(0);
  });

  it('disables Not now while the answer is being sent', () => {
    render(renderCard(firstQuestion, true));

    expect(screen.getByRole('button', { name: 'Not now' })).toBeDisabled();
  });
});
