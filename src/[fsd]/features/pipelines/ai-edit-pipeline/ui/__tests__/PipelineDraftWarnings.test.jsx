// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import PipelineDraftWarnings from '../PipelineDraftWarnings';

const renderWarnings = draftData =>
  render(
    <ThemeProvider theme={createTheme()}>
      <PipelineDraftWarnings draftData={draftData} />
    </ThemeProvider>,
  );

describe('PipelineDraftWarnings', () => {
  afterEach(cleanup);

  it.each([[undefined], [{}], [{ validation_result: {} }], [{ validation_result: { warnings: [] } }]])(
    'renders nothing when the draft has no warnings (%j)',
    draftData => {
      renderWarnings(draftData);

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
  );

  it('lists every warning and prefixes the ones tied to a node with its id', () => {
    renderWarnings({
      validation_result: {
        warnings: [
          { node_id: 'step_1', message: 'Missing transition' },
          { message: 'Pipeline has no end node' },
        ],
      },
    });

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/\[step_1\] Missing transition/)).toBeInTheDocument();
    expect(screen.getByText('Pipeline has no end node')).toBeInTheDocument();
  });
});
