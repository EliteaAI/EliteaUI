// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '@mui/material';
import { createTheme } from '@mui/material/styles';

import getDesignTokens from '@/MainTheme';
import SecretManagementInput from '@/[fsd]/shared/ui/secret-field/SecretManagementInput';
import { cleanup, render } from '@testing-library/react';

import ToolBaseProperty from '../ToolBaseProperty';

vi.mock('@/[fsd]/shared/lib/hooks', async importOriginal => ({
  ...(await importOriginal()),
  useSelectedProjectId: () => 2,
  useToast: () => ({ toastSuccess: vi.fn(), toastError: vi.fn() }),
}));
vi.mock('react-redux', async importOriginal => ({ ...(await importOriginal()), useSelector: () => ({}) }));
vi.mock('@/api/secrets.js', () => ({ useSecretsListQuery: () => ({ data: [], refetch: vi.fn() }) }));
vi.mock('@/hooks/useCheckPermission', () => ({ default: () => ({ checkPermission: () => true }) }));

const theme = createTheme(getDesignTokens('dark'));

const renderField = (k, v) =>
  render(
    <ThemeProvider theme={theme}>
      <ToolBaseProperty
        k={k}
        v={v}
        theme={theme}
        settings={{}}
        toolErrors={{}}
        editField={vi.fn()}
        handleInputChange={() => vi.fn()}
      />
    </ThemeProvider>,
  ).container.querySelector('input');

describe('ToolBaseProperty keeps browser autofill out of the OAuth client fields', () => {
  afterEach(cleanup);

  it.each([
    ['client_id', { type: 'string', title: 'Client ID' }, 'off'],
    [
      'client_secret',
      { type: 'string', title: 'Client secret', format: 'password', secret: true },
      'new-password',
    ],
  ])('%s', (k, v, expected) => {
    expect(renderField(k, v).getAttribute('autocomplete')).toBe(expected);
  });

  it('and leaves other toolkit fields to the browser', () => {
    expect(renderField('url', { type: 'string', title: 'URL' }).hasAttribute('autocomplete')).toBe(false);
  });

  it('and keeps the default of other secret fields', () => {
    const { container } = render(
      <ThemeProvider theme={theme}>
        <SecretManagementInput
          editField={vi.fn()}
          fieldPath="settings.token"
          inputValue=""
        />
      </ThemeProvider>,
    );
    expect(container.querySelector('input').getAttribute('autocomplete')).toBe('off');
  });
});
