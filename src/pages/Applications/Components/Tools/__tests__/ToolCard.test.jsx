// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import { PUBLIC_PROJECT_ID } from '@/common/constants';
import darkPalette from '@/darkPalette';
import ToolCard from '@/pages/Applications/Components/Tools/ToolCard';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  projectId: 2,
  parentViewMode: undefined,
}));

vi.mock('formik', () => ({
  useFormikContext: () => ({
    values: {
      version_details: {
        id: 10,
        status: 'draft',
        meta: {},
        tools: [],
      },
    },
  }),
}));
vi.mock('@/[fsd]/features/agent/lib/hooks', () => ({
  useDisassociateToolkit: () => ({
    onDisassociateTool: vi.fn(),
    isLoading: false,
    isDisassociateError: false,
  }),
  useSaveAgentToolVariables: () => ({
    showVariables: false,
    onToggleVariables: vi.fn(),
    variables: [],
    onChangeVariable: vi.fn(),
  }),
}));
vi.mock('@/[fsd]/features/mcp/lib/helpers', () => ({
  McpAuthHelpers: { isPrebuildMcpType: () => false },
}));
vi.mock('@/[fsd]/features/mcp/lib/hooks', () => ({ useMcpTokenChange: () => ({}) }));
vi.mock('@/[fsd]/features/mcp/ui', () => ({
  McpLogInButton: () => null,
  McpLogoutButton: () => null,
}));
vi.mock('@/[fsd]/features/openapi/lib/hooks', () => ({
  useResolvedOpenApiConfig: () => ({}),
}));
vi.mock('@/[fsd]/features/openapi/ui', () => ({
  OpenApiDelegatedLoginButton: () => null,
}));
vi.mock('@/[fsd]/features/pipelines/flow-editor/lib/hooks', () => ({
  useGetToolkitNameFromSchema: () => ({ getSelectedTools: () => [] }),
}));
vi.mock('@/[fsd]/features/sharepoint/lib/hooks', () => ({
  useResolvedSharepointConfig: () => ({}),
}));
vi.mock('@/[fsd]/features/sharepoint/ui', () => ({
  SharepointDelegatedLoginButton: () => null,
}));
vi.mock('@/[fsd]/features/toolkits/lib/helpers', () => ({
  ToolkitsHelpers: {
    getToolkitDisplayName: tool => tool.name,
    isToolkitTypeBlocked: () => false,
  },
}));
vi.mock('@/[fsd]/features/toolkits/lib/hooks', () => ({
  useToolValidation: () => ({ validationInfo: null }),
}));
vi.mock('@/[fsd]/features/toolkits/ui/tool-validation-banner', () => ({
  ToolValidationBanner: () => null,
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => mocks.projectId,
  useSearchParamValue: () => mocks.parentViewMode,
  useToast: () => ({ toastError: vi.fn() }),
}));
vi.mock('@/[fsd]/shared/ui', () => ({
  Banner: { BannerMessage: () => null },
  Modal: { DeleteEntityModal: () => null },
}));
vi.mock('@/[fsd]/shared/ui/icon', () => ({ EntityIcon: () => null }));
vi.mock('@/[fsd]/shared/ui/tooltip', () => ({
  TypographyWithConditionalTooltip: ({ children }) => <div>{children}</div>,
}));
vi.mock('@/hooks/application/useLibraryToolkits', () => ({
  useGetToolkitIconMeta: () => () => null,
}));
vi.mock('@/hooks/application/useValidateApplicationVersion', () => ({
  useManualValidateApplicationVersion: () => ({ doValidateVersion: vi.fn() }),
}));
vi.mock('@/routes', async importOriginal => ({
  ...(await importOriginal()),
  getBasename: () => '',
}));
vi.mock('@/pages/Applications/Components/Tools/AgentPipelineVersionSelector.jsx', () => ({
  default: () => null,
}));
vi.mock('@/pages/Applications/Components/Tools/AgentVariables.jsx', () => ({
  default: () => null,
}));
vi.mock('@/pages/Applications/Components/Tools/CardActions/EnhancedCardToolActions.jsx', () => ({
  default: () => null,
}));
vi.mock('@/pages/Applications/Components/Tools/CardBodies/BaseCardBody.jsx', () => ({
  default: () => null,
}));

const theme = createTheme({ palette: darkPalette });

const renderCard = (disabled, props = {}) =>
  render(
    <ThemeProvider theme={theme}>
      <ToolCard
        tool={{ id: 42, name: 'Jira', type: 'jira', settings: {} }}
        index={0}
        applicationId={7}
        disabled={disabled}
        {...props}
      />
    </ThemeProvider>,
  );

describe('ToolCard read-only access', () => {
  beforeEach(() => {
    mocks.projectId = 2;
    mocks.parentViewMode = undefined;
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('lets a viewer open a linked toolkit of this project', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderCard(true);

    const openButton = screen.getByTestId('toolkit-open-button');
    expect(openButton).toBeEnabled();
    fireEvent.click(openButton);

    expect(screen.getByTestId('agent-toolkit-delete-button')).toBeDisabled();
    expect(open).toHaveBeenCalledWith(expect.stringContaining('/toolkits/all/42?viewMode=owner'), '_blank');
  });

  it('uses public mode only in the public project', () => {
    mocks.projectId = PUBLIC_PROJECT_ID;
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderCard(true);

    fireEvent.click(screen.getByTestId('toolkit-open-button'));

    expect(open).toHaveBeenCalledWith(expect.stringContaining('/toolkits/all/42?viewMode=public'), '_blank');
  });

  it('keeps public mode when the parent page was opened in public mode', () => {
    mocks.parentViewMode = 'public';
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderCard(true);

    fireEvent.click(screen.getByTestId('toolkit-open-button'));

    expect(open).toHaveBeenCalledWith(expect.stringContaining('/toolkits/all/42?viewMode=public'), '_blank');
  });

  it('enables open when the linked toolkit belongs to the selected project', () => {
    renderCard(true, { entityProjectId: 2 });

    expect(screen.getByTestId('toolkit-open-button')).toBeEnabled();
  });

  it('disables open when the linked toolkit belongs to another project', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderCard(true, { entityProjectId: 5 });

    const openButton = screen.getByTestId('toolkit-open-button');
    expect(openButton).toBeDisabled();
    fireEvent.click(openButton);

    expect(open).not.toHaveBeenCalled();
  });

  it('compares project ids as strings, so a string id matching the selected project stays enabled', () => {
    renderCard(true, { entityProjectId: '2' });

    expect(screen.getByTestId('toolkit-open-button')).toBeEnabled();
  });

  it.each([
    ['agent', undefined, 'agents'],
    ['pipeline', 'pipeline', 'pipelines'],
  ])('opens a linked %s of this project in owner mode', (_label, agentType, route) => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderCard(true, {
      tool: {
        id: 5,
        name: 'Helper',
        type: 'application',
        agent_type: agentType,
        settings: { application_id: 11, application_version_id: 3 },
      },
    });

    fireEvent.click(screen.getByTestId('toolkit-open-button'));

    expect(open).toHaveBeenCalledWith(expect.stringContaining(`/${route}/all/11/3?viewMode=owner`), '_blank');
  });
});
