// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import eventEmitter from '@/common/eventEmitter';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

import ToolkitsTabBarContainer from '../ToolkitsTabBarContainer';

const mocks = vi.hoisted(() => ({
  saveToolkit: vi.fn(() => Promise.resolve()),
  canUpdate: false,
}));

vi.mock('formik', () => ({
  useFormikContext: () => ({
    values: { id: 42, name: 'Jira', settings: { embedding_model: 'old', available_mcp_tools: ['a'] } },
    initialValues: { settings: { embedding_model: 'old', available_mcp_tools: ['a'] } },
    resetForm: vi.fn(),
  }),
}));
vi.mock('react-redux', () => ({ useSelector: () => false }));
vi.mock('@/[fsd]/features/mcp/lib/helpers', async () => ({
  McpToolsHelpers: await vi.importActual('@/[fsd]/features/mcp/lib/helpers/mcpTools.helpers'),
}));
vi.mock('@/[fsd]/features/toolkits/indexes/model/indexes.slice', () => ({
  selectIndexesAvailable: vi.fn(),
}));
vi.mock('@/[fsd]/shared/lib/constants', () => ({
  ModalConstants: {
    MODAL_VARIANT: { simple: 'simple' },
    MODAL_ICON_TYPE: { warning: 'warning' },
  },
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useFormDirtyExcluding: () => true,
  useSelectedProjectId: () => 2,
  useToast: () => ({ toastError: vi.fn(), toastSuccess: vi.fn() }),
}));
vi.mock('@/[fsd]/shared/ui', () => ({
  Button: { DiscardButton: () => <button type="button">Discard</button> },
  Modal: { BaseModal: () => null },
}));
vi.mock('@/api/toolkits', () => ({
  useToolkitEditMutation: () => [
    mocks.saveToolkit,
    { isError: false, isSuccess: false, error: null, isLoading: false },
  ],
}));
vi.mock('@/common/eventEmitter', () => ({
  default: { on: vi.fn(), off: vi.fn(), emit: vi.fn() },
}));
vi.mock('@/common/utils', () => ({ buildErrorMessage: () => 'error' }));
vi.mock('@/components/Chat/StyledComponents', () => ({
  StyledCircleProgress: () => null,
}));
vi.mock('@/hooks/useCheckPermission', () => ({
  default: () => ({ checkPermission: () => mocks.canUpdate }),
}));
vi.mock('@/pages/Applications/useDiscardApplicationChanges', () => ({
  default: () => ({ discardApplicationChanges: vi.fn() }),
}));
vi.mock('@/pages/Applications/Components/Tools/consts', () => ({
  ToolEvents: {
    SaveEvent: 'SaveEvent',
    ResetValidateEvent: 'ResetValidateEvent',
    ToolkitsUpdateToolkit: 'ToolkitsUpdateToolkit',
  },
  ValidateToolEventReason: {
    saveLatestVersion: 'saveLatestVersion',
    saveNewVersion: 'saveNewVersion',
  },
}));
vi.mock('@/pages/Common/Components', () => ({
  TabBarItems: ({ children }) => <div>{children}</div>,
}));

const renderContainer = () =>
  render(
    <ToolkitsTabBarContainer
      onDiscard={vi.fn()}
      onClearEditTool={vi.fn()}
      toolSchema={{ properties: {} }}
      editToolDetail={{ id: 42, name: 'changed' }}
      publicToolkitData={{ id: 42, name: 'original' }}
    />,
  );

describe('ToolkitsTabBarContainer permissions', () => {
  beforeEach(() => {
    mocks.canUpdate = false;
  });
  afterEach(cleanup);

  it('disables Save on a dirty toolkit without update permission', () => {
    renderContainer();

    expect(screen.getByTestId('toolkit-detail-save-button')).toBeDisabled();
  });

  it('enables Save on a dirty toolkit with update permission', () => {
    mocks.canUpdate = true;
    renderContainer();

    expect(screen.getByTestId('toolkit-detail-save-button')).toBeEnabled();
  });

  it('does not send back a tool list the user did not load', async () => {
    mocks.canUpdate = true;
    renderContainer();

    const [, onSaveEvent] = eventEmitter.on.mock.calls.findLast(([event]) => event === 'SaveEvent');
    onSaveEvent('saveLatestVersion');

    await waitFor(() => expect(mocks.saveToolkit).toHaveBeenCalledOnce());
    expect(mocks.saveToolkit.mock.lastCall[0].settings).toEqual({ embedding_model: 'old' });
  });
});
