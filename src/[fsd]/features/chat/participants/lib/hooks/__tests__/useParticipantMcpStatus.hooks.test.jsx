// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useParticipantMcpStatus } from '../useParticipantMcpStatus.hooks';

vi.mock('@/[fsd]/features/mcp', () => ({ useMcpTokenChange: () => ({ isLoggedIn: false }) }));
vi.mock('@/[fsd]/features/mcp/lib/helpers', async () => ({
  McpAuthHelpers: await vi.importActual('@/[fsd]/features/mcp/lib/helpers/mcpHeaderAuth.helpers'),
}));
vi.mock('@/hooks/chat/useMCPParticipantStatusMonitor', () => ({ default: () => {} }));

// #7988: a remote MCP in chat with a configured Authorization header is not "logged out"
const run = headers =>
  renderHook(() =>
    useParticipantMcpStatus({
      participant: { entity_settings: { toolkit_type: 'mcp', mcp_server_url: 'https://example.com/mcp' } },
      originalDetails: { type: 'mcp', settings: { url: 'https://example.com/mcp', headers } },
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
});
