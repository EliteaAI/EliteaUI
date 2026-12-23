// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import getDesignTokens from '@/MainTheme';
import { cleanup, render, screen } from '@testing-library/react';

import IWModalSucceedContent from '../IWModalSucceedContent';

vi.mock('@/[fsd]/entities/import-wizard/lib/hooks', () => ({
  useValidateToolkitImport: () => ({ validateToolkitImport: () => ({ isValid: true, errors: [] }) }),
}));
vi.mock('@/[fsd]/entities/import-wizard/ui/import-wizard-modal/IWModalEntityToolkitsField', () => ({
  default: () => null,
}));

const agent = { id: 1, name: 'Parent', version_details: { agent_type: 'openai', tools: [] } };
const show = (overrides, isForking = false) =>
  render(
    <ThemeProvider theme={createTheme(getDesignTokens('dark'))}>
      <IWModalSucceedContent
        data={[{ ...agent, ...overrides }]}
        skillsData={[]}
        isForking={isForking}
      />
    </ThemeProvider>,
  );

describe('IWModalSucceedContent', () => {
  afterEach(() => cleanup());

  it.each([
    [false, 'imported'],
    [true, 'forked'],
  ])('names the sub-agent the agent lacks (forking: %s)', (isForking, verb) => {
    show({ missing_sub_agents: [{ version_name: 'v2', name: 'Child' }] }, isForking);

    expect(screen.getByTestId('agent-import-missing-sub-agents').textContent).toContain(
      `"Parent" (version v2) was ${verb} without its sub-agent "Child".`,
    );
    expect(screen.getByTestId('agent-import-complete-list-agents').textContent).toBe('Parent');
  });

  it('shows no warning when nothing is missing', () => {
    show({});

    expect(screen.queryByTestId('agent-import-missing-sub-agents')).toBeNull();
  });
});
