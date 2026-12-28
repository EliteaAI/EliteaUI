// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import { PUBLIC_PROJECT_ID } from '@/common/constants';
import darkPalette from '@/darkPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import SkillCard from '../SkillCard';

const mocks = vi.hoisted(() => ({
  projectId: 2,
  parentViewMode: undefined,
}));

vi.mock('@/[fsd]/features/skill/lib/hooks', () => ({
  useDetachSkill: () => ({ detachSkill: vi.fn(), isLoading: false }),
}));
vi.mock('@/[fsd]/shared/ui', () => ({
  Banner: { BannerMessage: () => null },
  Modal: { DeleteEntityModal: () => null },
}));
vi.mock('@/[fsd]/shared/ui/tooltip', () => ({
  TypographyWithConditionalTooltip: ({ children }) => <div>{children}</div>,
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => mocks.projectId,
  useSearchParamValue: () => mocks.parentViewMode,
}));
vi.mock('@/routes', async importOriginal => ({
  ...(await importOriginal()),
  getBasename: () => '',
}));
vi.mock('../SkillVersionSelector.jsx', () => ({ default: () => null }));

const theme = createTheme({ palette: darkPalette });

const renderCard = props =>
  render(
    <ThemeProvider theme={theme}>
      <SkillCard
        skill={{ skill_id: 42, name: 'My Skill' }}
        entityVersionId={7}
        disabled
        {...props}
      />
    </ThemeProvider>,
  );

describe('SkillCard read-only access', () => {
  beforeEach(() => {
    mocks.projectId = 2;
    mocks.parentViewMode = undefined;
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('keeps the open button enabled and uses owner mode for a viewer of this project', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderCard();

    const openButton = screen.getByTestId('skill-card-open-button');
    expect(openButton).toBeEnabled();
    fireEvent.click(openButton);

    expect(screen.getByTestId('skill-card-remove-button')).toBeDisabled();
    expect(open).toHaveBeenCalledWith(
      expect.stringContaining('/skills/all/42?viewMode=owner&name=My%20Skill'),
      '_blank',
    );
  });

  it('uses public mode only in the public project', () => {
    mocks.projectId = PUBLIC_PROJECT_ID;
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderCard();

    fireEvent.click(screen.getByTestId('skill-card-open-button'));

    expect(open).toHaveBeenCalledWith(expect.stringContaining('/skills/all/42?viewMode=public'), '_blank');
  });

  it('keeps public mode when the parent page was opened in public mode', () => {
    mocks.parentViewMode = 'public';
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderCard();

    fireEvent.click(screen.getByTestId('skill-card-open-button'));

    expect(open).toHaveBeenCalledWith(expect.stringContaining('/skills/all/42?viewMode=public'), '_blank');
  });

  it('disables open for a skill from another project', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderCard({ isForeignProject: true });

    const openButton = screen.getByTestId('skill-card-open-button');
    expect(openButton).toBeDisabled();
    fireEvent.click(openButton);

    expect(open).not.toHaveBeenCalled();
  });
});
