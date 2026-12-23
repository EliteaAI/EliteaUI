// @vitest-environment jsdom
import { Provider } from 'react-redux';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PERMISSIONS } from '@/common/constants';
import { configureStore } from '@reduxjs/toolkit';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import ProtectedRoutes from '../ProtectedRoutes';

// EL-8041: one Project Quality page; the three old Settings addresses open its tabs, query string kept

vi.mock('@/[fsd]/pages/project-quality', () => {
  const Page = () => {
    const { pathname, search } = useLocation();
    return <div data-testid="project-quality-page">{`${pathname}${search}`}</div>;
  };
  return { default: Page };
});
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

describe('the Project Quality routes (EL-8041)', () => {
  afterEach(cleanup);

  it.each([
    ['monitoring', PERMISSIONS.monitoring.read],
    ['complexity', PERMISSIONS.complexity.view],
    ['discoverability', PERMISSIONS.discoverability.view],
  ])('opens for the %s permission alone', async (_tab, permission) => {
    renderAt('/settings/project-quality', [permission]);
    expect(await screen.findByTestId('project-quality-page')).toHaveTextContent('/settings/project-quality');
  });

  it('does not open without any of the three permissions', async () => {
    renderAt('/settings/project-quality', [PERMISSIONS.chat.list]);
    await vi.waitFor(() => expect(screen.queryByText('loading')).not.toBeInTheDocument());
    expect(screen.queryByTestId('project-quality-page')).not.toBeInTheDocument();
  });

  it.each([
    ['/settings/monitoring', PERMISSIONS.monitoring.read, '/settings/project-quality?tab=monitoring'],
    ['/settings/complexity', PERMISSIONS.complexity.view, '/settings/project-quality?tab=complexity'],
    [
      '/settings/discoverability',
      PERMISSIONS.discoverability.view,
      '/settings/project-quality?tab=discoverability',
    ],
  ])('sends the old address %s to its tab', async (path, permission, expected) => {
    renderAt(path, [permission]);
    expect(await screen.findByTestId('project-quality-page')).toHaveTextContent(expected);
  });

  it('keeps the list state of an old address in the query', async () => {
    renderAt('/settings/complexity?period=7&search=bot&page=2', [PERMISSIONS.complexity.view]);
    const text = (await screen.findByTestId('project-quality-page')).textContent;
    const params = new URLSearchParams(text.split('?')[1]);
    expect(Object.fromEntries(params)).toEqual({ period: '7', search: 'bot', page: '2', tab: 'complexity' });
  });
});
