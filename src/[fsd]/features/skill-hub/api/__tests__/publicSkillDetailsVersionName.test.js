// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

const slice = vi.hoisted(() => ({ api: null }));
const makeApi = () => {
  slice.api =
    slice.api ||
    createApi({
      reducerPath: 'eliteaApi',
      baseQuery: fetchBaseQuery({ baseUrl: 'https://test.local' }),
      tagTypes: [],
      endpoints: () => ({}),
    });
  return slice.api;
};
vi.mock('@/api/eliteaApi.js', () => {
  const api = makeApi();
  return { eliteaApi: api, reducer: api.reducer, middleware: api.middleware, reducerPath: api.reducerPath };
});
vi.mock('@/[fsd]/shared/config/store', () => ({ default: { getState: () => ({}), dispatch: () => {} } }));

const { configureStore } = await import('@reduxjs/toolkit');
await import('../skillHubApi.js');

const json = body => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
const urlOf = request => (request instanceof Request ? request.url : String(request));

describe('public skill details by version name', () => {
  let fetchSpy;

  beforeEach(() => {
    vi.restoreAllMocks();
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json({ id: 10 }));
  });

  const requestedUrl = async versionName => {
    const { api } = slice;
    const store = configureStore({
      reducer: { eliteaApi: api.reducer },
      middleware: getDefault => getDefault().concat(api.middleware),
    });
    await store.dispatch(api.endpoints.getPublicSkillDetails.initiate({ skillId: 10, versionName }));
    return new URL(urlOf(fetchSpy.mock.calls[0][0]));
  };

  it('keeps a version name with URL characters in one path segment', async () => {
    const url = await requestedUrl('v1?draft #2');

    expect(url.pathname).toBe('/elitea_core/public_skill/prompt_lib/10/v1%3Fdraft%20%232');
    expect(url.search).toBe('');
    expect(url.hash).toBe('');
  });

  it('leaves an ordinary version name as it is', async () => {
    const url = await requestedUrl('1.0.0');

    expect(url.pathname).toBe('/elitea_core/public_skill/prompt_lib/10/1.0.0');
  });
});
