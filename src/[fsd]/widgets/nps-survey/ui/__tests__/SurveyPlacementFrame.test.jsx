// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import darkPalette from '@/darkPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import SurveyPlacementFrame from '../SurveyPlacementFrame';

const theme = createTheme({ palette: darkPalette });

const renderFrame = props =>
  render(
    <ThemeProvider theme={theme}>
      <SurveyPlacementFrame {...props}>
        <button type="button">inside</button>
      </SurveyPlacementFrame>
    </ThemeProvider>,
  );

afterEach(() => cleanup());

describe('SurveyPlacementFrame', () => {
  it.each([
    ['top', 'nps-survey-frame-top'],
    ['bottom_right', 'nps-survey-frame-bottom_right'],
  ])('draws a %s survey without blocking the page', (placement, testId) => {
    renderFrame({ placement, open: true });

    expect(screen.getByTestId(testId)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('inside')).toBeInTheDocument();
  });

  it.each([undefined, 'left', null])('draws a survey with placement %s in the corner', placement => {
    renderFrame({ placement, open: true });

    expect(screen.getByTestId('nps-survey-frame-bottom_right')).toBeInTheDocument();
  });

  it('draws a center survey as a modal dialog', () => {
    renderFrame({ placement: 'center', open: true });

    expect(screen.getByRole('dialog', { name: 'Survey' })).toBeInTheDocument();
    expect(screen.getByText('inside')).toBeInTheDocument();
  });

  it('keeps the center dialog open on Escape and on a click outside', () => {
    renderFrame({ placement: 'center', open: true });

    const dialog = screen.getByRole('dialog');
    fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape' });
    fireEvent.click(document.querySelector('.MuiBackdrop-root'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('inside')).toBeInTheDocument();
  });

  it('draws nothing while closed', () => {
    renderFrame({ placement: 'top', open: false });

    expect(screen.queryByText('inside')).not.toBeInTheDocument();
  });
});
