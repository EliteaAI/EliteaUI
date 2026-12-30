// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import darkPalette from '@/darkPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import ScoreButton from '../ScoreButton';

const theme = createTheme({ palette: darkPalette });

const renderButton = props =>
  render(
    <ThemeProvider theme={theme}>
      <ScoreButton
        score={7}
        onClick={vi.fn()}
        testId="score-7"
        {...props}
      />
    </ThemeProvider>,
  );

afterEach(cleanup);

describe('ScoreButton', () => {
  it('reports its pressed state without an aria label (the step card)', () => {
    renderButton({ isSelected: true });

    expect(screen.getByTestId('score-7')).toHaveAttribute('aria-pressed', 'true');
  });

  it('reports that it is not pressed when it is not selected', () => {
    renderButton({ isSelected: false, ariaLabel: 'Score 7 of 10' });

    expect(screen.getByTestId('score-7')).toHaveAttribute('aria-pressed', 'false');
  });

  it('passes its score to the click handler', () => {
    const onClick = vi.fn();
    renderButton({ isSelected: false, onClick });

    fireEvent.click(screen.getByTestId('score-7'));

    expect(onClick).toHaveBeenCalledWith(7);
  });
});
