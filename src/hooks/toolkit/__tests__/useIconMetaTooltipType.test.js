// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useIconMetaTooltipType } from '../useIconMetaTooltipType';

const BUILT_IN_JIRA = { title: 'built-in jira' };
const LOCAL_JIRA = { title: 'local jira' };

vi.mock('@mui/material', () => ({ useTheme: () => ({}) }));

vi.mock('@/[fsd]/features/toolkits/lib/hooks', () => ({
  useGetCurrentToolkitSchemas: () => ({
    toolkitSchemas: { jira: BUILT_IN_JIRA },
    mcpSchemas: { jira: LOCAL_JIRA },
  }),
}));

vi.mock('@/common/toolkitUtils.jsx', () => ({
  getToolIconByType: (type, theme, { toolSchema }) => toolSchema.title,
}));

describe('useIconMetaTooltipType', () => {
  it('takes the icon of a local MCP from its server schema', () => {
    const { result } = renderHook(() => useIconMetaTooltipType('jira', true, { local_mcp: true }));

    expect(result.current.component).toBe('local jira');
  });

  it('keeps the built-in icon for a built-in toolkit of the same type', () => {
    const { result } = renderHook(() => useIconMetaTooltipType('jira', false, {}));

    expect(result.current.component).toBe('built-in jira');
  });

  it('keeps the built-in icon when no meta is given', () => {
    const { result } = renderHook(() => useIconMetaTooltipType('jira', false));

    expect(result.current.component).toBe('built-in jira');
  });
});
