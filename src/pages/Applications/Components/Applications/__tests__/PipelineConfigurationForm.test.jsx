// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PERMISSIONS, ViewMode } from '@/common/constants.js';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import PipelineConfigurationForm from '../PipelineConfigurationForm';

const stub = vi.hoisted(() => id => Object.assign(() => <div data-testid={id} />, { displayName: id }));
const permissionFixture = vi.hoisted(() => ({ permissions: [] }));

vi.mock('formik', () => ({ useFormikContext: () => ({ initialValues: { name: 'Saved' } }) }));
vi.mock('@/[fsd]/features/agent/ui/agent-details/configurations', () => ({
  AgentInput: {
    InstructionsInput: stub('instructions'),
    WelcomeMessageInput: ({ disabled }) => <div data-testid="welcome">{String(disabled)}</div>,
  },
  ApplicationTools: stub('tools'),
}));
vi.mock('@/[fsd]/features/agent/ui/agent-details/configurations/ApplicationAdvanceSettings', () => ({
  default: stub('advanced'),
}));
vi.mock('@/[fsd]/features/agent/ui/agent-details/configurations/ApplicationEditorNotes', () => ({
  default: stub('notes'),
}));
vi.mock('@/[fsd]/features/pipelines/tool-picker/ui/PipelineToolsSection', () => ({
  default: stub('pipeline-tools'),
}));
vi.mock('@/[fsd]/features/skill/ui', () => ({ ApplicationSkills: stub('skills') }));
vi.mock('@/[fsd]/widgets/entity-schedules-section', () => ({
  // The editors render it twice: Schedules, then Webhooks (#7405)
  EntitySchedulesSection: ({ isChatView, kind }) => (
    <div data-testid={kind === 'webhook' ? 'webhooks' : 'schedules'}>{String(isChatView)}</div>
  ),
}));
vi.mock('@/components/ApplicationVariables.jsx', () => ({ default: stub('variables') }));
vi.mock('@/components/ConversationStarters', () => ({ default: stub('starters') }));
vi.mock('@/hooks/useCheckPermission', () => ({
  default: () => ({ checkPermission: permission => permissionFixture.permissions.includes(permission) }),
}));
vi.mock('@/pages/Applications/Components/Applications/ApplicationEditForm', () => ({
  default: stub('edit-form'),
}));
vi.mock('@/pages/Applications/Components/Applications/ApplicationInformation', () => ({
  default: stub('information'),
}));

const order = () =>
  screen.getAllByTestId(/^(starters|schedules|webhooks|advanced)$/).map(node => node.dataset.testid);

describe('PipelineConfigurationForm section order', () => {
  beforeEach(() => {
    permissionFixture.permissions = [PERMISSIONS.applications.create, PERMISSIONS.applications.update];
  });
  afterEach(cleanup);

  it('Schedules follows Chat starters and precedes Advanced', () => {
    render(
      <PipelineConfigurationForm
        viewMode={ViewMode.Owner}
        applicationId={1}
      />,
    );
    expect(order()).toEqual(['starters', 'schedules', 'webhooks', 'advanced']);
  });

  it('keeps the same section order in read-only view', () => {
    render(
      <PipelineConfigurationForm
        viewMode={ViewMode.Public}
        applicationId={1}
      />,
    );
    expect(order()).toEqual(['starters', 'schedules', 'webhooks', 'advanced']);
  });

  it('passes isChatView so the chat shows no Schedules section', () => {
    render(
      <PipelineConfigurationForm
        viewMode={ViewMode.Owner}
        applicationId={1}
        isChatView
      />,
    );
    expect(screen.getByTestId('schedules')).toHaveTextContent('true');
    expect(screen.getByTestId('webhooks')).toHaveTextContent('true');
  });

  it('keeps the welcome message editable in create mode with create permission', () => {
    permissionFixture.permissions = [PERMISSIONS.applications.create];

    render(
      <PipelineConfigurationForm
        viewMode={ViewMode.Public}
        isCreateMode
      />,
    );

    expect(screen.getByTestId('welcome')).toHaveTextContent('false');
  });

  it('disables the welcome message in create mode without create permission', () => {
    permissionFixture.permissions = [];

    render(
      <PipelineConfigurationForm
        viewMode={ViewMode.Owner}
        isCreateMode
      />,
    );

    expect(screen.getByTestId('welcome')).toHaveTextContent('true');
  });
});
