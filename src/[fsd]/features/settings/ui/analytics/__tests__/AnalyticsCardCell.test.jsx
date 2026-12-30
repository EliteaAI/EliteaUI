// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';

import { ThemeProvider, alpha, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import AnalyticsCardCell from '../card/AnalyticsCardCell';

// The shared EllipsisTypography measures its text with ResizeObserver, which jsdom does not provide
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const { palette } = createTheme(getDesignTokens('light'));

const ROW = { name: 'QA5-Hub-OLD', agentId: 347 };

const kindColumn = (overrides = {}) => ({
  format: row => row.name,
  kind: () => 'tool',
  link: row => row.agentId,
  ...overrides,
});

const getHref = id => `/agents/all/${id}`;

// The icon is the first thing in the cell: the cell renders nothing around the name with its icon
const renderCell = props => {
  const { container } = render(
    <ThemeProvider theme={createTheme(getDesignTokens('light'))}>
      <MemoryRouter>
        <AnalyticsCardCell
          row={ROW}
          {...props}
        />
      </MemoryRouter>
    </ThemeProvider>,
  );
  return container.firstElementChild.firstElementChild;
};

describe('AnalyticsCardCell icon colour', () => {
  afterEach(() => cleanup());

  it('makes the icon primary at 30 % opacity beside a name that is a link', () => {
    const icon = renderCell({ column: kindColumn(), getHref });

    expect(screen.getByRole('link', { name: 'QA5-Hub-OLD' })).toHaveAttribute('href', '/agents/all/347');
    expect(icon).toHaveStyle({ color: alpha(palette.primary.main, 0.3) });
  });

  it('keeps the icon grey beside a name the column gives no link target', () => {
    const icon = renderCell({ column: kindColumn({ link: () => undefined }), getHref });

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(icon).toHaveStyle({ color: palette.icon.default });
  });

  it('keeps the icon grey beside a name when the table builds no hrefs', () => {
    const icon = renderCell({ column: kindColumn() });

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(icon).toHaveStyle({ color: palette.icon.default });
  });

  it('keeps the icon grey beside a name when the column has no link at all', () => {
    const icon = renderCell({ column: kindColumn({ link: undefined }), getHref });

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(icon).toHaveStyle({ color: palette.icon.default });
  });
});
