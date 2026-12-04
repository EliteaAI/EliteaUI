// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import Breadcrumbs from '../Breadcrumbs';

const trailOptions = vi.hoisted(() => ({ current: null }));

vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useBreadcrumbTrail: options => {
    trailOptions.current = options;
    return [
      {
        key: '/runs/:runId',
        label: options.currentLabel ?? 'Run',
        to: '/runs/1',
        isCurrent: true,
        entry: {},
      },
    ];
  },
}));

const theme = createTheme({ palette: { text: { primary: '#fff', secondary: '#ccc' } } });

afterEach(() => cleanup());

describe('Breadcrumbs current label', () => {
  it('hands the label the page gives to the trail, and shows what the trail resolves', () => {
    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter>
          <Breadcrumbs
            entityName="My agent"
            currentLabel="01-08-2026, 10:00 AM"
          />
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(trailOptions.current).toEqual({ entityName: 'My agent', currentLabel: '01-08-2026, 10:00 AM' });
    expect(screen.getByTestId('breadcrumb-current')).toHaveTextContent('01-08-2026, 10:00 AM');
  });
});
