// @vitest-environment jsdom
import { useState } from 'react';

import { Field, Formik, useFormikContext } from 'formik';
import { RouterProvider, createMemoryRouter, useBlocker } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

import ApplicationVersionSelect from '../ApplicationVersionSelect';

const mocks = vi.hoisted(() => ({
  dispatch: vi.fn(),
  getVersionDetail: vi.fn(),
}));

vi.mock('react-redux', () => ({ useDispatch: () => mocks.dispatch }));
vi.mock('@/api/applications', () => ({
  useLazyGetApplicationVersionDetailQuery: () => [mocks.getVersionDetail],
}));
vi.mock('@/api/eliteaApi', () => ({
  eliteaApi: { util: { updateQueryData: (_endpoint, _args, update) => update } },
}));
vi.mock('@/common/utils', () => ({
  replaceVersionInPath: (next, pathname, current) => pathname.replace(`/${current}`, `/${next}`),
}));
vi.mock('@/hooks/application/useValidateApplicationVersion', () => ({
  useToolsValidationInfo: () => ({ totalValidationInfo: [] }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 1,
  useViewModeFromUrl: () => 'owner',
  useNameFromUrl: () => 'agent',
}));
vi.mock('@/[fsd]/entities/version', async () => ({
  LATEST_VERSION_NAME: 'base',
  VersionSelect: (await import('@/[fsd]/entities/version/ui/VersionSelect')).default,
  buildVersionOption: () => version => ({ value: version.id, label: version.name }),
  getDefaultVersionId: () => 10,
  useSetDefaultVersion: () => ({ handleSetDefaultVersion: vi.fn(), setDefaultVersionDialog: null }),
}));
vi.mock('@/[fsd]/entities/version/lib/helpers', () => ({
  buildVersionOption: () => version => ({ value: version.id, label: version.name }),
}));
vi.mock('@/[fsd]/entities/version/lib/hooks', () => ({
  useVersionSelectSearch: options => ({ filteredOptions: options, searchQuery: '', handleSearch: vi.fn() }),
}));
vi.mock('@/[fsd]/entities/version/ui', () => ({ VersionSelectOption: () => null }));
vi.mock('@/[fsd]/shared/ui/select', () => ({
  SingleSelect: ({ onValueChange }) => <button onClick={() => onValueChange(11)}>Switch version</button>,
}));
vi.mock('@/assets/publish-version.svg?react', () => ({ default: () => null }));
vi.mock('@/components/Icons/AttentionIcon', () => ({ default: () => null }));
vi.mock('@/components/Icons/PinIcon', () => ({ default: () => null }));

const versions = [
  { id: 10, name: 'base' },
  { id: 11, name: 'v2' },
];
const details = {
  10: { id: 10, name: 'base', instructions: 'Original instructions' },
  11: { id: 11, name: 'v2', instructions: 'Version 2 instructions' },
};

const Editor = () => {
  const { dirty } = useFormikContext();
  const blocker = useBlocker(dirty);

  return (
    <>
      <ApplicationVersionSelect />
      <Field
        name="version_details.instructions"
        aria-label="Instructions"
      />
      <button disabled={!dirty}>Save</button>
      <button disabled={!dirty}>Discard</button>
      {blocker.state === 'blocked' && (
        <>
          <button onClick={() => blocker.reset()}>Cancel navigation</button>
          <button onClick={() => blocker.proceed()}>Leave</button>
        </>
      )}
    </>
  );
};

const Page = () => {
  const [initialValues, setInitialValues] = useState({
    owner_id: 1,
    versions,
    version_details: details[10],
  });
  mocks.dispatch.mockImplementation(update => {
    setInitialValues(previous => {
      const next = { ...previous };
      update(next);
      return next;
    });
  });

  return (
    <Formik
      enableReinitialize
      initialValues={initialValues}
      onSubmit={() => {}}
    >
      <Editor />
    </Formik>
  );
};

describe('ApplicationVersionSelect navigation with unsaved edits', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getVersionDetail.mockImplementation(async ({ versionId }) => ({ data: details[versionId] }));
  });
  afterEach(cleanup);

  const openEditor = async (edit = true) => {
    const router = createMemoryRouter([{ path: '/agents/:tab/:agentId/:version', element: <Page /> }], {
      initialEntries: ['/agents/all/1/10'],
    });
    render(
      <ThemeProvider theme={createTheme()}>
        <RouterProvider router={router} />
      </ThemeProvider>,
    );
    await waitFor(() => expect(mocks.dispatch).toHaveBeenCalled());
    if (edit) {
      fireEvent.change(screen.getByLabelText('Instructions'), { target: { value: 'Unsaved draft' } });
      expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    }
    return router;
  };

  it('keeps the draft and dirty controls when switching is cancelled', async () => {
    const router = await openEditor();

    fireEvent.click(screen.getByRole('button', { name: 'Switch version' }));
    const cancel = await screen.findByRole('button', { name: 'Cancel navigation' });
    expect(screen.getByLabelText('Instructions')).toHaveValue('Unsaved draft');
    fireEvent.click(cancel);

    expect(router.state.location.pathname).toBe('/agents/all/1/10');
    expect(screen.getByLabelText('Instructions')).toHaveValue('Unsaved draft');
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Discard' })).toBeEnabled();
    expect(mocks.getVersionDetail).not.toHaveBeenCalledWith(expect.objectContaining({ versionId: 11 }));
  });

  it('loads the chosen version after confirming navigation', async () => {
    const router = await openEditor();

    fireEvent.click(screen.getByRole('button', { name: 'Switch version' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave' }));

    await waitFor(() => expect(screen.getByLabelText('Instructions')).toHaveValue('Version 2 instructions'));
    expect(router.state.location.pathname).toBe('/agents/all/1/11');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('switches immediately when there are no unsaved changes', async () => {
    const router = await openEditor(false);

    fireEvent.click(screen.getByRole('button', { name: 'Switch version' }));

    await waitFor(() => expect(screen.getByLabelText('Instructions')).toHaveValue('Version 2 instructions'));
    expect(router.state.location.pathname).toBe('/agents/all/1/11');
    expect(screen.queryByRole('button', { name: 'Cancel navigation' })).not.toBeInTheDocument();
  });
});
