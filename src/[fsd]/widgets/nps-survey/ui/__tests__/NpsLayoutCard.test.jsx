// @vitest-environment jsdom
import { useState } from 'react';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import darkPalette from '@/darkPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import NpsLayoutCard from '../NpsLayoutCard';

vi.mock('@/[fsd]/shared/lib/hooks', async importOriginal => ({
  ...(await importOriginal()),
  useToast: () => ({ toastError: vi.fn(), toastInfo: vi.fn() }),
}));

const theme = createTheme({ palette: darkPalette });

const questions = [
  {
    id: 1,
    position: 0,
    question_type: 'slider',
    title: 'How likely are you to recommend?',
    options: {
      min: 0,
      max: 10,
      min_label: 'Not at all likely',
      max_label: 'Extremely likely',
      layout: 'nps',
    },
  },
  {
    id: 2,
    position: 1,
    question_type: 'open',
    title: 'Main reason',
    options: {
      description: 'Your words go to the team.',
      placeholder: 'Example: usage per run',
      max_length: 20,
      score_titles: { low: 'We are sorry', mid: 'What would make it 9?', high: 'Great to hear' },
    },
  },
  { id: 3, position: 2, question_type: 'radio', title: 'Kind', options: { choices: ['Idea', 'Bug'] } },
  {
    id: 4,
    position: 3,
    question_type: 'checkbox',
    title: 'Area',
    options: { choices: ['Agents', 'Models'] },
  },
];

// Small stateful wrapper so the card behaves as it does inside the widget
const Harness = props => {
  const {
    onSubmit = vi.fn(),
    onDismiss = vi.fn(),
    dismissible = true,
    canDismiss,
    isSubmitting = false,
    list = questions,
  } = props;
  const [answers, setAnswers] = useState(new Map());

  const set = (id, value) => setAnswers(prev => new Map(prev).set(id, value));
  const toggle = (id, value) =>
    setAnswers(prev => {
      const next = new Map(prev);
      if (next.get(id) === value) next.delete(id);
      else next.set(id, value);
      return next;
    });
  const toggleMany = (id, value) =>
    setAnswers(prev => {
      const next = new Map(prev);
      const current = next.get(id) ?? [];
      next.set(id, current.includes(value) ? current.filter(v => v !== value) : [...current, value]);
      return next;
    });

  return (
    <ThemeProvider theme={theme}>
      <NpsLayoutCard
        canDismiss={canDismiss ?? dismissible}
        sortedQuestions={list}
        answers={answers}
        canSubmit={answers.has(list[0].id)}
        isSubmitting={isSubmitting}
        onSelectScore={set}
        onToggleRadio={toggle}
        onToggleCheckbox={toggleMany}
        onTextChange={set}
        onSubmit={onSubmit}
        onDismiss={onDismiss}
      />
    </ThemeProvider>
  );
};

afterEach(() => cleanup());

describe('NpsLayoutCard', () => {
  it('opens with only the score question, both labels, Not now and a disabled Submit', () => {
    render(<Harness />);

    expect(screen.getByText('How likely are you to recommend?')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Score \d+ of 10$/ })).toHaveLength(11);
    expect(screen.getByText('Not at all likely')).toBeInTheDocument();
    expect(screen.getByText('Extremely likely')).toBeInTheDocument();
    expect(screen.getByTestId('nps-survey-dismiss-button')).toBeInTheDocument();
    expect(screen.getByTestId('nps-survey-submit-button')).toBeDisabled();
    expect(screen.queryByTestId('nps-survey-reason-input')).not.toBeInTheDocument();
    expect(screen.queryByText('Kind')).not.toBeInTheDocument();
  });

  it('shows the other questions and enables Submit after a score', () => {
    render(<Harness />);

    fireEvent.click(screen.getByTestId('nps-survey-score-9-button'));

    expect(screen.getByTestId('nps-survey-score-9-button')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('nps-survey-reason-input')).toBeInTheDocument();
    expect(screen.getByText('Kind')).toBeInTheDocument();
    expect(screen.getByText('Area')).toBeInTheDocument();
    expect(screen.getByTestId('nps-survey-submit-button')).toBeEnabled();
  });

  it('announces the extra questions once, after the first score', () => {
    render(<Harness />);

    expect(screen.getByRole('status')).toHaveTextContent('');

    fireEvent.click(screen.getByTestId('nps-survey-score-4-button'));

    expect(screen.getByRole('status')).toHaveTextContent(
      'More questions are shown below. All of them are optional.',
    );
  });

  it('accepts score 0 and shows the title for 0 to 6', () => {
    render(<Harness />);

    fireEvent.click(screen.getByTestId('nps-survey-score-0-button'));

    expect(screen.getByText('We are sorry')).toBeInTheDocument();
    expect(screen.getByTestId('nps-survey-submit-button')).toBeEnabled();
  });

  it.each([
    [6, 'We are sorry'],
    [7, 'What would make it 9?'],
    [8, 'What would make it 9?'],
    [9, 'Great to hear'],
    [10, 'Great to hear'],
  ])('score %i shows the title %s and the same helper text', (score, title) => {
    render(<Harness />);

    fireEvent.click(screen.getByTestId(`nps-survey-score-${score}-button`));

    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.getByTestId('nps-survey-reason-helper')).toHaveTextContent('Your words go to the team.');
  });

  it('keeps the text and the chips when the score changes, and only the title changes', () => {
    render(<Harness />);

    fireEvent.click(screen.getByTestId('nps-survey-score-9-button'));
    fireEvent.change(screen.getByTestId('nps-survey-reason-input'), { target: { value: 'Fast' } });
    fireEvent.click(screen.getByTestId('nps-survey-q3-0-chip'));
    fireEvent.click(screen.getByTestId('nps-survey-q4-1-chip'));
    fireEvent.click(screen.getByTestId('nps-survey-score-2-button'));

    expect(screen.getByText('We are sorry')).toBeInTheDocument();
    expect(screen.getByTestId('nps-survey-reason-input')).toHaveValue('Fast');
    expect(screen.getByTestId('nps-survey-q3-0-chip')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('nps-survey-q4-1-chip')).toHaveAttribute('aria-pressed', 'true');
  });

  it('uses the question title when the title for the range is empty, and no helper gap without helper text', () => {
    const list = structuredClone(questions);
    list[1].options.score_titles.high = '';
    list[1].options.description = '';

    render(<Harness list={list} />);
    fireEvent.click(screen.getByTestId('nps-survey-score-10-button'));

    expect(screen.getByText('Main reason')).toBeInTheDocument();
    expect(screen.queryByTestId('nps-survey-reason-helper')).not.toBeInTheDocument();
  });

  it('shows the placeholder and a counter, and limits the text', () => {
    render(<Harness />);
    fireEvent.click(screen.getByTestId('nps-survey-score-9-button'));

    const input = screen.getByTestId('nps-survey-reason-input');

    expect(input).toHaveAttribute('placeholder', 'Example: usage per run');
    expect(input).toHaveAttribute('maxlength', '20');
    expect(screen.getByTestId('nps-survey-reason-counter')).toHaveTextContent('0 / 20');

    fireEvent.change(input, { target: { value: 'hello' } });

    expect(screen.getByTestId('nps-survey-reason-counter')).toHaveTextContent('5 / 20');
  });

  it('uses 600 as the limit when the survey saved none', () => {
    const list = structuredClone(questions);
    delete list[1].options.max_length;

    render(<Harness list={list} />);
    fireEvent.click(screen.getByTestId('nps-survey-score-9-button'));

    expect(screen.getByTestId('nps-survey-reason-counter')).toHaveTextContent('0 / 600');
  });

  it('selects one radio chip at a time and clears a chip that is selected again', () => {
    render(<Harness />);
    fireEvent.click(screen.getByTestId('nps-survey-score-9-button'));

    const idea = screen.getByTestId('nps-survey-q3-0-chip');
    const bug = screen.getByTestId('nps-survey-q3-1-chip');

    expect(idea).toHaveAttribute('aria-pressed', 'false');
    expect(bug).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(idea);
    fireEvent.click(bug);
    expect(idea).toHaveAttribute('aria-pressed', 'false');
    expect(bug).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(bug);
    expect(bug).toHaveAttribute('aria-pressed', 'false');
  });

  it('allows several checkbox chips and clears one when selected again', () => {
    render(<Harness />);
    fireEvent.click(screen.getByTestId('nps-survey-score-9-button'));

    fireEvent.click(screen.getByTestId('nps-survey-q4-0-chip'));
    fireEvent.click(screen.getByTestId('nps-survey-q4-1-chip'));
    expect(screen.getByTestId('nps-survey-q4-0-chip')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('nps-survey-q4-1-chip')).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByTestId('nps-survey-q4-0-chip'));
    expect(screen.getByTestId('nps-survey-q4-0-chip')).toHaveAttribute('aria-pressed', 'false');
  });

  it('shows an extra slider question as an optional row with its own scale', () => {
    const list = [
      ...questions,
      {
        id: 5,
        position: 4,
        question_type: 'slider',
        title: 'Docs quality',
        options: { min: 1, max: 5, min_label: 'Poor', max_label: 'Great' },
      },
    ];

    render(<Harness list={list} />);
    fireEvent.click(screen.getByTestId('nps-survey-score-9-button'));

    expect(screen.getByText('Docs quality')).toBeInTheDocument();
    expect(screen.getByTestId('nps-survey-q5-1-chip')).toBeInTheDocument();
    expect(screen.getByTestId('nps-survey-q5-5-chip')).toBeInTheDocument();
    expect(screen.queryByTestId('nps-survey-q5-6-chip')).not.toBeInTheDocument();
    expect(screen.getByTestId('nps-survey-submit-button')).toBeEnabled();
  });

  it('calls Submit and Not now', () => {
    const onSubmit = vi.fn();
    const onDismiss = vi.fn();

    render(
      <Harness
        onSubmit={onSubmit}
        onDismiss={onDismiss}
      />,
    );
    fireEvent.click(screen.getByTestId('nps-survey-score-9-button'));
    fireEvent.click(screen.getByTestId('nps-survey-submit-button'));
    fireEvent.click(screen.getByTestId('nps-survey-dismiss-button'));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('disables Not now while the answer is being sent', () => {
    render(<Harness isSubmitting />);

    expect(screen.getByTestId('nps-survey-dismiss-button')).toBeDisabled();
  });

  it('shows Not now on a survey that is not dismissible once the hook allows closing it', () => {
    render(
      <Harness
        dismissible={false}
        canDismiss
      />,
    );

    expect(screen.getByTestId('nps-survey-dismiss-button')).toBeInTheDocument();
  });

  it('has no Not now button when the survey is not dismissible', () => {
    render(<Harness dismissible={false} />);

    expect(screen.queryByTestId('nps-survey-dismiss-button')).not.toBeInTheDocument();
  });
});
