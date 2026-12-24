// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createTheme } from '@mui/material/styles';

import getDesignTokens from '@/MainTheme';
import { cleanup, render } from '@testing-library/react';

import ToolBaseProperty from '../ToolBaseProperty';

const picker = vi.hoisted(() => vi.fn(() => null));

vi.mock('@/[fsd]/features/credentials', () => ({ CredentialsSelect: picker, OAuthAppSelect: () => null }));

const theme = createTheme(getDesignTokens('dark'));
const SERVER_URL = 'https://mcp.example.test/mcp';

const pickerPropsFor = extra => {
  render(
    <ToolBaseProperty
      k="mcp_login_configuration"
      v={{ type: 'configuration', configuration_types: ['mcp_login'] }}
      theme={theme}
      settings={{}}
      toolErrors={{}}
      editField={vi.fn()}
      handleInputChange={() => vi.fn()}
      {...extra}
    />,
  );
  return picker.mock.lastCall[0];
};

describe('ToolBaseProperty offers the MCP logins that fit the toolkit', () => {
  afterEach(cleanup);

  it('keeps Browser only for a Remote MCP toolkit', () => {
    const props = pickerPropsFor({});

    expect(props.noneOption.label).toMatch(/Browser only/);
    expect(props.serverUrl).toBeUndefined();
  });

  it.each([
    ['a new toolkit picks the first login', true],
    ['a saved toolkit gets none by being opened', false],
  ])('for a pre-configured server: %s', (_case, isCreating) => {
    const props = pickerPropsFor({ mcpServerUrl: SERVER_URL, isCreating });

    expect(props.noneOption).toBeUndefined();
    expect(props.serverUrl).toBe(SERVER_URL);
    expect(props.fallbackToFirstCredential).toBe(isCreating);
  });
});
