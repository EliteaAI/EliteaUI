// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import darkPalette from '@/darkPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('@/[fsd]/shared/ui/icon', () => ({ EntityIcon: () => null }));
vi.mock('@/routes', async importOriginal => ({ ...(await importOriginal()), getBasename: () => '' }));

const { default: ToolItemCard } = await import('../ToolItemCard');

const theme = createTheme({ palette: darkPalette });

const renderCard = props =>
  render(
    <ThemeProvider theme={theme}>
      <ToolItemCard
        item={{ id: 5, name: 'summarizer' }}
        entityType="skill"
        {...props}
      />
    </ThemeProvider>,
  );

describe('ToolItemCard open in new tab', () => {
  afterEach(cleanup);

  it('opens the item in a new tab', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderCard();
    fireEvent.click(screen.getByRole('button'));
    expect(open).toHaveBeenCalledTimes(1);
    expect(open.mock.calls[0][0]).toContain('/skills/all/5');
    open.mockRestore();
  });

  it('cannot be opened when the host says the item has no page', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderCard({ openDisabled: true });
    expect(screen.getByRole('button')).toBeDisabled();
    fireEvent.click(screen.getByRole('button'));
    expect(open).not.toHaveBeenCalled();
    open.mockRestore();
  });
});
