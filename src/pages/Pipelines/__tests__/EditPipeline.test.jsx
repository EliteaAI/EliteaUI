// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import EditPipeline from '../EditPipeline';

const mocks = vi.hoisted(() => ({
  dispatch: vi.fn(),
  detachAppliedSkills: vi.fn(),
  clearAppliedSkills: vi.fn(),
  tabBarProps: null,
}));

vi.mock('formik', () => ({
  Form: ({ children }) => <form>{children}</form>,
  Formik: ({ children }) => <div>{children}</div>,
}));
vi.mock('react-redux', () => ({ useDispatch: () => mocks.dispatch }));
vi.mock('react-router-dom', () => ({
  useParams: () => ({ version: '1' }),
  useSearchParams: () => [new URLSearchParams()],
}));
vi.mock('@/[fsd]/entities/application-tab-bar/ui', () => ({
  ApplicationTabBar: props => {
    mocks.tabBarProps = props;
    return (
      <>
        <button onClick={props.onDiscard}>discard</button>
        <button onClick={props.onSuccess}>saved</button>
      </>
    );
  },
}));
vi.mock('@/[fsd]/entities/version/lib/hooks', () => ({ useIsVersionNotFound: () => false }));
vi.mock('@/[fsd]/features/agent/lib/hooks/useHasPendingAiAttachments.hooks', () => ({
  useHasPendingAiAttachments: () => false,
}));
vi.mock('@/[fsd]/features/pipelines/ai-edit-pipeline', () => ({
  useDetachAppliedSkills: () => ({
    detachAppliedSkills: mocks.detachAppliedSkills,
    clearAppliedSkills: mocks.clearAppliedSkills,
  }),
}));
vi.mock('@/[fsd]/features/pipelines/lib/constants', () => ({ DEFAULT_PIPELINE_KEY: 'default' }));
vi.mock('@/[fsd]/features/pipelines/lib/validation', () => ({ PipelineValidateSchema: {} }));
vi.mock('@/[fsd]/shared/lib/context', () => ({ InstructionsInputRefProvider: ({ children }) => children }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useToast: () => ({ toastError: vi.fn() }),
  useViewMode: () => 'owner',
}));
vi.mock('@/[fsd]/shared/ui', () => ({ BreadcrumbsOrTitle: () => null }));
vi.mock('@/[fsd]/widgets/application-controls', () => ({ ApplicationControls: () => null }));
vi.mock('@/[fsd]/widgets/pipeline-editor', () => ({ PipelineEditTab: () => null }));
vi.mock('@/common/constants', () => ({ ViewMode: { Owner: 'owner' } }));
vi.mock('@/common/utils', () => ({ buildErrorMessage: () => '', isNotFoundError: () => false }));
vi.mock('@/components/StyledTabs', () => ({
  default: ({ tabs }) => <div>{tabs[0].tabBarItems}</div>,
}));
vi.mock('@/hooks/application/useCorrectUserNameInUrl', () => ({ default: () => {} }));
vi.mock('@/hooks/useNavBlocker', () => ({ default: () => ({ setBlockNav: vi.fn() }) }));
vi.mock('@/pages/Applications/useApplicationInitialValues', () => ({
  default: () => ({ initialValues: { name: 'Flow' }, isFetching: false, isError: false, applicationId: 5 }),
}));
vi.mock('@/pages/Page404.jsx', () => ({ default: () => null }));
vi.mock('@/slices/pipeline', () => ({
  actions: {
    setActivePipelineKey: key => ({ type: 'setActivePipelineKey', key }),
    clearPipelineKey: key => ({ type: 'clearPipelineKey', key }),
    resetPipeline: () => ({ type: 'resetPipeline' }),
  },
}));
vi.mock('@/slices/pipelineEditor', () => ({
  actions: { resetPipelineEditor: () => ({ type: 'resetPipelineEditor' }) },
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.tabBarProps = null;
});
afterEach(cleanup);

describe('EditPipeline', () => {
  it('detaches the skills that Apply without Saving attached when the changes are discarded', () => {
    render(<EditPipeline />);

    fireEvent.click(screen.getByText('discard'));

    expect(mocks.detachAppliedSkills).toHaveBeenCalledTimes(1);
    expect(mocks.clearAppliedSkills).not.toHaveBeenCalled();
    expect(mocks.dispatch).toHaveBeenCalledWith({ type: 'resetPipeline' });
    expect(mocks.dispatch).toHaveBeenCalledWith({ type: 'resetPipelineEditor' });
  });

  it('keeps the attached skills, as part of the saved version, once the pipeline is saved', () => {
    render(<EditPipeline />);

    fireEvent.click(screen.getByText('saved'));

    expect(mocks.clearAppliedSkills).toHaveBeenCalledTimes(1);
    expect(mocks.detachAppliedSkills).not.toHaveBeenCalled();
  });

  it('points the pipeline state at the default key and clears it when the page is left', () => {
    const { unmount } = render(<EditPipeline />);
    expect(mocks.dispatch).toHaveBeenCalledWith({ type: 'setActivePipelineKey', key: 'default' });

    unmount();

    expect(mocks.dispatch).toHaveBeenCalledWith({ type: 'clearPipelineKey', key: 'default' });
  });
});
