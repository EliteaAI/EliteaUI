// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import ChatRecapBar from '../ChatRecapBar';

const theme = createTheme(getDesignTokens('dark'));
const RECAP = { text: 'The user plans a trip.', updated_at: '2026-12-10T10:00:00+00:00' };

const renderBar = recap =>
  render(
    <ThemeProvider theme={theme}>
      <ChatRecapBar recap={recap} />
    </ThemeProvider>,
  );

describe('ChatRecapBar', () => {
  afterEach(() => cleanup());

  it('renders nothing without a recap', () => {
    renderBar(null);
    expect(screen.queryByTestId('chat-recap-bar')).not.toBeInTheDocument();
  });

  it('starts collapsed and toggles once per click on the button', () => {
    renderBar(RECAP);
    const button = screen.getByRole('button', { name: 'Expand recap' });
    expect(button).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(button);
    expect(screen.getByRole('button', { name: 'Collapse recap' })).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Collapse recap' }));
    expect(screen.getByRole('button', { name: 'Expand recap' })).toBeInTheDocument();
  });

  it('also toggles from a click on the header', () => {
    renderBar(RECAP);
    fireEvent.click(screen.getByTestId('chat-recap-header'));
    expect(screen.getByRole('button', { name: 'Collapse recap' })).toBeInTheDocument();
  });
});
