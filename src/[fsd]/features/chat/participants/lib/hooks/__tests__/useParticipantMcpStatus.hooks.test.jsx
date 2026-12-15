// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useParticipantMcpStatus } from '../useParticipantMcpStatus.hooks';

vi.mock('@/[fsd]/features/mcp', () => ({ useMcpTokenChange: () => ({ isLoggedIn: false }) }));
vi.mock('@/[fsd]/features/mcp/lib/helpers', async () => ({
  McpHeaderAuthHelpers: await vi.importActual('@/[fsd]/features/mcp/lib/helpers/mcpHeaderAuth.helpers'),
}));
vi.mock('@/hooks/chat/useMCPParticipantStatusMonitor', () => ({ default: () => {} }));

// #7988: a remote MCP in chat with a configured Authorization header is not "logged out"
const run = (headers, details = {}) =>
  renderHook(() =>
    useParticipantMcpStatus({
      participant: { entity_settings: { toolkit_type: 'mcp', mcp_server_url: 'https://example.com/mcp' } },
      originalDetails: { type: 'mcp', settings: { url: 'https://example.com/mcp', headers }, ...details },
      entity_meta: { id: 1, project_id: 3 },
      type: 'toolkit',
      isToolkitParticipant: true,
      updateDetails: vi.fn(),
    }),
  ).result.current;

describe('useParticipantMcpStatus', () => {
  it('does not ask for a login when an Authorization header is configured', () => {
    expect(run({ Authorization: 'Bearer {{secret.x}}' }).remoteMcpLoggedOut).toBe(false);
  });

  it.each([undefined, { 'X-Tenant': 't' }, { Authorization: 'Bearer ' }, { Authorization: '{token}' }])(
    'still asks for a login with %o',
    headers => {
      expect(run(headers).remoteMcpLoggedOut).toBe(true);
    },
  );

  // Only a local MCP has meta.mcp and a socket-driven online flag; its offline state is a real disconnect
  it('keeps a local MCP offline even with an Authorization header', () => {
    const status = run({ Authorization: 'Bearer {{secret.x}}' }, { meta: { mcp: true }, online: false });
    expect(status.mcpIsDisconnected).toBe(true);
    expect(status.remoteMcpLoggedOut).toBe(false);
  });

  it('does not report a remote MCP without meta.mcp as disconnected', () => {
    expect(run({ Authorization: 'Bearer {{secret.x}}' }, { online: false }).mcpIsDisconnected).toBe(false);
  });
});
