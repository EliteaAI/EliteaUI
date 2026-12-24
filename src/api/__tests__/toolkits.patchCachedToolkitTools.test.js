import { describe, expect, it, vi } from 'vitest';

import { configureStore } from '@reduxjs/toolkit';

import { eliteaApi } from '../eliteaApi.js';
import { patchCachedToolkitTools, toolkitsApi } from '../toolkits.js';

vi.mock('@/common/constants.js', async importOriginal => ({
  ...(await importOriginal()),
  VITE_SERVER_URL: 'http://localhost/api/v2',
}));
vi.mock('@/common/utils.jsx', () => ({ convertToJson: v => v, removeDuplicateObjects: v => v }));

const ARGS = { projectId: 7, toolkitId: 9 };
const LISTED = [{ value: 'ping', label: 'Ping' }];

const patchedToolkit = async cached => {
  const store = configureStore({
    reducer: { [eliteaApi.reducerPath]: eliteaApi.reducer },
    middleware: getDefault => getDefault().concat(eliteaApi.middleware),
  });
  await store.dispatch(toolkitsApi.util.upsertQueryData('toolkitsDetails', ARGS, cached));
  store.dispatch(patchCachedToolkitTools(9, LISTED));
  return toolkitsApi.endpoints.toolkitsDetails.select(ARGS)(store.getState()).data;
};

describe('patchCachedToolkitTools', () => {
  it('puts the listed tools on the cached toolkit and keeps its other settings', async () => {
    const toolkit = await patchedToolkit({
      id: 9,
      settings: { url: 'https://mcp', available_mcp_tools: [] },
    });

    expect(toolkit.settings).toEqual({ url: 'https://mcp', available_mcp_tools: LISTED });
  });

  it('leaves a cached toolkit without settings as it is', async () => {
    expect(await patchedToolkit({ id: 9 })).toEqual({ id: 9 });
  });
});
