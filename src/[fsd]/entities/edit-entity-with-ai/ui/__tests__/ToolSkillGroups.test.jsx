// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, within } from '@testing-library/react';

import ToolSkillGroups from '../ToolSkillGroups';

const ITEMS = [
  { id: 1, name: 'jira', entityType: 'toolkit' },
  { id: 2, name: 'summarizer', entityType: 'skill' },
  { id: 3, name: 'helper', entityType: 'agent' },
];

const renderGroups = items =>
  render(
    <ThemeProvider theme={createTheme()}>
      <ToolSkillGroups
        items={items}
        testIdPrefix="groups"
        renderItem={item => <span>{item.name}</span>}
      />
    </ThemeProvider>,
  );

describe('ToolSkillGroups', () => {
  afterEach(cleanup);

  it('lists tools and skills under separate headings', () => {
    renderGroups(ITEMS);

    const tools = screen.getByTestId('groups-tools');
    const skills = screen.getByTestId('groups-skills');

    expect(within(tools).getByText('Tools:')).toBeInTheDocument();
    expect(within(tools).getByText('jira')).toBeInTheDocument();
    expect(within(tools).getByText('helper')).toBeInTheDocument();
    expect(within(tools).queryByText('summarizer')).not.toBeInTheDocument();
    expect(within(skills).getByText('Skills:')).toBeInTheDocument();
    expect(within(skills).getByText('summarizer')).toBeInTheDocument();
  });

  it('uses the headings it is given', () => {
    render(
      <ThemeProvider theme={createTheme()}>
        <ToolSkillGroups
          items={ITEMS}
          toolsLabel="Suggested tools:"
          skillsLabel="Suggested skills:"
          testIdPrefix="groups"
          renderItem={item => <span>{item.name}</span>}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText('Suggested tools:')).toBeInTheDocument();
    expect(screen.getByText('Suggested skills:')).toBeInTheDocument();
  });

  it('does not show a group that has no items', () => {
    renderGroups([ITEMS[1]]);

    expect(screen.queryByTestId('groups-tools')).not.toBeInTheDocument();
    expect(screen.getByTestId('groups-skills')).toBeInTheDocument();
  });
});
