// @vitest-environment jsdom
import { Formik } from 'formik';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import lightPalette from '@/lightPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';

import EditorHeader from '../EditorHeader';

const theme = createTheme({ palette: lightPalette });

const mocks = vi.hoisted(() => ({ isPublicYaml: false }));

vi.mock('@/pages/Applications/useDiscardApplicationChanges', () => ({
  default: () => ({ discardApplicationChanges: vi.fn() }),
}));
vi.mock('@/pages/Pipelines/useIsPipelineYamlCodeDirty', () => ({
  default: () => mocks.isPublicYaml,
}));
vi.mock('@/[fsd]/shared/ui', () => ({
  Button: { DiscardButton: () => <button data-testid="discard-button" /> },
}));
vi.mock('@/components/Icons/CloseIcon', () => ({
  default: () => <span data-testid="close-icon" />,
}));
vi.mock('@/pages/Common/Components/StyledComponents.jsx', () => ({
  TabBarItems: ({ children }) => <div>{children}</div>,
}));

const renderHeader = props =>
  render(
    <ThemeProvider theme={theme}>
      <Formik
        initialValues={{}}
        onSubmit={() => {}}
      >
        <EditorHeader
          title="Agent"
          onCancel={() => {}}
          onDiscard={() => {}}
          saveButton={<button data-testid="save-button" />}
          {...props}
        />
      </Formik>
    </ThemeProvider>,
  );

beforeEach(() => {
  mocks.isPublicYaml = false;
});
afterEach(cleanup);

describe('EditorHeader headerAction', () => {
  it('renders the header action before Discard for an editable entity', () => {
    renderHeader({ headerAction: <button data-testid="edit-with-ai" /> });

    const action = screen.getByTestId('edit-with-ai');
    const discard = screen.getByTestId('discard-button');
    expect(action.compareDocumentPosition(discard) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('hides the header action for a public entity', () => {
    renderHeader({ isPublic: true, headerAction: <button data-testid="edit-with-ai" /> });

    expect(screen.queryByTestId('edit-with-ai')).not.toBeInTheDocument();
  });

  it('renders nothing extra when no header action is given', () => {
    renderHeader();

    expect(screen.getByTestId('discard-button')).toBeInTheDocument();
    expect(screen.getByTestId('save-button')).toBeInTheDocument();
  });
});
