// @vitest-environment jsdom
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import CreateToolkit from '@/pages/Toolkits/CreateToolkit.jsx';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  schema: {
    metadata: { label: 'Demo app', interface: { create_url: '/ui_host/demo/create' } },
  },
}));

vi.mock('@/[fsd]/shared/lib/hooks', async importOriginal => ({
  ...(await importOriginal()),
  useSelectedProjectId: () => 5,
  useEliteATheme: () => ({ resolvedMode: 'dark' }),
  useToast: () => ({ toastError: vi.fn(), toastInfo: vi.fn(), toastSuccess: vi.fn() }),
}));

vi.mock('@/pages/Toolkits/ToolkitTypeSelector', () => ({
  default: props => (
    <button
      type="button"
      data-testid="pick-type"
      onClick={() => props.onSelectTool({ schema: mocks.schema })}
    />
  ),
}));

vi.mock('@/components/StyledTabs', () => ({
  default: props => <div>{props.tabs[0].content}</div>,
}));

vi.mock('@/pages/Toolkits/CreateToolkitToolTabBar', () => ({ default: () => null }));

vi.mock('@/[fsd]/features/toolkits/ui/form/toolkit-form', () => ({
  ToolkitForm: () => <div data-testid="toolkit-form" />,
}));

const renderCreatePage = () =>
  render(
    <MemoryRouter initialEntries={['/apps/create/demo']}>
      <Routes>
        <Route
          path="/apps/create/:appType"
          element={<CreateToolkit isApplication />}
        />
      </Routes>
    </MemoryRouter>,
  );

describe('the create frame of an app', () => {
  beforeEach(() => {
    mocks.schema = {
      metadata: { label: 'Demo app', interface: { create_url: '/ui_host/demo/create' } },
    };
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('the custom create frame allows downloads and keeps its other flags', () => {
    renderCreatePage();

    fireEvent.click(screen.getByTestId('pick-type'));

    const flags = screen.getByTitle('Create Demo app').getAttribute('sandbox').split(' ');
    expect([...flags].sort()).toEqual(
      [
        'allow-downloads',
        'allow-forms',
        'allow-popups',
        'allow-same-origin',
        'allow-scripts',
        'allow-storage-access-by-user-activation',
      ].sort(),
    );
  });

  it('shows the standard form and no frame for a type without a create url', () => {
    mocks.schema = { metadata: { label: 'Demo app' } };
    renderCreatePage();

    fireEvent.click(screen.getByTestId('pick-type'));

    expect(screen.getByTestId('toolkit-form')).toBeInTheDocument();
    expect(screen.queryByTitle('Create Demo app')).not.toBeInTheDocument();
  });
});
