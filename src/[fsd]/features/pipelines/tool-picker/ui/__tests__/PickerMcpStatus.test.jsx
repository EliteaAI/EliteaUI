// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanup, render, screen } from '@testing-library/react';

import PickerMcpStatus from '../PickerMcpStatus';

vi.mock('@mui/material', () => ({
  Box: ({ children }) => <div>{children}</div>,
  Tooltip: ({ children }) => children,
}));
vi.mock('@/[fsd]/features/mcp/lib/helpers', async () => ({
  McpHeaderAuthHelpers: await vi.importActual('@/[fsd]/features/mcp/lib/helpers/mcpHeaderAuth.helpers'),
  McpAuthHelpers: {
    isPrebuildMcpType: type => type?.startsWith('mcp_'),
  },
}));
vi.mock('@/[fsd]/features/mcp/lib/hooks', () => ({ useMcpTokenChange: () => ({ isLoggedIn: false }) }));
vi.mock('@/[fsd]/features/mcp/ui', () => ({ McpLogInButton: () => <button type="button">Log in</button> }));
vi.mock('@/assets/offline-icon.svg?react', () => ({ default: () => null }));

// #7988: the picker offers no login for a remote MCP with a configured Authorization header
const mcp = (type, headers) => ({
  type,
  name: 'm',
  online: false,
  settings: { url: 'https://example.com/mcp', headers },
});

describe('PickerMcpStatus', () => {
  afterEach(() => cleanup());

  it('shows nothing for a remote MCP with an Authorization header', () => {
    render(<PickerMcpStatus mcp={mcp('mcp', { Authorization: 'Bearer {{secret.x}}' })} />);
    expect(screen.queryByText('Log in')).toBeNull();
  });

  it.each([
    ['mcp', { 'X-Tenant': 't' }],
    ['mcp', { Authorization: 'Bearer ' }],
    ['mcp_github', { Authorization: 'Bearer {{secret.x}}' }],
  ])('still offers a login for %s with %o', (type, headers) => {
    render(<PickerMcpStatus mcp={mcp(type, headers)} />);
    expect(screen.getByText('Log in')).toBeTruthy();
  });
});
