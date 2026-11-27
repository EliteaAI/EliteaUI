// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useResolvedSharepointConfig } from '../useResolvedSharepointConfig.hooks';

const mocks = vi.hoisted(() => ({ items: [], query: vi.fn() }));

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ user: { personal_project_id: 77 } }),
}));
vi.mock('@/api/configurations', () => ({
  useGetConfigurationsByTypeQuery: (args, options) => {
    mocks.query(args, options);
    return { data: { items: mocks.items } };
  },
}));

const CREDENTIAL = {
  uuid: 'uuid-1',
  elitea_title: 'sp',
  data: { oauth_discovery_endpoint: 'https://login.example.test/t', site_url: 'https://sp.example.test' },
};

describe('useResolvedSharepointConfig', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.items = [CREDENTIAL];
  });

  it('carries the project that holds a team credential', () => {
    const { result } = renderHook(() => useResolvedSharepointConfig({ elitea_title: 'sp' }, 5));

    expect(result.current.spConfig.configuration_uuid).toBe('uuid-1');
    expect(result.current.spConfig.configuration_project_id).toBe(5);
  });

  it('carries the personal project for a private credential', () => {
    const { result } = renderHook(() =>
      useResolvedSharepointConfig({ elitea_title: 'sp', private: true }, 5),
    );

    expect(result.current.spConfig.configuration_project_id).toBe(77);
  });

  it('resolves nothing when the credential is not found', () => {
    mocks.items = [];
    const { result } = renderHook(() => useResolvedSharepointConfig({ elitea_title: 'sp' }, 5));

    expect(result.current.spConfig).toBeNull();
  });
});
