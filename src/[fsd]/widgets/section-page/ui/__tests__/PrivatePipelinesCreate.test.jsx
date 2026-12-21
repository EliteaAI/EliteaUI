// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import PrivatePipelinesList from '@/pages/Pipelines/PrivatePipelinesList';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const fixture = vi.hoisted(() => ({
  navigate: vi.fn(),
  setPage: vi.fn(),
  canCreate: true,
}));

vi.mock('react-redux', () => ({ useSelector: select => select({ search: { query: '' } }) }));
vi.mock('react-router-dom', () => ({ useNavigate: () => fixture.navigate }));
vi.mock('@/[fsd]/entities/empty-state-page', () => ({
  EmptyStatePage: ({ onCreateClick }) =>
    onCreateClick ? <button onClick={onCreateClick}>Create</button> : null,
}));
vi.mock('@/[fsd]/entities/folder', () => ({
  ENTITY_FOLDER_TYPES: { pipeline: 'pipeline' },
  FolderViewHeader: () => null,
  useEntityFolders: () => ({ folders: [] }),
  useFolderApplications: () => ({}),
  useFolderView: () => ({}),
}));
vi.mock('@/[fsd]/features/agent/lib/hooks', () => ({
  useLoadApplications: () => ({ data: { rows: [], total: 0 }, setPage: fixture.setPage }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 1,
  useToast: () => ({ toastError: vi.fn() }),
}));
vi.mock('@/[fsd]/widgets/entity-card', () => ({ useCardList: () => ({ renderCard: vi.fn() }) }));
vi.mock('@/[fsd]/widgets/section-page/lib/hooks', async () =>
  vi.importActual('@/[fsd]/widgets/section-page/lib/hooks/useSectionCreateNavigation.hooks'),
);
vi.mock('@/common/utils', () => ({ buildErrorMessage: vi.fn(), uniqueArrayByProp: items => items }));
vi.mock('@/components/CardList', () => ({ default: ({ customEmptyState }) => customEmptyState }));
vi.mock('@/components/Categories', () => ({ default: () => null }));
vi.mock('@/components/RightInfoPanel', () => ({ default: () => null }));
vi.mock('@/hooks/useCheckPermission', () => ({
  default: () => ({ checkPermission: () => fixture.canCreate }),
}));

describe('pipeline empty-state creation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fixture.canCreate = true;
  });
  afterEach(cleanup);

  it('opens the pipeline creation page without passing the click event as state', () => {
    render(<PrivatePipelinesList statuses={[]} />);

    fireEvent.click(screen.getByRole('button', { name: 'Create' }));

    expect(fixture.navigate).toHaveBeenCalledWith(
      { pathname: '/pipelines/create', search: 'viewMode=owner' },
      {
        state: {
          routeStack: [
            { breadCrumb: 'Pipelines', pagePath: '/pipelines/all?viewMode=owner' },
            { breadCrumb: 'New Pipeline', viewMode: 'owner', pagePath: '/pipelines/create?viewMode=owner' },
          ],
        },
      },
    );
  });

  it('does not offer creation without permission', () => {
    fixture.canCreate = false;
    render(<PrivatePipelinesList statuses={[]} />);

    expect(screen.queryByRole('button', { name: 'Create' })).not.toBeInTheDocument();
  });
});
