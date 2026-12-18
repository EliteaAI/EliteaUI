// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import AIEditPipelineButton from '../AIEditPipelineButton';

const mocks = vi.hoisted(() => ({ buttonProps: null }));

vi.mock('@/[fsd]/entities/edit-entity-with-ai', () => ({
  EditEntityButton: props => {
    mocks.buttonProps = props;
    return <div>{props.renderModal({ open: true, onClose: () => {} })}</div>;
  },
}));
vi.mock('@/common/constants', () => ({ PERMISSIONS: { applications: { update: 'applications.update' } } }));
vi.mock('../AIEditPipelineModal', () => ({ default: () => <span data-testid="edit-modal" /> }));
vi.mock('../BuildPipelineWithAiModal', () => ({ default: () => <span data-testid="build-modal" /> }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.buttonProps = null;
});
afterEach(cleanup);

describe('AIEditPipelineButton', () => {
  it('opens the edit window on an existing pipeline', () => {
    render(<AIEditPipelineButton />);

    expect(screen.getByTestId('edit-modal')).toBeInTheDocument();
    expect(screen.queryByTestId('build-modal')).not.toBeInTheDocument();
  });

  it('opens the build window on the create page', () => {
    render(<AIEditPipelineButton isCreateMode />);

    expect(screen.getByTestId('build-modal')).toBeInTheDocument();
    expect(screen.queryByTestId('edit-modal')).not.toBeInTheDocument();
  });

  it('asks for the update permission and passes the label and test id on', () => {
    render(<AIEditPipelineButton label="Build with AI" />);

    expect(mocks.buttonProps.permission).toBe('applications.update');
    expect(mocks.buttonProps.label).toBe('Build with AI');
    expect(mocks.buttonProps.buttonTestId).toBe('edit-pipeline-with-ai-button');
  });
});
