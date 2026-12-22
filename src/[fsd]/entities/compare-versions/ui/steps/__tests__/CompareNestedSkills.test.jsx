// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import darkPalette from '@/darkPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

const { default: CompareNestedSkills } = await import('../CompareNestedSkills');

const theme = createTheme({ palette: darkPalette });

const skill = (overrides = {}) => ({
  entityType: 'skill',
  name: 'Writer',
  matchKey: 'skill:Writer',
  version_id: 1,
  version_name: 'v1',
  instructions: 'Write well',
  run_settings: null,
  files: [],
  ...overrides,
});

const renderSkills = (leftSkills, rightSkills, comparePinnedVersion = false) =>
  render(
    <ThemeProvider theme={theme}>
      <CompareNestedSkills
        leftSkills={leftSkills}
        rightSkills={rightSkills}
        comparePinnedVersion={comparePinnedVersion}
      />
    </ThemeProvider>,
  );

describe('CompareNestedSkills', () => {
  afterEach(() => cleanup());

  it('renders nothing when neither side has skills', () => {
    const { container } = renderSkills([], []);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows No differences for a skill with the same content on both sides', () => {
    renderSkills([skill()], [skill()]);
    expect(screen.getByTestId('compare-nested-skill-status-left-skill:Writer')).toHaveTextContent(
      'No differences',
    );
    expect(screen.getByTestId('compare-nested-skill-status-right-skill:Writer')).toHaveTextContent(
      'No differences',
    );
  });

  it('shows Changed on both sides when only the instructions of a skill differ', () => {
    renderSkills([skill()], [skill({ instructions: 'Write badly' })]);
    expect(screen.getByTestId('compare-nested-skill-status-left-skill:Writer')).toHaveTextContent('Changed');
    expect(screen.getByTestId('compare-nested-skill-status-right-skill:Writer')).toHaveTextContent('Changed');
  });

  it('shows Changed when only a run setting of a skill differs', () => {
    renderSkills(
      [skill({ run_settings: { ignore_project_context: false, llm_settings: { reasoning_effort: 'low' } } })],
      [
        skill({
          run_settings: { ignore_project_context: false, llm_settings: { reasoning_effort: 'high' } },
        }),
      ],
    );
    expect(screen.getByTestId('compare-nested-skill-status-left-skill:Writer')).toHaveTextContent('Changed');
  });

  it('shows the version each side has attached', () => {
    renderSkills([skill({ version_name: 'v1' })], [skill({ version_name: 'v2' })]);
    expect(screen.getByText('Skill version: v1')).toBeInTheDocument();
    expect(screen.getByText('Skill version: v2')).toBeInTheDocument();
  });

  it('marks a different attached version as Changed for the same agent, where versions are pinned', () => {
    renderSkills([skill({ version_id: 1 })], [skill({ version_id: 2 })], true);
    expect(screen.getByTestId('compare-nested-skill-status-left-skill:Writer')).toHaveTextContent('Changed');
  });

  it('does not count a different version as a change for a public comparison', () => {
    renderSkills([skill({ version_id: 1 })], [skill({ version_id: 2 })], false);
    expect(screen.getByTestId('compare-nested-skill-status-left-skill:Writer')).toHaveTextContent(
      'No differences',
    );
  });

  it('says a skill is only on its side, and shows the other side as not present', () => {
    renderSkills([skill({ name: 'Mine', matchKey: 'skill:Mine' })], []);
    expect(screen.getByTestId('compare-nested-skill-status-left-skill:Mine')).toHaveTextContent(
      'Only on this side',
    );
    expect(screen.getByText('Not present on this side.')).toBeInTheDocument();
  });
});
