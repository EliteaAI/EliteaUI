// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanup, renderHook } from '@testing-library/react';

import { useApplicationSubmenu } from '../useApplicationSubmenu.hooks';

const shared = vi.hoisted(() => ({ mcpMenuItems: [], toolkitMenuItems: [] }));

vi.mock('../useDropdownData.hooks', () => ({
  useDropdownData: () => ({
    agentMenuItems: [],
    pipelineMenuItems: [],
    toolkitMenuItems: shared.toolkitMenuItems,
    mcpMenuItems: shared.mcpMenuItems,
  }),
}));
vi.mock('@/[fsd]/features/chat/participants/lib/helpers', () => ({ getChatParticipantUniqueId: () => '' }));
vi.mock('@/[fsd]/features/skill/lib/hooks', () => ({
  useSkillParticipants: () => ({ ownSkills: [], catalogSkills: [] }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useIsMcpVisible: () => true }));
vi.mock('@/[fsd]/shared/ui/icon', () => ({ EntityIcon: () => null }));
vi.mock('@/hooks/chat/useFilteredEntityItems', () => ({ default: items => items }));

const menuItem = data => ({ key: `item-${data.id}`, data: { project_id: 2, ...data } });

const selectedMeta = ({ mcp, data }) => {
  const onSelectParticipant = vi.fn();
  if (mcp) shared.mcpMenuItems = [menuItem(data)];
  else shared.toolkitMenuItems = [menuItem(data)];
  const { result } = renderHook(() => useApplicationSubmenu({ onSelectParticipant }));
  (mcp ? result.current.mcps : result.current.toolkits).items[0].onToggle();
  return onSelectParticipant.mock.lastCall[0].meta;
};

describe('useApplicationSubmenu toolkit participant meta', () => {
  afterEach(() => {
    shared.mcpMenuItems = [];
    shared.toolkitMenuItems = [];
    cleanup();
  });

  it('marks a local MCP picked from the MCP list', () => {
    expect(selectedMeta({ mcp: true, data: { id: 1, type: 'github', meta: { local_mcp: true } } })).toEqual({
      mcp: true,
      local_mcp: true,
    });
  });

  it('marks a legacy local MCP row picked from the MCP list', () => {
    expect(
      selectedMeta({ mcp: true, data: { id: 2, type: 'github', meta: { mcp: true, categories: ['MCP'] } } }),
    ).toEqual({ mcp: true, local_mcp: true });
  });

  it('leaves a remote MCP with mcp only', () => {
    expect(selectedMeta({ mcp: true, data: { id: 3, type: 'mcp', meta: { mcp: true } } })).toEqual({
      mcp: true,
    });
  });

  it('sends no meta for a built-in toolkit', () => {
    expect(selectedMeta({ mcp: false, data: { id: 4, type: 'github', meta: {} } })).toBeUndefined();
  });
});
