import { describe, expect, it } from 'vitest';

import { getToolInfoFromAction } from '@/common/toolActionUitls';

import { getBuilderRunTitle, getDiscoveryToolTitle, isMetaToolAction } from '../discoveryTools.helpers';
import { getSubAgentName, isDelegationWrapperAction } from '../executionHierarchy.helpers';

const DISCOVERY_TOOLKIT_OF = {
  search_capabilities: 'capability_search',
  load_toolkit: 'capability_toolkits',
  invoke_discovered_tool: 'capability_toolkits',
  run_agent: 'capability_run',
};

const internalAction = (name, displayName) => ({
  type: 'tool',
  name,
  toolMeta: {
    toolkit_type: 'internal',
    toolkit_name: DISCOVERY_TOOLKIT_OF[name] ?? 'skills',
    display_name: displayName,
  },
});

const attachedAction = name => ({
  type: 'tool',
  name,
  toolMeta: { toolkit_type: 'mcp', toolkit_name: 'agents-hub', display_name: 'agents-hub' },
});

const runAgentAction = toolkitType => ({
  type: 'tool',
  name: 'run_agent',
  original_name: 'Release Notes Agent',
  toolMeta: { toolkit_type: toolkitType, display_name: 'Release Notes Agent', discovered_ref: 'agent:42' },
});

describe('discovery tool titles', () => {
  it.each([
    ['search_capabilities', 'Search capabilities'],
    ['load_toolkit', 'Load toolkit'],
    ['invoke_discovered_tool', 'Discovered tool'],
  ])('titles %s as "%s"', (name, title) => {
    expect(getDiscoveryToolTitle(internalAction(name, 'Whatever'), ': ')).toBe(title);
  });

  it.each(['application', 'pipeline'])('titles run_agent of a %s with the agent name', toolkitType => {
    expect(getDiscoveryToolTitle(runAgentAction(toolkitType), ': ')).toBe('Run agent: Release Notes Agent');
    expect(getDiscoveryToolTitle(runAgentAction(toolkitType), ' - ')).toBe('Run agent - Release Notes Agent');
  });

  it('titles run_agent without an agent name plainly', () => {
    expect(getDiscoveryToolTitle(internalAction('run_agent', 'Run Agent'), ': ')).toBe('Run agent');
  });

  it.each(['search_capabilities', 'load_toolkit', 'invoke_discovered_tool', 'run_agent'])(
    'leaves an attached tool named %s to the default title',
    name => {
      expect(getDiscoveryToolTitle(attachedAction(name), ': ')).toBeNull();
    },
  );

  it('leaves other tools and non-tool actions to the default title', () => {
    expect(getDiscoveryToolTitle(internalAction('load_skill', 'Skills'), ': ')).toBeNull();
    expect(getDiscoveryToolTitle({ type: 'llm', name: 'search_capabilities' }, ': ')).toBeNull();
  });
});

describe('builder run title', () => {
  const builderAction = (ranAgent, type = 'tool') => ({
    type,
    name: 'post_elitea_core_builder_apply',
    toolMeta: { toolkit_name: 'Elitea Builder', ran_agent: ranAgent },
  });

  it('names the agent the builder ran', () => {
    expect(getBuilderRunTitle(builderAction('Deck Writer'), ': ')).toBe('Run agent: Deck Writer');
    expect(getBuilderRunTitle(builderAction('Deck Writer'), ' - ')).toBe('Run agent - Deck Writer');
  });

  it.each([
    ['a missing name', builderAction(undefined)],
    ['a blank name', builderAction('  ')],
    ['a name that is not text', builderAction({ name: 'Deck Writer' })],
    ['a non-tool action', builderAction('Deck Writer', 'llm')],
    ['no action', undefined],
  ])('leaves %s to the default title', (_, action) => {
    expect(getBuilderRunTitle(action, ': ')).toBeNull();
  });
});

describe('discovery tools in the transcript', () => {
  it.each(['application', 'pipeline'])('nests the children of run_agent of a %s', toolkitType => {
    const action = runAgentAction(toolkitType);
    expect(isDelegationWrapperAction(action)).toBe(true);
    expect(getSubAgentName(action)).toBe('Release Notes Agent');
    expect(getToolInfoFromAction(action, []).toolkitType).toBe(toolkitType);
  });

  it('keeps the internal tools as internal toolkit cards', () => {
    const info = getToolInfoFromAction(internalAction('search_capabilities', 'Capability Search'), []);
    expect(info.toolkitType).toBe('internal');
  });

  it('treats invoke_discovered_tool as a meta tool, as invoke_tool', () => {
    expect(isMetaToolAction(internalAction('invoke_discovered_tool', 'Discovered Tool'))).toBe(true);
    expect(isMetaToolAction(attachedAction('invoke_discovered_tool'))).toBe(false);
    expect(isMetaToolAction({ name: 'invoke_tool' })).toBe(true);
    expect(isMetaToolAction({ name: 'list_toolkits' })).toBe(true);
    expect(isMetaToolAction({ name: 'load_toolkit' })).toBe(false);
    expect(isMetaToolAction({ name: 'jira_search' })).toBe(false);
  });
});
