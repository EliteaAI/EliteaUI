// @vitest-environment jsdom
import { Formik } from 'formik';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanup, render } from '@testing-library/react';

import { ToolkitForm } from '../ToolkitForm';

const form = vi.hoisted(() => ({ props: undefined }));

vi.mock('react-redux', () => ({ useSelector: select => select({ user: { personal_project_id: 2 } }) }));
vi.mock('@/[fsd]/features/mcp/lib/helpers/mcpAuth.helpers', () => ({ canonicalizeServerUrl: url => url }));
vi.mock('@/[fsd]/features/mcp', async () => ({
  McpAuthHelpers: {},
  McpPatBanner: () => null,
  McpSavedLoginHelpers: await vi.importActual('@/[fsd]/features/mcp/lib/helpers/mcpSavedLogin.helpers'),
}));
vi.mock('@/[fsd]/features/credentials/lib/helpers', () => ({ StoredLoginHelpers: {} }));
vi.mock('@/[fsd]/features/credentials/lib/hooks', () => ({
  useGetCurrentConfigurationAsSchemas: () => ({}),
}));
vi.mock('@/[fsd]/features/project-governance', () => ({ GovernanceReadinessCard: () => null }));
vi.mock('@/[fsd]/features/toolkits/lib/helpers', () => ({
  ToolComponentHelpers: {
    getToolComponent: () => props => {
      form.props = props;
      return null;
    },
  },
  ToolkitFormHelpers: {},
}));
vi.mock('@/[fsd]/features/toolkits/lib/hooks', () => ({
  useCollapsedSection: () => ({}),
  useGetCurrentToolkitSchemas: () => ({}),
  useToolkitNameProp: () => ({}),
}));
vi.mock('@/[fsd]/features/toolkits/ui', () => ({ ToolkitForm: { ToolCustom: () => null } }));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 3 }));
vi.mock('@/[fsd]/shared/ui/button/ViewRunHistoryButton.jsx', () => ({ default: () => null }));
vi.mock('@/[fsd]/shared/ui/tab-group-button', () => ({ FormViewToggle: () => null }));
vi.mock('@/[fsd]/shared/config', () => ({ store: {} }));
vi.mock('@/api/toolkits.js', () => ({
  useToolkitAvailableToolsQuery: () => ({}),
  useValidateToolkitQuery: () => ({}),
}));
vi.mock('@/hooks/application/useCreateConfiguration', () => ({ default: () => ({}) }));
vi.mock('@/hooks/toolkit/useIconMetaTooltipType.js', () => ({ useIconMetaTooltipType: () => undefined }));
vi.mock('../ToolkitSharedSwitch.jsx', () => ({ default: () => null }));
vi.mock('../ToolkitsOperationButtons.jsx', () => ({ default: () => null }));

const SCHEMA = { title: 'mcp', properties: { url: { type: 'string' } } };
const CLIENT_FIELDS = ['client_id', 'client_secret', 'scopes'];

describe('ToolkitForm hides the OAuth client fields a linked login replaces', () => {
  afterEach(cleanup);

  it.each([
    ['hidden for a login linked by title', { elitea_title: 'bot' }, CLIENT_FIELDS],
    ['hidden for a login linked only by uuid', { configuration_uuid: 'u1' }, CLIENT_FIELDS],
    ['shown without a linked login', undefined, []],
  ])('%s', (_case, mcp_login_configuration, expected) => {
    const toolkit = { type: 'mcp', name: 'T', settings: { mcp_login_configuration }, schema: SCHEMA };
    render(
      <MemoryRouter>
        <Formik
          initialValues={toolkit}
          onSubmit={vi.fn()}
        >
          <ToolkitForm
            editToolDetail={toolkit}
            onChangeToolDetail={vi.fn()}
            isMCP
          />
        </Formik>
      </MemoryRouter>,
    );

    expect(form.props.excludedFields.filter(field => CLIENT_FIELDS.includes(field))).toEqual(expected);
  });
});
