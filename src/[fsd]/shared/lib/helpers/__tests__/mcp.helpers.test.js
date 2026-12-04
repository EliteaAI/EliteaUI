import { describe, expect, it } from 'vitest';

import { getToolkitSchema, isLocalMcpToolkit } from '../mcp.helpers';

const BUILT_IN_JIRA_SCHEMA = { title: 'Jira', name_required: true };
const LOCAL_JIRA_SCHEMA = { title: 'jira', metadata: { local_mcp: true } };

const TOOLKIT_SCHEMAS = { jira: BUILT_IN_JIRA_SCHEMA };
const MCP_SCHEMAS = { jira: LOCAL_JIRA_SCHEMA };

describe('isLocalMcpToolkit', () => {
  it('recognises the local_mcp marker', () => {
    expect(isLocalMcpToolkit({ type: 'jira', meta: { local_mcp: true } })).toBe(true);
  });

  it('recognises the legacy signature of rows saved before the marker existed', () => {
    expect(isLocalMcpToolkit({ type: 'jira', meta: { mcp: true, categories: ['MCP'] } })).toBe(true);
  });

  it('rejects a pre-built mcp_* toolkit that carries meta.mcp without the MCP category', () => {
    expect(isLocalMcpToolkit({ type: 'mcp_github', meta: { mcp: true } })).toBe(false);
    expect(isLocalMcpToolkit({ type: 'mcp_github', meta: { mcp: true, categories: ['mcp'] } })).toBe(false);
  });

  it('rejects the legacy category without meta.mcp', () => {
    expect(isLocalMcpToolkit({ type: 'jira', meta: { categories: ['MCP'] } })).toBe(false);
  });

  it('rejects a categories list that holds more than MCP', () => {
    expect(isLocalMcpToolkit({ type: 'jira', meta: { mcp: true, categories: ['MCP', 'Jira'] } })).toBe(false);
  });

  it('rejects a truthy marker that is not exactly true', () => {
    expect(isLocalMcpToolkit({ type: 'jira', meta: { local_mcp: 'true' } })).toBe(false);
  });

  it('rejects a remote mcp toolkit', () => {
    expect(isLocalMcpToolkit({ type: 'mcp', meta: { mcp: true } })).toBe(false);
  });

  it('rejects a toolkit whose meta is not an object', () => {
    expect(isLocalMcpToolkit({ type: 'jira', meta: 'local_mcp' })).toBe(false);
    expect(isLocalMcpToolkit({ type: 'jira', meta: null })).toBe(false);
    expect(isLocalMcpToolkit({ type: 'jira' })).toBe(false);
    expect(isLocalMcpToolkit(undefined)).toBe(false);
  });
});

describe('getToolkitSchema', () => {
  it('gives a local jira server its MCP schema, not the built-in Jira one', () => {
    const toolkit = { type: 'jira', meta: { local_mcp: true } };

    expect(getToolkitSchema(toolkit, TOOLKIT_SCHEMAS, MCP_SCHEMAS)).toBe(LOCAL_JIRA_SCHEMA);
  });

  it('gives a legacy local jira row its MCP schema', () => {
    const toolkit = { type: 'jira', meta: { mcp: true, categories: ['MCP'] } };

    expect(getToolkitSchema(toolkit, TOOLKIT_SCHEMAS, MCP_SCHEMAS)).toBe(LOCAL_JIRA_SCHEMA);
  });

  it('gives a built-in jira toolkit the built-in schema while a local jira is online', () => {
    const toolkit = { type: 'jira', meta: {} };

    expect(getToolkitSchema(toolkit, TOOLKIT_SCHEMAS, MCP_SCHEMAS)).toBe(BUILT_IN_JIRA_SCHEMA);
  });

  it('never falls back to the built-in schema when the local server is offline', () => {
    const toolkit = { type: 'jira', meta: { local_mcp: true } };

    expect(getToolkitSchema(toolkit, TOOLKIT_SCHEMAS, {})).toBeUndefined();
  });

  it('keeps resolving pre-built types by their normalised name', () => {
    const schema = { title: 'GitHub MCP' };

    expect(getToolkitSchema({ type: 'mcp_GitHub', meta: { mcp: true } }, { mcp_github: schema }, {})).toBe(
      schema,
    );
  });
});
