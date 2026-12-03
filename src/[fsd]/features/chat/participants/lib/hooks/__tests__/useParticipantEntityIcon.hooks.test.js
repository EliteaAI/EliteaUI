// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ChatParticipantType } from '@/common/constants';
import { cleanup, renderHook } from '@testing-library/react';

import { useParticipantEntityIcon } from '../useParticipantEntityIcon.hooks';

const BUILT_IN_GITHUB_SCHEMA = { title: 'built-in GitHub' };
const LOCAL_GITHUB_SCHEMA = { title: 'local github MCP' };

vi.mock('@/[fsd]/features/toolkits', async () => ({
  ToolkitsHelpers: await vi.importActual('@/[fsd]/features/toolkits/lib/helpers/toolkits.helpers'),
  useGetCurrentToolkitSchemas: () => ({
    toolkitSchemas: { github: BUILT_IN_GITHUB_SCHEMA },
    mcpSchemas: { github: LOCAL_GITHUB_SCHEMA },
  }),
}));
vi.mock('@/common/toolkitUtils', () => ({
  getToolIconByType: (type, theme, { toolSchema }) => toolSchema?.title,
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSystemSenderName: () => 'Elitea' }));

const iconOf = meta =>
  renderHook(() =>
    useParticipantEntityIcon({
      entity_name: ChatParticipantType.Toolkits,
      entity_settings: { toolkit_type: 'github' },
      meta,
    }),
  ).result.current.component;

describe('useParticipantEntityIcon for a toolkit participant', () => {
  afterEach(() => cleanup());

  it('resolves the MCP schema icon for a local MCP participant', () => {
    expect(iconOf({ mcp: true, local_mcp: true })).toBe(LOCAL_GITHUB_SCHEMA.title);
  });

  it('resolves the built-in schema icon for a built-in toolkit participant', () => {
    expect(iconOf({ mcp: undefined, local_mcp: undefined })).toBe(BUILT_IN_GITHUB_SCHEMA.title);
  });
});
