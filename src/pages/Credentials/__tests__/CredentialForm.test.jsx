// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { act, cleanup, render, screen } from '@testing-library/react';

import CredentialForm from '../CredentialForm';

const mocks = vi.hoisted(() => ({
  useCreateConfiguration: vi.fn(),
  handleConfigAuthRequired: vi.fn(),
  isDirty: false,
  initialValues: undefined,
  oauthOptions: null,
  browserLoggedIn: false,
  storedLogin: { hasStoredLogin: false, saveLogin: undefined, removeLogin: vi.fn() },
  searchParams: new URLSearchParams(),
  setSearchParams: vi.fn(),
  toastSuccess: vi.fn(),
  logout: vi.fn(),
  LogoutModal: vi.fn(() => null),
  apps: [],
}));

// Heavy collaborators; this test reads what the form passes to the test connection and renders for errors
vi.mock('formik', () => ({
  useFormikContext: () => ({ setFieldValue: vi.fn(), initialValues: mocks.initialValues }),
}));
vi.mock('react-redux', () => ({ useSelector: () => ({ personal_project_id: 1 }) }));
vi.mock('react-router-dom', () => ({ useSearchParams: () => [mocks.searchParams, mocks.setSearchParams] }));
vi.mock('@/ComponentsLib/Tooltip', () => ({
  default: ({ children, title }) => <span data-hint={title || undefined}>{children}</span>,
}));
vi.mock('@/[fsd]/features/credentials/lib/constants', () => ({
  ConfigurationTitlesConstants: { Create_Personal_Title: 'p', Create_Project_Title: 'q', Manual_Title: 'm' },
  LlmModelFormConstants: { LLM_MODEL_CONFIGURATION_TYPE: 'llm_model' },
  StoredLoginConstants: {
    CONNECT_AFTER_SAVE_PARAM: 'connect',
    LOGIN_SAVED_MESSAGE: 'Connected! The login is saved for chats and scheduled runs.',
  },
}));
vi.mock('@/[fsd]/features/credentials/lib/helpers', async importOriginal => ({
  ...(await importOriginal()),
  CredentialProbeHelpers: {
    ...(await importOriginal()).CredentialProbeHelpers,
    getProbeConfigurationUuid: (details, dirty) => (dirty ? undefined : details?.uuid),
  },
}));
vi.mock('@/[fsd]/features/credentials/api/oauthAppsApi', () => ({
  useOAuthAppListQuery: () => ({ data: { apps: mocks.apps }, isFetching: Boolean(mocks.appsFetching) }),
}));
vi.mock('@/[fsd]/features/credentials/lib/hooks', () => ({
  useCredentialPageStoredLogin: () => mocks.storedLogin,
}));
vi.mock('@/[fsd]/features/credentials/ui', () => ({
  CredentialLogoutModal: props => mocks.LogoutModal(props),
  LlmModelForm: () => null,
}));
vi.mock('@/[fsd]/features/interactive-tours/lib/constants', () => ({
  CREDENTIALS_TOUR_TARGET_IDS: { form: 'f', testConnection: 't' },
}));
vi.mock('@/[fsd]/features/mcp/lib/helpers', () => ({
  McpAuthFlowHelpers: { isMicrosoftEntraEndpoint: () => false },
  McpAuthHelpers: { logout: mocks.logout },
}));
vi.mock('@/[fsd]/features/mcp/lib/hooks', () => ({
  useConfigOAuthModal: options => {
    mocks.oauthOptions = options;
    return { handleConfigAuthRequired: mocks.handleConfigAuthRequired, getModalProps: () => ({}) };
  },
  useMcpTokenChange: () => ({ isLoggedIn: mocks.browserLoggedIn }),
}));
vi.mock('@/[fsd]/features/mcp/ui', () => ({ McpAuthModal: () => null }));
vi.mock('@/[fsd]/features/toolkits/lib/helpers', () => ({
  ToolComponentHelpers: { getToolComponent: () => () => null },
}));
vi.mock('@/[fsd]/features/toolkits/ui', () => ({ ToolkitForm: { ToolCustom: () => null } }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useFormDirtyExcluding: () => mocks.isDirty,
  useSelectedProjectId: () => 7,
  useToast: () => ({ toastSuccess: mocks.toastSuccess }),
}));
vi.mock('@/[fsd]/shared/ui', async () => ({
  Button: {
    BaseBtn: ({ children, onClick, disabled }) => (
      <button
        onClick={onClick}
        disabled={disabled}
      >
        {children}
      </button>
    ),
  },
  Chip: { ErrorCodeChip: (await import('@/[fsd]/shared/ui/chip/ErrorCodeChip')).default },
}));
vi.mock('@/[fsd]/shared/ui/tab-group-button', () => ({ FormViewToggle: () => null }));
vi.mock('@/common/constants', async importOriginal => ({ ...(await importOriginal()) }));
vi.mock('@/common/utils.jsx', () => ({ updateObjectByPath: vi.fn() }));
vi.mock('@/hooks/application/useCreateConfiguration', () => ({ default: mocks.useCreateConfiguration }));
vi.mock('@/pages/Applications/Components/Tools/consts', () => ({
  ToolTypes: { custom: { value: 'custom' } },
}));

const theme = createTheme({ palette: { border: { error: '#f00' } } });

const renderForm = (props = {}) =>
  render(
    <ThemeProvider theme={theme}>
      <CredentialForm
        credentialDetails={{ type: 'github', uuid: 'uuid-1', has_test_connection: true, settings: {} }}
        onChangeCredentialDetail={vi.fn()}
        setApiError={vi.fn()}
        setValidationErrorMessages={vi.fn()}
        apiError=""
        {...props}
      />
    </ThemeProvider>,
  );

const lastUuid = () => mocks.useCreateConfiguration.mock.calls.at(-1)[0].configurationUuid;

describe('CredentialForm test connection', () => {
  beforeEach(() => {
    mocks.isDirty = false;
    mocks.useCreateConfiguration.mockReturnValue({ onTestConnection: vi.fn(), isTestingConnection: false });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('tests the saved credential while the form is clean', () => {
    renderForm();

    expect(lastUuid()).toBe('uuid-1');
  });

  it('tests the typed values once the form is edited', () => {
    mocks.isDirty = true;
    renderForm();

    expect(lastUuid()).toBeUndefined();
  });

  it('tests the typed values of a credential that is not saved yet', () => {
    renderForm({ credentialDetails: { type: 'github', has_test_connection: true, settings: {} } });

    expect(lastUuid()).toBeUndefined();
  });

  it('shows a plain error text without a chip', () => {
    renderForm({ apiError: 'Bad credentials' });

    expect(screen.getByTestId('credential-form-api-error-message')).toHaveTextContent('Bad credentials');
    expect(screen.queryByTestId('credential-form-api-error-code')).toBeNull();
  });

  it('shows a refusal message with its code chip', () => {
    renderForm({ apiError: { message: 'Probe is not allowed.', code: 'DENIED_RBAC' } });

    expect(screen.getByTestId('credential-form-api-error-message')).toHaveTextContent(
      'Probe is not allowed.',
    );
    expect(screen.getByTestId('credential-form-api-error-code')).toHaveTextContent('DENIED_RBAC');
  });
});

// The credential page's login used to stay in the browser only: Test connection asked for a sign-in and the
// page showed Logout, but nothing was saved on the credential, so scheduled runs never had the login.
describe('CredentialForm stored Microsoft login', () => {
  const TEAMS = {
    id: 17,
    project_id: 596,
    type: 'teams',
    uuid: 'uuid-17',
    has_test_connection: true,
    data: { oauth_discovery_endpoint: 'https://login.microsoftonline.com/t' },
    settings: { oauth_discovery_endpoint: 'https://login.microsoftonline.com/t' },
  };

  beforeEach(() => {
    mocks.isDirty = false;
    mocks.browserLoggedIn = false;
    mocks.storedLogin = {
      enabled: true,
      canManageLogin: true,
      hasStoredLogin: false,
      saveLogin: { configurationUuid: 'uuid-17', credentialType: 'teams' },
      removeLogin: vi.fn().mockResolvedValue(true),
    };
    mocks.searchParams = new URLSearchParams();
    mocks.useCreateConfiguration.mockReturnValue({ onTestConnection: vi.fn(), isTestingConnection: false });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  // #7917: the server exchanges the code and saves the login; the form only names the credential
  it('asks the server to save the sign-in on the saved credential', () => {
    renderForm({ credentialDetails: TEAMS });
    expect(mocks.oauthOptions.saveLogin).toEqual({ configurationUuid: 'uuid-17', credentialType: 'teams' });
  });

  it('sends no save target while the form has unsaved edits', () => {
    mocks.isDirty = true;
    renderForm({ credentialDetails: TEAMS });
    expect(mocks.oauthOptions.saveLogin).toBeUndefined();
  });

  it('refuses to open the sign-in on unsaved edits: the login must match the saved settings', () => {
    mocks.isDirty = true;
    const setApiError = vi.fn();
    renderForm({ credentialDetails: TEAMS, setApiError });
    const { onConfigAuthRequired } = mocks.useCreateConfiguration.mock.calls.at(-1)[0];

    act(() => onConfigAuthRequired({ auth_metadata: {} }));

    expect(mocks.handleConfigAuthRequired).not.toHaveBeenCalled();
    expect(setApiError).toHaveBeenCalledWith(
      'Save the credential first, then connect: the login must match the saved settings.',
    );
  });

  it('reloads the credential and reports success once the server saved the login', () => {
    const onLoginSaved = vi.fn();
    renderForm({ credentialDetails: TEAMS, onLoginSaved });

    act(() => mocks.oauthOptions.onSaved());

    expect(onLoginSaved).toHaveBeenCalledTimes(1);
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      'Connected! The login is saved for chats and scheduled runs.',
    );
  });

  // Found live: the modal reports success on close, and a re-test then sees no browser token and reopens it
  it('does not re-test after a saved sign-in, so the sign-in does not open twice', () => {
    const onTestConnection = vi.fn();
    mocks.useCreateConfiguration.mockReturnValue({ onTestConnection, isTestingConnection: false });
    renderForm({ credentialDetails: TEAMS });

    act(() => mocks.oauthOptions.onSuccess());

    expect(onTestConnection).not.toHaveBeenCalled();
  });

  it('still re-tests after a browser-token sign-in', () => {
    const onTestConnection = vi.fn();
    mocks.useCreateConfiguration.mockReturnValue({ onTestConnection, isTestingConnection: false });
    mocks.storedLogin = { ...mocks.storedLogin, enabled: false, saveLogin: undefined };
    renderForm({ credentialDetails: { ...TEAMS, type: 'github' } });

    act(() => mocks.oauthOptions.onSuccess());

    expect(onTestConnection).toHaveBeenCalledTimes(1);
  });

  it('turns off the generic sign-in toast, since the save reports the outcome', () => {
    renderForm({ credentialDetails: TEAMS });
    expect(mocks.oauthOptions.showSuccessToast).toBe(false);
  });

  it('keeps the generic sign-in toast for credentials that do not store a login', () => {
    mocks.storedLogin = { ...mocks.storedLogin, enabled: false, saveLogin: undefined };
    renderForm({ credentialDetails: { ...TEAMS, type: 'github' } });
    expect(mocks.oauthOptions.showSuccessToast).toBe(true);
  });

  it('a browser token alone never shows a stored-login credential as connected', () => {
    mocks.browserLoggedIn = true;
    renderForm({ credentialDetails: TEAMS });
    expect(screen.getByText('Login')).toBeInTheDocument();
  });

  it('Save & Connect: starts the sign-in once on arrival and drops the flag', () => {
    const onTestConnection = vi.fn();
    mocks.useCreateConfiguration.mockReturnValue({ onTestConnection, isTestingConnection: false });
    mocks.searchParams = new URLSearchParams('connect=1');
    renderForm({ credentialDetails: TEAMS });

    expect(onTestConnection).toHaveBeenCalledTimes(1);
    const [update] = mocks.setSearchParams.mock.calls[0];
    expect(update(new URLSearchParams('connect=1&x=2')).toString()).toBe('x=2');
  });

  // Found live: the flag is dropped asynchronously and onTestConnection changes on each render, so the
  // effect re-ran and started a check on every render (an endless sign-in loop after a failed login)
  it('Save & Connect starts the sign-in only once across re-renders', () => {
    const onTestConnection = vi.fn();
    mocks.searchParams = new URLSearchParams('connect=1');
    // The router applies the flag removal later, and the form passes a fresh callback on every render
    mocks.setSearchParams = vi.fn();
    mocks.useCreateConfiguration.mockImplementation(() => ({
      onTestConnection: (...args) => onTestConnection(...args),
      isTestingConnection: false,
    }));
    const view = form => (
      <ThemeProvider theme={theme}>
        <CredentialForm
          credentialDetails={form}
          onChangeCredentialDetail={vi.fn()}
          setApiError={vi.fn()}
          setValidationErrorMessages={vi.fn()}
          apiError=""
        />
      </ThemeProvider>
    );
    const { rerender } = render(view(TEAMS));
    for (let i = 0; i < 5; i++) {
      mocks.storedLogin = { ...mocks.storedLogin };
      rerender(view({ ...TEAMS }));
    }

    expect(onTestConnection).toHaveBeenCalledTimes(1);
  });

  // Review finding: the flag stayed in the URL while the credential had not loaded, so a reload signed in again
  it('Save & Connect drops the flag at once and waits for the credential before signing in', () => {
    const onTestConnection = vi.fn();
    mocks.useCreateConfiguration.mockReturnValue({ onTestConnection, isTestingConnection: false });
    mocks.searchParams = new URLSearchParams('connect=1');
    mocks.setSearchParams = vi.fn();
    mocks.storedLogin = { ...mocks.storedLogin, enabled: false };
    const view = () => (
      <ThemeProvider theme={theme}>
        <CredentialForm
          credentialDetails={TEAMS}
          onChangeCredentialDetail={vi.fn()}
          setApiError={vi.fn()}
          setValidationErrorMessages={vi.fn()}
          apiError=""
        />
      </ThemeProvider>
    );
    const { rerender } = render(view());

    expect(mocks.setSearchParams).toHaveBeenCalledTimes(1);
    expect(onTestConnection).not.toHaveBeenCalled();

    mocks.storedLogin = { ...mocks.storedLogin, enabled: true };
    rerender(view());
    expect(onTestConnection).toHaveBeenCalledTimes(1);
  });

  it('Save & Connect does not start a sign-in on a credential that is already connected', () => {
    const onTestConnection = vi.fn();
    mocks.useCreateConfiguration.mockReturnValue({ onTestConnection, isTestingConnection: false });
    mocks.searchParams = new URLSearchParams('connect=1');
    mocks.storedLogin = { ...mocks.storedLogin, hasStoredLogin: true };
    renderForm({ credentialDetails: TEAMS });

    expect(onTestConnection).not.toHaveBeenCalled();
  });

  it('a member sees a disabled Logout with who manages the stored login', () => {
    mocks.storedLogin = { ...mocks.storedLogin, canManageLogin: false, hasStoredLogin: true };
    renderForm({ credentialDetails: TEAMS });

    const logout = screen.getByText('Logout');
    expect(logout).toBeDisabled();
    expect(logout.closest('[data-hint]')).toHaveAttribute(
      'data-hint',
      'Login managed by a project editor or admin',
    );
  });

  it('a member sees a disabled Login asking a project admin when nothing is stored', () => {
    mocks.storedLogin = { ...mocks.storedLogin, canManageLogin: false, hasStoredLogin: false };
    renderForm({ credentialDetails: TEAMS });

    const login = screen.getByText('Login');
    expect(login).toBeDisabled();
    expect(login.closest('[data-hint]')).toHaveAttribute(
      'data-hint',
      'Not connected, ask a project editor or admin to log in',
    );
  });

  // A member's Test connection on a team credential with no stored login used to open the Microsoft
  // sign-in anyway; the login then stayed in their browser only, with no feedback.
  it("a member's Test connection asks for an admin instead of opening the sign-in", () => {
    const setApiError = vi.fn();
    mocks.storedLogin = { ...mocks.storedLogin, canManageLogin: false, hasStoredLogin: false };
    renderForm({ credentialDetails: TEAMS, setApiError });

    const { onConfigAuthRequired } = mocks.useCreateConfiguration.mock.calls.at(-1)[0];
    act(() => onConfigAuthRequired({ requires_authorization: true }, 'https://x', 'uuid-17:https://x'));

    expect(mocks.handleConfigAuthRequired).not.toHaveBeenCalled();
    expect(setApiError).toHaveBeenCalledWith('Not connected, ask a project editor or admin to log in');
  });

  it('an admin still gets the sign-in from Test connection', () => {
    renderForm({ credentialDetails: TEAMS });

    const { onConfigAuthRequired } = mocks.useCreateConfiguration.mock.calls.at(-1)[0];
    act(() => onConfigAuthRequired({ requires_authorization: true }, 'https://x', 'uuid-17:https://x'));

    expect(mocks.handleConfigAuthRequired).toHaveBeenCalledWith(
      { requires_authorization: true },
      'https://x',
      'uuid-17:https://x',
    );
  });

  it("a member's leftover browser token does not show as the project's login", () => {
    mocks.browserLoggedIn = true;
    mocks.storedLogin = { ...mocks.storedLogin, canManageLogin: false, hasStoredLogin: false };
    renderForm({ credentialDetails: TEAMS });

    const login = screen.getByText('Login');
    expect(login).toBeDisabled();
    expect(login.closest('[data-hint]')).toHaveAttribute(
      'data-hint',
      'Not connected, ask a project editor or admin to log in',
    );
    expect(screen.queryByText('Logout')).toBeNull();
  });

  it('an admin gets enabled buttons and no hint', () => {
    renderForm({ credentialDetails: TEAMS });

    const login = screen.getByText('Login');
    expect(login).not.toBeDisabled();
    expect(login.closest('[data-hint]')).toBeNull();
  });

  it('offers Logout when the login is stored on the credential, even with no browser token', () => {
    mocks.storedLogin.hasStoredLogin = true;
    renderForm({ credentialDetails: TEAMS });

    expect(screen.getByText('Logout')).toBeInTheDocument();
    expect(screen.queryByText('Login')).toBeNull();
  });

  it('Logout removes the stored login, then the browser token', async () => {
    mocks.storedLogin.hasStoredLogin = true;
    renderForm({ credentialDetails: TEAMS });

    await act(async () => mocks.LogoutModal.mock.calls.at(-1)[0].onConfirm());

    expect(mocks.storedLogin.removeLogin).toHaveBeenCalledTimes(1);
    expect(mocks.logout).toHaveBeenCalledWith('uuid-17:https://login.microsoftonline.com/t');
  });

  it('keeps the browser token when the stored login could not be removed', async () => {
    mocks.storedLogin.hasStoredLogin = true;
    mocks.storedLogin.removeLogin = vi.fn().mockResolvedValue(false);
    renderForm({ credentialDetails: TEAMS });

    await act(async () => mocks.LogoutModal.mock.calls.at(-1)[0].onConfirm());

    expect(mocks.logout).not.toHaveBeenCalled();
  });

  // Reported as #7492: on a Dataverse credential (tenant_id, no oauth_discovery_endpoint) the page built an
  // empty token key, so the save never found the token and the re-test reopened the sign-in forever.
  describe('Dataverse credential', () => {
    const DATAVERSE = {
      id: 21,
      project_id: 596,
      type: 'dataverse',
      uuid: 'uuid-dv',
      has_test_connection: true,
      data: { url: 'https://org.crm4.dynamics.com', tenant_id: 'tenant-1' },
      settings: { url: 'https://org.crm4.dynamics.com', tenant_id: 'tenant-1' },
    };
    const DV_KEY = 'uuid-dv:https://login.microsoftonline.com/tenant-1';

    it('keys the login by the tenant authority, the same key as the toolkit page', () => {
      renderForm({ credentialDetails: DATAVERSE });
      expect(mocks.useCreateConfiguration.mock.calls.at(-1)[0].oauthTokenKey).toBe(DV_KEY);
    });

    it('stores the sign-in token under that key, not the bare authority', () => {
      renderForm({ credentialDetails: DATAVERSE });
      const { onConfigAuthRequired } = mocks.useCreateConfiguration.mock.calls.at(-1)[0];
      const errorData = { auth_metadata: { server_url: 'https://login.microsoftonline.com/tenant-1' } };

      act(() => onConfigAuthRequired(errorData, undefined, DV_KEY));

      expect(mocks.handleConfigAuthRequired).toHaveBeenCalledWith(errorData, undefined, DV_KEY);
    });

    it('offers Login and Logout on the Dataverse credential page', () => {
      renderForm({ credentialDetails: DATAVERSE });
      expect(screen.getByText('Login')).toBeInTheDocument();
    });

    it('still re-tests after sign-in for credentials that do not store a login', async () => {
      const onTestConnection = vi.fn();
      mocks.useCreateConfiguration.mockReturnValue({ onTestConnection, isTestingConnection: false });
      mocks.storedLogin = { ...mocks.storedLogin, enabled: false, saveLogin: undefined };
      renderForm({ credentialDetails: { ...DATAVERSE, type: 'github' } });

      await act(async () => mocks.oauthOptions.onSuccess());

      expect(onTestConnection).toHaveBeenCalledTimes(1);
    });
  });
});

describe('CredentialForm sign-in by credential reference', () => {
  const SAVED = {
    id: 5,
    project_id: 596,
    type: 'teams',
    uuid: 'uuid-5',
    has_test_connection: true,
    settings: { client_id: 'c', client_secret: '{{secret.teams_secret}}' },
  };

  beforeEach(() => {
    mocks.isDirty = false;
    mocks.initialValues = undefined;
    mocks.useCreateConfiguration.mockReturnValue({ onTestConnection: vi.fn(), isTestingConnection: false });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('passes the reference of a saved credential with a clean form', () => {
    renderForm({ credentialDetails: SAVED });

    expect(mocks.oauthOptions.credentials.configuration_uuid).toBe('uuid-5');
    expect(mocks.oauthOptions.credentials.configuration_project_id).toBe(596);
    expect(mocks.oauthOptions.credentials.credential_type).toBe('teams');
  });

  it('keeps the reference of a dirty form when only an unrelated field changed', () => {
    mocks.isDirty = true;
    mocks.initialValues = SAVED;
    renderForm({ credentialDetails: { ...SAVED, settings: { ...SAVED.settings, elitea_title: 'renamed' } } });

    expect(mocks.oauthOptions.credentials.configuration_uuid).toBe('uuid-5');
    expect(mocks.oauthOptions.credentials.configuration_project_id).toBe(596);
  });

  it.each([
    ['client_id', { client_id: 'edited' }],
    ['the discovery endpoint', { oauth_discovery_endpoint: 'https://login.example.test/other' }],
    ['the tenant', { tenant_id: 'tenant-2' }],
    ['the scopes', { scopes: ['mail'] }],
  ])('sends no reference when the user changed %s', (_name, extra) => {
    mocks.isDirty = true;
    mocks.initialValues = SAVED;
    renderForm({ credentialDetails: { ...SAVED, settings: { ...SAVED.settings, ...extra } } });

    expect(mocks.oauthOptions.credentials.configuration_uuid).toBeUndefined();
    expect(mocks.oauthOptions.credentials.configuration_project_id).toBeUndefined();
  });

  it('sends the typed secret and no reference when the user changed the secret', () => {
    mocks.isDirty = true;
    mocks.initialValues = SAVED;
    renderForm({ credentialDetails: { ...SAVED, settings: { ...SAVED.settings, client_secret: 'typed' } } });

    expect(mocks.oauthOptions.credentials.client_secret).toBe('typed');
    expect(mocks.oauthOptions.credentials.configuration_uuid).toBeUndefined();
    expect(mocks.oauthOptions.credentials.configuration_project_id).toBeUndefined();
  });

  it('sends no reference when a dirty form has no saved secret to compare with', () => {
    mocks.isDirty = true;
    renderForm({ credentialDetails: SAVED });

    expect(mocks.oauthOptions.credentials.configuration_uuid).toBeUndefined();
  });

  it('passes no reference for a credential that is not saved yet', () => {
    renderForm({ credentialDetails: { ...SAVED, uuid: undefined, id: undefined, project_id: undefined } });

    expect(mocks.oauthOptions.credentials.configuration_uuid).toBeUndefined();
    expect(mocks.oauthOptions.credentials.configuration_project_id).toBeUndefined();
  });

  it.each([
    ['a private credential', { private: true }],
    ['a team credential', {}],
  ])('omits the project of %s when the details hold no project id', (_name, extra) => {
    renderForm({
      credentialDetails: { ...SAVED, project_id: undefined, settings: { ...SAVED.settings, ...extra } },
    });

    expect(mocks.oauthOptions.credentials.configuration_uuid).toBe('uuid-5');
    expect(mocks.oauthOptions.credentials.configuration_project_id).toBeUndefined();
  });
});

// #7919: Jira/Confluence sign in with an admin app next to their PAT; the app row opens the consent page
describe('CredentialForm Sign in mode (Jira)', () => {
  const APP = {
    id: 'app-dc',
    provider: 'atlassian_dc',
    client_id: 'dc-client',
    authorize_endpoint: 'https://jira.corp.test/rest/oauth2/latest/authorize',
    token_endpoint: 'https://jira.corp.test/rest/oauth2/latest/token',
    authorize_params: {},
    sign_in_scopes: ['WRITE'],
    pkce: true,
    provider_label: 'Atlassian Data Center',
  };
  const JIRA = {
    id: 21,
    project_id: 3,
    type: 'jira',
    uuid: 'uuid-21',
    has_test_connection: true,
    data: { base_url: 'https://jira.corp.test', oauth_app_id: 'app-dc' },
    settings: { base_url: 'https://jira.corp.test', oauth_app_id: 'app-dc' },
  };

  beforeEach(() => {
    mocks.isDirty = false;
    mocks.apps = [APP];
    mocks.storedLogin = {
      enabled: true,
      canManageLogin: true,
      hasStoredLogin: false,
      loginExpired: false,
      account: '',
      saveLogin: { configurationUuid: 'uuid-21', credentialType: 'jira' },
      removeLogin: vi.fn().mockResolvedValue(true),
    };
    mocks.searchParams = new URLSearchParams();
    mocks.useCreateConfiguration.mockReturnValue({ onTestConnection: vi.fn(), isTestingConnection: false });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.apps = [];
  });

  it.each([
    ['jira', JIRA],
    ['confluence', { ...JIRA, type: 'confluence' }],
  ])('shows Test connection next to Sign in for %s', (_type, credentialDetails) => {
    renderForm({ credentialDetails });

    expect(screen.getByText('Test connection')).toBeInTheDocument();
    expect(screen.getByText('Sign in')).toBeInTheDocument();
    expect(screen.getByTestId('credential-sign-in-status')).toHaveTextContent('Not signed in');
  });

  it('Sign in opens the consent page of the picked app, never a test connection', () => {
    const onTestConnection = vi.fn();
    mocks.useCreateConfiguration.mockReturnValue({ onTestConnection, isTestingConnection: false });
    renderForm({ credentialDetails: JIRA });

    act(() => screen.getByText('Sign in').click());

    expect(onTestConnection).not.toHaveBeenCalled();
    const [prompt, serverUrl, storageKey] = mocks.handleConfigAuthRequired.mock.calls.at(-1);
    expect(serverUrl).toBe(APP.authorize_endpoint);
    expect(storageKey).toBe('uuid-21:app-dc');
    const server = prompt.auth_metadata.resource_metadata.oauth_authorization_server;
    expect(server.token_endpoint).toBe(APP.token_endpoint);
    expect(prompt.auth_metadata.provided_settings).toMatchObject({
      mcp_client_id: 'dc-client',
      scopes: ['WRITE'],
    });
  });

  it('shows the account with Re-login and Log out once signed in', () => {
    mocks.storedLogin = { ...mocks.storedLogin, hasStoredLogin: true, account: 'admin' };
    renderForm({ credentialDetails: JIRA });

    expect(screen.getByTestId('credential-sign-in-status')).toHaveTextContent('Connected as admin');
    expect(screen.getByText('Re-login')).toBeInTheDocument();
    expect(screen.getByText('Log out')).toBeInTheDocument();
  });

  it('an expired login asks to sign in again', () => {
    mocks.storedLogin = { ...mocks.storedLogin, loginExpired: true, account: 'admin' };
    renderForm({ credentialDetails: JIRA });

    expect(screen.getByText('Sign in again')).toBeInTheDocument();
  });

  it('a member of a team credential sees who manages the login and cannot sign in', () => {
    mocks.storedLogin = { ...mocks.storedLogin, canManageLogin: false };
    renderForm({ credentialDetails: JIRA });

    expect(screen.getByTestId('credential-sign-in-status')).toHaveTextContent(
      /ask a project editor or admin/,
    );
    expect(screen.getByText('Sign in').closest('button')).toBeDisabled();
  });

  it('a PAT Jira credential keeps Test connection and shows no sign-in', () => {
    mocks.storedLogin = { ...mocks.storedLogin, enabled: false };
    renderForm({
      credentialDetails: {
        ...JIRA,
        data: { base_url: 'x', token: 't' },
        settings: { base_url: 'x', token: 't' },
      },
    });

    expect(screen.getByText('Test connection')).toBeInTheDocument();
    expect(screen.queryByText('Sign in')).toBeNull();
  });

  it('Save & Connect starts the app sign-in once on arrival', () => {
    mocks.searchParams = new URLSearchParams('connect=1');
    renderForm({ credentialDetails: JIRA });

    expect(mocks.handleConfigAuthRequired).toHaveBeenCalledTimes(1);
  });

  it('Save & Connect with an app that is gone says so instead of waiting', () => {
    mocks.apps = [];
    mocks.searchParams = new URLSearchParams('connect=1');
    const setApiError = vi.fn();
    renderForm({ credentialDetails: JIRA, setApiError });

    expect(mocks.handleConfigAuthRequired).not.toHaveBeenCalled();
    expect(setApiError).toHaveBeenCalledWith(expect.stringMatching(/not available/));
  });

  it('Save & Connect waits while the app list is still loading', () => {
    mocks.apps = [];
    mocks.appsFetching = true;
    mocks.searchParams = new URLSearchParams('connect=1');
    const setApiError = vi.fn();
    renderForm({ credentialDetails: JIRA, setApiError });
    mocks.appsFetching = false;

    expect(mocks.handleConfigAuthRequired).not.toHaveBeenCalled();
    expect(setApiError).not.toHaveBeenCalledWith(expect.stringMatching(/not available/));
  });
});
