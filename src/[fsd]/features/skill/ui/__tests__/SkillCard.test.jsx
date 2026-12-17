// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import darkPalette from '@/darkPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import SkillCard from '../SkillCard';

const mocks = vi.hoisted(() => ({
  canUpdate: false,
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
vi.mock('@/hooks/useCheckPermission', () => ({
  default: () => ({ checkPermission: () => mocks.canUpdate }),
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
    mocks.canUpdate = false;
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('keeps the open button enabled and uses public mode for a viewer', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderCard({ isPublicView: true });

    const openButton = screen.getByTestId('skill-card-open-button');
    expect(openButton).toBeEnabled();
    fireEvent.click(openButton);

    expect(screen.getByTestId('skill-card-remove-button')).toBeDisabled();
    expect(open).toHaveBeenCalledWith(
      expect.stringContaining('/skills/all/42?viewMode=public&name=My%20Skill'),
      '_blank',
    );
  });

  it('uses owner mode when the user can update the skill', () => {
    mocks.canUpdate = true;
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderCard({ isPublicView: false });

    fireEvent.click(screen.getByTestId('skill-card-open-button'));

    expect(open).toHaveBeenCalledWith(expect.stringContaining('/skills/all/42?viewMode=owner'), '_blank');
  });

  it('disables open for a skill from another project', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderCard({ isPublicView: true, isForeignProject: true });

    const openButton = screen.getByTestId('skill-card-open-button');
    expect(openButton).toBeDisabled();
    fireEvent.click(openButton);

    expect(open).not.toHaveBeenCalled();
  });
});
