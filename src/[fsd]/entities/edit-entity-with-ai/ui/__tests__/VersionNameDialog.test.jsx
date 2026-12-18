// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import VersionNameDialog from '../VersionNameDialog';

const mocks = vi.hoisted(() => ({ modalProps: null }));

vi.mock('@/[fsd]/shared/lib/constants', () => ({
  ModalConstants: { MODAL_VARIANT: { simple: 'simple' }, MODAL_ICON_TYPE: { success: 'success' } },
}));
vi.mock('@/[fsd]/shared/ui', () => ({
  Input: {
    InputBase: ({ value, onChange, inputProps = {} }) => (
      <input
        value={value}
        onChange={onChange}
        data-testid={inputProps['data-testid']}
      />
    ),
  },
  Modal: {
    BaseModal: props => {
      mocks.modalProps = props;
      return (
        <div onKeyDown={props.onKeyDown}>
          {props.content}
          <button
            data-testid="confirm"
            onClick={props.onConfirm}
          />
        </div>
      );
    },
  },
}));

const renderDialog = (overrides = {}) => {
  const props = {
    open: true,
    name: 'v2',
    onNameChange: vi.fn(),
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
    inputTestId: 'name',
    ...overrides,
  };
  render(<VersionNameDialog {...props} />);
  return props;
};

describe('VersionNameDialog', () => {
  afterEach(() => cleanup());

  it('reports typed names', () => {
    const props = renderDialog();
    fireEvent.change(screen.getByTestId('name'), { target: { value: 'v3' } });
    expect(props.onNameChange).toHaveBeenCalledWith('v3');
  });

  it('confirms with Enter only when the name is not blank', () => {
    const filled = renderDialog();
    fireEvent.keyDown(screen.getByTestId('name'), { key: 'Enter' });
    expect(filled.onConfirm).toHaveBeenCalledTimes(1);

    cleanup();
    const blank = renderDialog({ name: '  ' });
    fireEvent.keyDown(screen.getByTestId('name'), { key: 'Enter' });
    expect(blank.onConfirm).not.toHaveBeenCalled();
  });

  it('marks confirming for a blank name or while saving and blocks closing while saving', () => {
    renderDialog({ name: ' ' });
    expect(mocks.modalProps.confirming).toBe(true);

    cleanup();
    const props = renderDialog({ isSaving: true });
    expect(mocks.modalProps.confirming).toBe(true);
    expect(mocks.modalProps.onClose).toBeUndefined();

    cleanup();
    const idle = renderDialog();
    expect(mocks.modalProps.confirming).toBe(false);
    expect(mocks.modalProps.onClose).toBe(idle.onCancel);
    expect(props.onCancel).not.toHaveBeenCalled();
  });
});
