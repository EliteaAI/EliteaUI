// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import IWModalEntityToolkitsField from '../IWModalEntityToolkitsField';

const renderField = toolkits =>
  render(
    <ThemeProvider theme={createTheme(getDesignTokens('dark'))}>
      <IWModalEntityToolkitsField toolkits={toolkits} />
    </ThemeProvider>,
  );

describe('IWModalEntityToolkitsField', () => {
  afterEach(() => cleanup());

  it('labels a pipeline tool "Pipeline" and an agent tool "Agent"', () => {
    renderField([
      { type: 'application', name: 'subagent1' },
      { type: 'application', agent_type: 'pipeline', name: 'sample pipeline' },
    ]);

    expect(screen.getAllByTestId('iw-toolkit-type-label').map(label => label.textContent)).toEqual([
      'Agent',
      'Pipeline',
    ]);
  });
});
