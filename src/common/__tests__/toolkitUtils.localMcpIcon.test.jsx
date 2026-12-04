// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { getToolIconByType } from '../toolkitUtils';

const theme = { palette: { icon: { default: '#fff' } } };
const mcpIconType = getToolIconByType('', theme, { isMCP: true }).type;

describe('getToolIconByType for a local MCP named like a built-in', () => {
  it('shows the MCP icon for a local jira MCP', () => {
    expect(getToolIconByType('jira', theme, { isLocalMcp: true }).type).toBe(mcpIconType);
  });

  it('keeps the Jira icon for the built-in jira toolkit', () => {
    expect(getToolIconByType('jira', theme).type).not.toBe(mcpIconType);
  });

  it('uses the icon URL from the local MCP schema when the server provides one', () => {
    const icon = getToolIconByType('jira', theme, {
      isLocalMcp: true,
      toolSchema: { metadata: { icon_url: 'https://example.test/icon.svg' } },
    });

    expect(icon.props.iconUrl).toBe('https://example.test/icon.svg');
  });
});
