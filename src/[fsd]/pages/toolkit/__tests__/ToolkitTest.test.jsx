// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanup, render } from '@testing-library/react';

import ToolkitTest from '../ToolkitTest';

const TYPE = 'mcp_Epam LevelUP';
const SCHEMA = { metadata: { mcp_server_url: 'https://mcp.example.test/mcp' } };
const mocks = vi.hoisted(() => ({ isSettled: true, status: vi.fn() }));

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useParams: () => ({ tab: 'all', toolkitId: '9' }),
}));
vi.mock('@mui/material', () => ({
  Box: ({ children }) => <div>{children}</div>,
  CircularProgress: () => null,
}));
vi.mock('@/[fsd]/features/mcp', () => ({
  McpConnectionStatus: props => {
    mocks.status(props);
    return null;
  },
  McpPatBanner: () => null,
}));
vi.mock('@/[fsd]/features/settings/ui/drawer-page', () => ({ DrawerPageHeader: () => null }));
vi.mock('@/[fsd]/features/toolkits/lib/helpers', () => ({
  ToolkitFormHelpers: { buildToolkitFormInitialValues: toolkit => toolkit },
}));
vi.mock('@/[fsd]/features/toolkits/lib/hooks', () => ({
  useGetCurrentToolkitSchemas: () => ({ toolkitSchemas: { [TYPE]: SCHEMA }, isSettled: mocks.isSettled }),
}));
vi.mock('@/[fsd]/features/toolkits/ui', () => ({ ToolkitTestPanel: () => null }));
vi.mock('@/[fsd]/shared/lib/helpers', () => ({
  NavigationHelpers: { buildRoute: vi.fn() },
  getToolkitSchema: (toolkit, schemas) => schemas[toolkit.type],
  isMcpToolkitType: () => true,
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 3,
  useToast: () => ({ toastError: vi.fn() }),
}));
vi.mock('@/[fsd]/shared/ui/breadcrumbs', () => ({ default: () => null }));
vi.mock('@/api/toolkits.js', () => ({
  useToolkitsDetailsQuery: () => ({ data: { id: 9, type: TYPE, settings: { server_name: 'Epam LevelUP' } } }),
}));
vi.mock('@/common/utils.jsx', () => ({ buildErrorMessage: vi.fn(), isNotFoundError: vi.fn() }));
vi.mock('@/routes', () => ({ default: {} }));

describe('ToolkitTest login status', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('gets the schema, which carries the URL of a pre-configured server', () => {
    mocks.isSettled = true;
    render(<ToolkitTest />);

    expect(mocks.status).toHaveBeenCalledWith(expect.objectContaining({ schema: SCHEMA }));
  });

  it('waits for the schemas, so a good login is not shown as made for another server', () => {
    mocks.isSettled = false;
    render(<ToolkitTest />);

    expect(mocks.status).not.toHaveBeenCalled();
  });
});
