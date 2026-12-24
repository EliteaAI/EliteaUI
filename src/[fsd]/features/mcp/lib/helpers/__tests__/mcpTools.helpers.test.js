import { describe, expect, it } from 'vitest';

import { withoutUnchangedAvailableTools } from '../mcpTools.helpers';

const saved = { url: 'https://mcp.example.test/mcp', timeout: 60, available_mcp_tools: [{ value: 'ping' }] };

describe('withoutUnchangedAvailableTools', () => {
  it('leaves an untouched list to the server, so an old page cannot overwrite a newer one', () => {
    const settings = { ...structuredClone(saved), timeout: 5 };

    expect(withoutUnchangedAvailableTools(settings, saved)).toEqual({ url: saved.url, timeout: 5 });
    expect(settings.available_mcp_tools).toEqual(saved.available_mcp_tools);
  });

  it.each([
    ['no url', {}],
    ['an empty url', { url: null }],
  ])('works for a pre-built MCP toolkit with %s', (_case, url) => {
    const prebuilt = { ...url, available_mcp_tools: saved.available_mcp_tools };

    expect(withoutUnchangedAvailableTools({ ...prebuilt }, prebuilt)).toEqual(url);
  });

  it.each([
    ['another server', 'https://other.example.test/mcp'],
    ['another query', 'https://mcp.example.test/mcp?tenant=2'],
    ['another path case', 'https://mcp.example.test/MCP'],
    ['an explicit port', 'https://mcp.example.test:443/mcp'],
  ])('sends the list with %s, because the server may not restore it', (_case, url) => {
    expect(withoutUnchangedAvailableTools({ ...saved, url }, saved)).toEqual({ ...saved, url });
  });

  it.each([
    ['a newly loaded list', { ...saved, available_mcp_tools: [{ value: 'pong' }] }],
    ['a toolkit without a list', { url: saved.url }],
  ])('sends %s as it is', (_case, settings) => {
    expect(withoutUnchangedAvailableTools(settings, saved)).toEqual(settings);
  });
});
