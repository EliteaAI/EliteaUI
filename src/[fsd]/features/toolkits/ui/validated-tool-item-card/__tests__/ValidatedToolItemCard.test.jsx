// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import ValidatedToolItemCard from '../ValidatedToolItemCard';

const shared = vi.hoisted(() => ({
  toolkit: { validationInfo: '' },
  version: { validationInfo: '' },
  useToolValidation: vi.fn(),
  useToolkitItemValidation: vi.fn(),
  useSuggestedApplicationValidation: vi.fn(),
}));

vi.mock('@/[fsd]/entities/edit-entity-with-ai', () => ({
  ToolItemCard: ({ item, footer }) => (
    <div data-testid="card">
      {item.name}
      <div data-testid="footer">{footer}</div>
    </div>
  ),
}));
vi.mock('@/[fsd]/features/toolkits/lib/hooks', () => ({
  useToolValidation: args => {
    shared.useToolValidation(args);
    return shared.version;
  },
  useSuggestedApplicationValidation: args => {
    shared.useSuggestedApplicationValidation(args);
    return args.applicationId
      ? {
          id: null,
          type: 'application',
          settings: { application_id: args.applicationId, application_version_id: 40 },
        }
      : null;
  },
  useToolkitItemValidation: args => {
    shared.useToolkitItemValidation(args);
    return shared.toolkit;
  },
}));
vi.mock('@/[fsd]/features/toolkits/ui/tool-validation-banner', () => ({
  ToolValidationBanner: ({ validation }) => <div data-testid="banner">{validation.validationInfo}</div>,
}));

vi.mock('@/[fsd]/shared/ui', () => ({
  Banner: { BannerMessage: ({ message }) => <div data-testid="skill-banner">{message}</div> },
}));

const scope = { projectId: 1, applicationId: 2, versionId: 3 };

const renderCard = (item, entityType) =>
  render(
    <ValidatedToolItemCard
      item={item}
      entityType={entityType}
      validationScope={scope}
    />,
  );

describe('ValidatedToolItemCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    shared.toolkit = { validationInfo: '' };
    shared.version = { validationInfo: '' };
  });
  afterEach(() => cleanup());

  it('shows a plain card when the tool has no error', () => {
    renderCard({ id: 5, name: 'Jira', type: 'jira' }, 'toolkit');

    expect(screen.queryByTestId('banner')).not.toBeInTheDocument();
  });

  it('warns about a toolkit by the answer of its own validation API', () => {
    shared.toolkit = { validationInfo: 'toolkit is wrong' };
    renderCard({ id: 5, name: 'Jira', type: 'jira' }, 'toolkit');

    expect(screen.getByTestId('banner')).toHaveTextContent('toolkit is wrong');
    expect(shared.useToolkitItemValidation).toHaveBeenCalledWith({ projectId: 1, toolkitId: 5 });
  });

  it('checks a toolkit of another project in that project', () => {
    renderCard({ id: 5, name: 'Jira', type: 'jira', project_id: 9 }, 'toolkit');

    expect(shared.useToolkitItemValidation).toHaveBeenCalledWith({ projectId: 9, toolkitId: 5 });
  });

  it('warns about an attached agent by the errors of the version, found by its tool record id', () => {
    shared.version = { validationInfo: 'agent is wrong' };
    renderCard({ id: 77, toolRecordId: 10, type: 'application', name: 'Sub agent' }, 'agent');

    expect(screen.getByTestId('banner')).toHaveTextContent('agent is wrong');
    expect(shared.useToolValidation).toHaveBeenCalledWith(
      expect.objectContaining({ ...scope, tool: expect.objectContaining({ id: 10 }) }),
    );
    expect(shared.useToolkitItemValidation).toHaveBeenCalledWith({ projectId: 1, toolkitId: undefined });
  });

  it('validates a suggested agent as the version it would be attached with, and warns about its errors', () => {
    shared.version = { validationInfo: 'suggested agent is wrong' };
    renderCard({ id: 77, type: 'application', name: 'Sub agent', project_id: 9 }, 'agent');

    expect(shared.useSuggestedApplicationValidation).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 9, applicationId: 77, entityType: 'agent' }),
    );
    expect(shared.useToolValidation).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: 9,
        applicationId: 77,
        versionId: 40,
        tool: expect.objectContaining({ settings: { application_id: 77, application_version_id: 40 } }),
      }),
    );
    expect(screen.getByTestId('banner')).toHaveTextContent('suggested agent is wrong');
  });

  it('does not validate a kept suggestion as a new one: it is the attached tool', () => {
    renderCard({ id: 77, toolRecordId: 10, type: 'application', name: 'Sub agent' }, 'agent');

    expect(shared.useSuggestedApplicationValidation).toHaveBeenCalledWith(
      expect.objectContaining({ applicationId: undefined }),
    );
  });

  it('does not validate a suggested toolkit as an application', () => {
    renderCard({ id: 5, name: 'Jira', type: 'jira' }, 'toolkit');

    expect(shared.useSuggestedApplicationValidation).toHaveBeenCalledWith(
      expect.objectContaining({ applicationId: undefined }),
    );
  });

  it('warns about a skill whose attached version no longer exists, as the skill card does', () => {
    renderCard({ id: 5, name: 'Skill', type: 'skill', version_missing: true }, 'skill');

    expect(screen.getByTestId('skill-banner')).toHaveTextContent(
      'The attached skill version no longer exists. Select a valid version or remove this skill.',
    );
  });

  it('shows a plain card for a skill whose version exists, and never looks up an error for it', () => {
    renderCard({ id: 5, name: 'Skill', type: 'skill', version_missing: false }, 'skill');

    expect(screen.queryByTestId('skill-banner')).not.toBeInTheDocument();
    expect(screen.queryByTestId('banner')).not.toBeInTheDocument();
    expect(shared.useToolValidation).toHaveBeenCalledWith(
      expect.objectContaining({ tool: expect.objectContaining({ id: null }) }),
    );
    expect(shared.useToolkitItemValidation).toHaveBeenCalledWith({ projectId: 1, toolkitId: undefined });
  });
});
