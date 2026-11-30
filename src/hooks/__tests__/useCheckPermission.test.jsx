// @vitest-environment jsdom
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PUBLIC_PROJECT_ID } from '@/common/constants';
import { configureStore } from '@reduxjs/toolkit';
import '@testing-library/jest-dom/vitest';
import { cleanup, renderHook } from '@testing-library/react';

import useCheckPermission from '../useCheckPermission';

const project = vi.hoisted(() => ({ id: 3 }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => project.id }));

const render = user => {
  const store = configureStore({ reducer: { user: (state = user) => state } });
  return renderHook(() => useCheckPermission(), {
    wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
  }).result.current;
};

describe('useCheckPermission permissionsLoaded (EL-7784)', () => {
  afterEach(() => {
    cleanup();
    project.id = 3;
  });

  it('is false while the project permission list has not loaded, and a check reads as denied', () => {
    const result = render({ permissions: undefined, publicPermissions: ['a'] });

    expect(result.permissionsLoaded).toBe(false);
    expect(result.checkPermission('a')).toBe(false);
  });

  it('is true once the list is there, even when empty', () => {
    expect(render({ permissions: [], publicPermissions: undefined }).permissionsLoaded).toBe(true);
  });

  it('follows the public list in the public project', () => {
    project.id = PUBLIC_PROJECT_ID;

    expect(render({ permissions: ['a'], publicPermissions: undefined }).permissionsLoaded).toBe(false);
    expect(render({ permissions: undefined, publicPermissions: ['a'] }).permissionsLoaded).toBe(true);
  });
});
