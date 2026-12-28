// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import ApplicationEditForm from '../ApplicationEditForm';

vi.mock('formik', () => ({
  useFormikContext: () => ({
    values: { id: 1, name: 'Agent', description: 'About', version_details: { id: 3, tags: [], meta: {} } },
    initialValues: {},
    touched: {},
    errors: {},
    setFieldValue: vi.fn(),
    handleChange: vi.fn(),
    handleBlur: vi.fn(),
  }),
}));
vi.mock('@/[fsd]/features/agent/ui/ai-edit-agent-modal', () => ({ AIEditAgentButton: () => null }));
vi.mock('@/[fsd]/features/entity-icon-editor', () => ({
  EditableEntityIcon: ({ editable }) => <div data-testid="icon-editable">{String(editable)}</div>,
}));
vi.mock('@/[fsd]/features/settings/ui/discoverability', () => ({
  AgentVersionDiscoverySwitch: () => null,
  DiscoveryCheckNotice: () => null,
}));
vi.mock('@/[fsd]/shared/lib/constants', () => ({
  AccordionConstants: { AccordionShowMode: { LeftMode: 'left' } },
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useFieldFocus: () => ({ toggleFieldFocus: vi.fn(), isFocused: () => false }),
  useIsFromPipelineDetail: () => false,
  useSelectedProjectId: () => 2,
}));
vi.mock('@/[fsd]/shared/ui', () => ({
  Input: {
    StyledInputEnhancer: ({ id, disabled }) => (
      <input
        data-testid={`input-${id}`}
        disabled={disabled}
      />
    ),
  },
  Text: { CharacterCounter: () => null },
}));
vi.mock('@/[fsd]/shared/ui/accordion/BasicAccordion', () => ({
  default: ({ items }) => <div>{items.map(item => item.content)}</div>,
}));
vi.mock('@/api/tags', () => ({ useTagListQuery: () => ({ data: {} }) }));
vi.mock('@/pages/Common/Components/TagEditor', () => ({
  default: ({ disabled }) => (
    <input
      data-testid="input-tags"
      disabled={disabled}
    />
  ),
}));

describe('ApplicationEditForm read-only access', () => {
  afterEach(cleanup);

  it('locks the icon, name, description and tags when disabled', () => {
    render(<ApplicationEditForm disabled />);

    expect(screen.getByTestId('icon-editable')).toHaveTextContent('false');
    expect(screen.getByTestId('input-name')).toBeDisabled();
    expect(screen.getByTestId('input-description')).toBeDisabled();
    expect(screen.getByTestId('input-tags')).toBeDisabled();
  });

  it('keeps the icon, name, description and tags editable by default', () => {
    render(<ApplicationEditForm />);

    expect(screen.getByTestId('icon-editable')).toHaveTextContent('true');
    expect(screen.getByTestId('input-name')).toBeEnabled();
    expect(screen.getByTestId('input-description')).toBeEnabled();
    expect(screen.getByTestId('input-tags')).toBeEnabled();
  });
});
