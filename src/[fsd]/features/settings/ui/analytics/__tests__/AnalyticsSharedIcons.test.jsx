// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';

import { ThemeProvider, alpha, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import AnalyticsKindIcon from '../components/AnalyticsKindIcon';
import AnalyticsNewTabLink from '../components/AnalyticsNewTabLink';
import AnalyticsPrivateChatIcon from '../components/AnalyticsPrivateChatIcon';

const renderIn = ui =>
  render(
    <ThemeProvider theme={createTheme(getDesignTokens('light'))}>
      <MemoryRouter>{ui}</MemoryRouter>
    </ThemeProvider>,
  );

describe('AnalyticsNewTabLink', () => {
  afterEach(() => cleanup());

  it('opens its target in a new tab, without handing the opener over', () => {
    renderIn(
      <AnalyticsNewTabLink
        to="/chat/7"
        label="Open chat in a new tab"
      />,
    );

    const link = screen.getByRole('link', { name: 'Open chat in a new tab' });
    expect(link).toHaveAttribute('href', '/chat/7');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});

describe('AnalyticsPrivateChatIcon', () => {
  afterEach(() => cleanup());

  it('says in words that the chat is private', () => {
    renderIn(<AnalyticsPrivateChatIcon />);

    expect(screen.getByRole('img', { name: /Private chat/ })).toBeInTheDocument();
  });
});

describe('AnalyticsKindIcon', () => {
  afterEach(() => cleanup());

  it('is an image with the label when it has one', () => {
    renderIn(
      <AnalyticsKindIcon
        kind="tool"
        label="Tool"
      />,
    );

    expect(screen.getByRole('img', { name: 'Tool' })).toBeInTheDocument();
  });

  it('is only decoration without a label', () => {
    renderIn(<AnalyticsKindIcon kind="tool" />);

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('is grey beside a plain name', () => {
    renderIn(
      <AnalyticsKindIcon
        kind="tool"
        label="Tool"
      />,
    );

    const { palette } = createTheme(getDesignTokens('light'));
    expect(screen.getByRole('img', { name: 'Tool' })).toHaveStyle({ color: palette.icon.default });
  });

  it('is the primary colour at 30 % opacity beside a linked name', () => {
    renderIn(
      <AnalyticsKindIcon
        kind="tool"
        label="Tool"
        isLinked
      />,
    );

    const { palette } = createTheme(getDesignTokens('light'));
    expect(screen.getByRole('img', { name: 'Tool' })).toHaveStyle({
      color: alpha(palette.primary.main, 0.3),
    });
  });
});
