// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useAssociateToolkit } from '../useLibraryToolkits';

const mocks = vi.hoisted(() => ({ associate: vi.fn() }));

vi.mock('@/[fsd]/entities/application-tab-bar/lib/hooks', () => ({
  useSetRefetchDetails: () => ({ setRefetch: vi.fn() }),
}));
vi.mock('@/[fsd]/features/toolkits/lib/helpers', () => ({ ToolkitsHelpers: {} }));
vi.mock('@/[fsd]/features/toolkits/lib/hooks', () => ({
  useGetCurrentMCPSchemas: vi.fn(),
  useGetCurrentToolkitSchemas: vi.fn(),
}));
vi.mock('@/[fsd]/shared/lib/helpers', async () => {
  const { getToolkitSchema, isLocalMcpToolkit, resolveToolkitSchemaByType } = await vi.importActual(
    '@/[fsd]/shared/lib/helpers/mcp.helpers',
  );
  return { getToolkitSchema, isLocalMcpToolkit, resolveToolkitSchemaByType };
});
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 2,
  useSortQueryParamsFromUrl: vi.fn(),
  useToast: () => ({ toastSuccess: vi.fn(), toastError: vi.fn() }),
}));
vi.mock('@/api/applications', () => ({ useApplicationDetailsQuery: vi.fn() }));
vi.mock('@/api/toolkits.js', () => ({
  useToolkitAssociateMutation: () => [mocks.associate, { isLoading: false, isError: false, error: null }],
  useToolkitsListQuery: vi.fn(),
}));
vi.mock('@/common/constants', () => ({ PAGE_SIZE_TOOLKITS_DROPDOWN_LIST: 10 }));
vi.mock('@/common/toolkitUtils', () => ({ getToolIconByType: vi.fn() }));
vi.mock('@/common/utils', () => ({ buildErrorMessage: vi.fn() }));

const LOCAL_GITHUB = { id: 11, type: 'github', name: 'My GitHub', meta: { local_mcp: true } };
const LEGACY_LOCAL_GITHUB = {
  id: 12,
  type: 'github',
  name: 'Old GitHub',
  meta: { mcp: true, categories: ['MCP'] },
};
const BUILT_IN_GITHUB = { id: 13, type: 'github', name: 'GitHub', meta: {} };

const formikWith = dirty => ({
  dirty,
  values: { version_details: { tools: [] } },
  setFieldValue: vi.fn(),
  resetForm: vi.fn(),
});

const addedToolMeta = (formik, dirty) => {
  if (dirty) return formik.setFieldValue.mock.lastCall[1].at(-1).meta;
  return formik.resetForm.mock.lastCall[0].values.version_details.tools.at(-1).meta;
};

const associate = async (toolkit, mcp, dirty) => {
  const formik = formikWith(dirty);
  const { result } = renderHook(() =>
    useAssociateToolkit({ applicationId: 1, versionId: 3, formik, entityType: 'agent' }),
  );
  await act(() => result.current.handleAssociateToolkit(toolkit, mcp));
  return addedToolMeta(formik, dirty);
};

describe.each([
  ['a dirty form', true],
  ['a clean form', false],
])('useAssociateToolkit on %s', (_, dirty) => {
  beforeEach(() => {
    mocks.associate.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  });

  it('marks a local MCP toolkit and keeps mcp as passed', async () => {
    expect(await associate(LOCAL_GITHUB, true, dirty)).toEqual({ mcp: true, local_mcp: true });
  });

  it('marks a legacy local MCP row', async () => {
    expect(await associate(LEGACY_LOCAL_GITHUB, true, dirty)).toEqual({ mcp: true, local_mcp: true });
  });

  it('leaves a built-in toolkit with mcp only', async () => {
    expect(await associate(BUILT_IN_GITHUB, false, dirty)).toEqual({ mcp: false });
  });
});
