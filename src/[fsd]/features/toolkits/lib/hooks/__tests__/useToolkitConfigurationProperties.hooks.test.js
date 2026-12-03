// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanup, renderHook } from '@testing-library/react';

import { useToolkitConfigurationProperties } from '../useToolkitConfigurationProperties.hooks';

const sectionsWith = field => ({
  auth: { required: true, subsections: [{ name: field, fields: [field] }] },
});

const BUILT_IN_JIRA_SCHEMA = { metadata: { sections: sectionsWith('jira_configuration') } };
const LOCAL_JIRA_SCHEMA = { metadata: { sections: sectionsWith('server_token') } };

vi.mock('../useGetCurrentToolkitSchemas.hooks', () => ({
  useGetCurrentToolkitSchemas: () => ({
    toolkitSchemas: { jira: BUILT_IN_JIRA_SCHEMA },
    mcpSchemas: { jira: LOCAL_JIRA_SCHEMA },
  }),
}));

vi.mock('@/[fsd]/features/credentials/lib/hooks', () => ({
  useGetCurrentConfigurationAsSchemas: () => ({ configurationsAsSchema: [] }),
}));

const render = args => renderHook(() => useToolkitConfigurationProperties(args)).result.current;

describe('useToolkitConfigurationProperties', () => {
  afterEach(() => cleanup());

  it('gives a local jira MCP the sections of its MCP schema', () => {
    const result = render({ toolType: 'jira', toolMeta: { local_mcp: true } });

    expect(result.toolSchema).toBe(LOCAL_JIRA_SCHEMA);
    expect(result.sectionProps).toEqual(['server_token']);
  });

  it('gives a built-in jira toolkit the sections of the built-in schema', () => {
    const result = render({ toolType: 'jira', toolMeta: {} });

    expect(result.toolSchema).toBe(BUILT_IN_JIRA_SCHEMA);
    expect(result.sectionProps).toEqual(['jira_configuration']);
  });

  it('resolves a type-only call, as credential pages make it, from the plain map', () => {
    const result = render({ toolType: 'jira' });

    expect(result.toolSchema).toBe(BUILT_IN_JIRA_SCHEMA);
    expect(result.sectionProps).toEqual(['jira_configuration']);
  });
});
