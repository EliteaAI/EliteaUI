// @vitest-environment jsdom
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PERMISSIONS } from '@/common/constants';
import { configureStore } from '@reduxjs/toolkit';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import ProtectedRoutes from '../ProtectedRoutes';

// #7784: both /settings/complexity routes open for admins and editors and send a viewer to Applications

vi.mock('@/[fsd]/features/settings/ui/complexity/ComplexityContainer', () => ({
  default: () => <div>complexity list</div>,
}));
vi.mock('@/[fsd]/features/settings/ui/complexity/ComplexityDetailContainer', () => ({
  default: () => <div>complexity detail</div>,
}));
vi.mock('@/[fsd]/pages/settings', async () => {
  const { Outlet } = await import('react-router-dom');
  return { default: () => <Outlet /> };
});
vi.mock('@/[fsd]/app/routes/PageTitleSetter', () => ({ default: () => null }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 5 }));
vi.mock('@/api/auth', () => ({
  useLazyPermissionListQuery: () => [vi.fn()],
  useLazyPublicPermissionListQuery: () => [vi.fn()],
}));
vi.mock('@/api/social.js', () => ({ useLazyAuthorDetailsQuery: () => [vi.fn()] }));
vi.mock('react-ga4', () => ({ default: { isInitialized: false, send: vi.fn() } }));
vi.mock('@/pages/LoadingPage', () => ({ default: () => <div>loading</div> }));
vi.mock('@/[fsd]/pages/apps/Apps', () => ({ default: () => <div>applications page</div> }));

const ROUTES = [
  { path: '/settings/complexity', page: 'complexity list' },
  { path: '/settings/complexity/5/4', page: 'complexity detail' },
];

const renderAt = (path, permissions) => {
  const store = configureStore({
    reducer: {
      user: (state = { id: 1, personal_project_id: 1, permissions, publicPermissions: [] }) => state,
    },
  });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <ProtectedRoutes />
      </MemoryRouter>
    </Provider>,
  );
};

describe.each(ROUTES)('the $path route (EL-7784)', ({ path, page }) => {
  afterEach(cleanup);

  it('does not open the page without the complexity permission', async () => {
    renderAt(path, [PERMISSIONS.chat.list]);

    expect(screen.queryByText(page)).not.toBeInTheDocument();
    // The redirect leaves the settings route behind
    await vi.waitFor(() => expect(screen.queryByText('loading')).not.toBeInTheDocument());
    expect(screen.queryByText(page)).not.toBeInTheDocument();
  });

  it('opens the page with the complexity permission', async () => {
    renderAt(path, [PERMISSIONS.complexity.view]);

    expect(await screen.findByText(page)).toBeInTheDocument();
  });
});
