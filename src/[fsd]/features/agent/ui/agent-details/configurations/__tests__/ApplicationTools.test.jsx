// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import ApplicationTools from '../ApplicationTools';

const mocks = vi.hoisted(() => ({ status: 'draft' }));

vi.mock('formik', () => ({
  useFormikContext: () => ({
    values: { version_details: { status: mocks.status, tools: [], meta: { internal_tools: [] } } },
  }),
}));
vi.mock('@/[fsd]/features/agent/ui/agent-details/configurations', () => ({
  Modules: {
    AgentModulesMenu: ({ readOnly }) => <div data-testid="modules-menu">{String(readOnly)}</div>,
  },
  Switch: {
    AgentInternalToolSwitch: ({ name, disabled }) => (
      <div data-testid={`switch-${name}`}>{String(disabled)}</div>
    ),
  },
}));
vi.mock('@/[fsd]/features/toolkits', () => ({
  ToolkitsHelpers: { genToolkitName: () => '' },
  useAvailableInternalTools: () => [{ name: 'attachments', title: 'Attachments' }],
  useGetCurrentToolkitSchemas: () => ({ toolkitSchemas: {}, mcpSchemas: {} }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useIsMcpVisible: () => true }));
vi.mock('@/[fsd]/shared/ui/accordion/BasicAccordion', () => ({
  default: ({ items }) => <div>{items.map(item => item.content)}</div>,
}));
vi.mock('@/pages/Applications/Components/Tools/ToolCard', () => ({ default: () => null }));
vi.mock('@/pages/Applications/Components/Tools/ToolMenu', () => ({
  default: ({ children }) => <div>{children}</div>,
}));

describe('ApplicationTools version lock', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it.each(['published', 'embedded'])('makes the modules menu read-only on a %s version', status => {
    mocks.status = status;
    render(<ApplicationTools applicationId={1} />);
    expect(screen.getByTestId('modules-menu')).toHaveTextContent('true');
  });

  it('keeps the modules menu editable on a draft version', () => {
    mocks.status = 'draft';
    render(<ApplicationTools applicationId={1} />);
    expect(screen.getByTestId('modules-menu')).toHaveTextContent('false');
  });

  it('disables the pipeline attachments switch on a published version', () => {
    mocks.status = 'published';
    render(
      <ApplicationTools
        applicationId={1}
        isPipeline
      />,
    );
    expect(screen.getByTestId('switch-attachments')).toHaveTextContent('true');
  });
});
