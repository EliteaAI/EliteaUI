// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '@mui/material';
import { createTheme } from '@mui/material/styles';

import getDesignTokens from '@/MainTheme';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import McpConnectButton from '../McpConnectButton';

const mocks = vi.hoisted(() => ({ projectId: 25, canManage: true }));

vi.mock('react-redux', () => ({ useSelector: select => select({ user: { personal_project_id: 3 } }) }));
vi.mock('@/[fsd]/features/credentials/lib/hooks', () => ({
  useCanManageTeamLogin: () => ({ canManageTeamLogin: mocks.canManage }),
}));
vi.mock('@/[fsd]/features/mcp/ui/modal', async () => ({
  McpConnectChoiceModal: (await vi.importActual('@/[fsd]/features/mcp/ui/modal/McpConnectChoiceModal'))
    .default,
}));
vi.mock('@/[fsd]/shared/lib/hooks', async importOriginal => ({
  ...(await importOriginal()),
  useSelectedProjectId: () => mocks.projectId,
}));

const theme = createTheme(getDesignTokens('dark'));

const clickConnect = (props = {}) => {
  const onConnect = vi.fn();
  render(
    <ThemeProvider theme={theme}>
      <McpConnectButton
        onConnect={onConnect}
        {...props}
      />
    </ThemeProvider>,
  );
  fireEvent.click(screen.getByTestId('mcp-connect-button'));
  return onConnect;
};
const radio = value => screen.getByTestId(`mcp-connect-choice-${value}`).querySelector('input');
const onContinue = () => fireEvent.click(screen.getByTestId('mcp-connect-choice-continue'));

describe('McpConnectButton', () => {
  beforeEach(() => Object.assign(mocks, { projectId: 25, canManage: true }));
  afterEach(cleanup);

  it('asks nothing in a personal project', () => {
    mocks.projectId = 3;

    expect(clickConnect()).toHaveBeenCalledWith({ isPrivate: true });
  });

  it("asks nothing when only the user's own login can help", () => {
    expect(clickConnect({ isPrivateOnly: true })).toHaveBeenCalledWith({ isPrivate: true });
  });

  it('asks in a team project, with "Only me" chosen at first', () => {
    const onConnect = clickConnect();

    expect(onConnect).not.toHaveBeenCalled();
    onContinue();
    expect(onConnect).toHaveBeenCalledWith({ isPrivate: true });
  });

  it('connects for the whole project when chosen', () => {
    const onConnect = clickConnect();

    fireEvent.click(radio('project'));
    onContinue();
    expect(onConnect).toHaveBeenCalledWith({ isPrivate: false });
  });

  it('does nothing for a user who may not change the toolkit', () => {
    expect(clickConnect({ disabled: true })).not.toHaveBeenCalled();
    expect(screen.getByTestId('mcp-connect-button').disabled).toBe(true);
    expect(screen.queryByTestId('mcp-connect-choice-continue')).toBeNull();
  });

  it('does not let a viewer choose the project login', () => {
    mocks.canManage = false;
    clickConnect();

    expect(radio('project').disabled).toBe(true);
    expect(radio('private').disabled).toBe(false);
  });
});
