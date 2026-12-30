// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import DotMenu from '../DotMenu';

vi.mock('react-redux', () => ({
  useSelector: select => select({ settings: { project: { id: 5 } } }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useDeleteConfirmationDisabled: () => false }));

const theme = createTheme(getDesignTokens('light'));

const renderMenu = children =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <DotMenu id="test">{children}</DotMenu>
      </MemoryRouter>
    </ThemeProvider>,
  );

const openMenu = () => fireEvent.click(screen.getByTestId('test-menu-button'));

describe('DotMenu navigation items', () => {
  afterEach(cleanup);

  it('renders an item with a target as a link that opens there, without opener access', () => {
    renderMenu([{ key: 'open', label: 'Open agent', to: '/agents/all/7', target: '_blank' }]);
    openMenu();

    const item = screen.getByTestId('open-menuitem');
    expect(item.tagName).toBe('A');
    expect(item).toHaveAttribute('href', '/5/agents/all/7');
    expect(item).toHaveAttribute('target', '_blank');
    expect(item).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('renders an item without a target as a link that stays in the tab', () => {
    renderMenu([{ key: 'open', label: 'Open agent', to: '/agents/all/7' }]);
    openMenu();

    const item = screen.getByTestId('open-menuitem');
    expect(item).toHaveAttribute('href', '/5/agents/all/7');
    expect(item).not.toHaveAttribute('target');
    expect(item).not.toHaveAttribute('rel');
  });

  it('runs the item action and closes the menu when a new-tab item is chosen', async () => {
    const onClick = vi.fn();
    renderMenu([{ key: 'open', label: 'Open agent', to: '/agents/all/7', target: '_blank', onClick }]);
    openMenu();

    fireEvent.click(screen.getByTestId('open-menuitem'));

    expect(onClick).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(screen.queryByTestId('open-menuitem')).not.toBeInTheDocument());
  });
});
