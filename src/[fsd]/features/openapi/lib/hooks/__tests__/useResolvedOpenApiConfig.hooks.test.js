// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useResolvedOpenApiConfig } from '../useResolvedOpenApiConfig.hooks';

const mocks = vi.hoisted(() => ({ items: [] }));

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ user: { personal_project_id: 77 } }),
}));
vi.mock('@/api/configurations', () => ({
  useGetConfigurationsByTypeQuery: () => ({ data: { items: mocks.items } }),
}));

const CREDENTIAL = {
  uuid: 'uuid-1',
  elitea_title: 'api',
  project_id: 5,
  data: { oauth_discovery_endpoint: 'https://login.example.test/t' },
};

describe('useResolvedOpenApiConfig', () => {
  beforeEach(() => {
    mocks.items = [CREDENTIAL];
  });

  it('carries the project that holds a team credential', () => {
    const { result } = renderHook(() => useResolvedOpenApiConfig({ elitea_title: 'api' }, 5));

    expect(result.current.openApiConfig.configuration_uuid).toBe('uuid-1');
    expect(result.current.openApiConfig.configuration_project_id).toBe(5);
  });

  it('carries the personal project for a private credential', () => {
    mocks.items = [{ ...CREDENTIAL, project_id: 77 }];
    const { result } = renderHook(() => useResolvedOpenApiConfig({ elitea_title: 'api', private: true }, 5));

    expect(result.current.openApiConfig.configuration_project_id).toBe(77);
  });

  it('carries the project of a shared credential, not the open project', () => {
    mocks.items = [{ ...CREDENTIAL, project_id: 1 }];
    const { result } = renderHook(() => useResolvedOpenApiConfig({ elitea_title: 'api' }, 5));

    expect(result.current.openApiConfig.configuration_project_id).toBe(1);
  });

  it('omits the project when the credential row holds no project id', () => {
    mocks.items = [{ ...CREDENTIAL, project_id: undefined }];
    const { result } = renderHook(() => useResolvedOpenApiConfig({ elitea_title: 'api' }, 5));

    expect(result.current.openApiConfig.configuration_uuid).toBe('uuid-1');
    expect(result.current.openApiConfig.configuration_project_id).toBeUndefined();
  });

  it('resolves nothing when the credential is not found', () => {
    mocks.items = [];
    const { result } = renderHook(() => useResolvedOpenApiConfig({ elitea_title: 'api' }, 5));

    expect(result.current.openApiConfig).toBeNull();
  });
});
