// @vitest-environment jsdom
import { useState } from 'react';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import darkPalette from '@/darkPalette';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import ToolCustom from '../ToolCustom';

const shared = vi.hoisted(() => ({ toolkitSchemas: {}, mcpSchemas: {}, toolkitNameProp: undefined }));

vi.mock('@/[fsd]/features/toolkits/lib/hooks', async () => {
  const { getToolkitSchema } = await vi.importActual('@/[fsd]/shared/lib/helpers/mcp.helpers.js');
  return {
    useToolkitNameProp: () => ({
      toolkitNameProp: shared.toolkitNameProp,
      getSchema: (type, meta) =>
        getToolkitSchema({ type, meta }, shared.toolkitSchemas, shared.mcpSchemas) || {},
      nameIsRequired: false,
    }),
  };
});

vi.mock('@/[fsd]/features/toolkits/lib/helpers', async () => ({
  ToolCustomHelpers: await vi.importActual('@/[fsd]/features/toolkits/lib/helpers/toolCustom.helpers.js'),
}));

vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useLanguageLinter: () => ({ extensions: [] }),
  useToast: () => ({ toastInfo: vi.fn() }),
}));

vi.mock('@/[fsd]/shared/ui', () => ({
  Field: {
    CodeMirrorEditor: props => (
      <textarea
        data-testid="json-editor"
        value={props.value}
        onChange={event => props.notifyChange(event.target.value)}
      />
    ),
  },
}));

const BUILT_IN_JIRA_SCHEMA = { required: ['jira_configuration'], properties: { jira_configuration: {} } };
const LOCAL_JIRA_SCHEMA = { properties: { selected_tools: {} } };
const REQUIRED_ERROR = 'These settings are required: jira_configuration';

const theme = createTheme({ palette: darkPalette });

const renderJsonView = editToolDetail =>
  render(
    <ThemeProvider theme={theme}>
      <ToolCustom editToolDetail={{ name: 'My Jira', settings: { selected_tools: [] }, ...editToolDetail }} />
    </ThemeProvider>,
  );

describe('ToolCustom JSON view validation', () => {
  afterEach(() => cleanup());

  it('validates a saved local jira MCP against its MCP schema', () => {
    shared.toolkitSchemas = { jira: BUILT_IN_JIRA_SCHEMA };
    shared.mcpSchemas = { jira: LOCAL_JIRA_SCHEMA };

    renderJsonView({ type: 'jira', meta: { local_mcp: true } });

    expect(screen.queryByText(REQUIRED_ERROR)).not.toBeInTheDocument();
  });

  it('applies the requirements of the local MCP schema', () => {
    shared.toolkitSchemas = { jira: BUILT_IN_JIRA_SCHEMA };
    shared.mcpSchemas = { jira: { required: ['server_token'], properties: { server_token: {} } } };

    renderJsonView({ type: 'jira', meta: { local_mcp: true } });

    expect(screen.getByText('These settings are required: server_token')).toBeInTheDocument();
  });

  it('still requires jira_configuration for a built-in jira toolkit', () => {
    shared.toolkitSchemas = { jira: BUILT_IN_JIRA_SCHEMA };
    shared.mcpSchemas = { jira: LOCAL_JIRA_SCHEMA };

    renderJsonView({ type: 'jira', meta: {} });

    expect(screen.getByText(REQUIRED_ERROR)).toBeInTheDocument();
  });

  it('skips the schema checks for a local MCP whose server is offline', () => {
    shared.toolkitSchemas = { jira: BUILT_IN_JIRA_SCHEMA };
    shared.mcpSchemas = {};

    renderJsonView({ type: 'jira', meta: { mcp: true, categories: ['MCP'] } });

    expect(screen.queryByText(REQUIRED_ERROR)).not.toBeInTheDocument();
  });
});

const LOCAL_JIRA = {
  type: 'jira',
  name: 'My Jira',
  settings: { selected_tools: [] },
  meta: { local_mcp: true },
};

const StatefulJsonView = props => {
  const { onSetEditToolDetail } = props;
  const [editToolDetail, setEditToolDetail] = useState(LOCAL_JIRA);
  return (
    <ThemeProvider theme={theme}>
      <ToolCustom
        editToolDetail={editToolDetail}
        setEditToolDetail={detail => {
          onSetEditToolDetail(detail);
          setEditToolDetail(detail);
        }}
      />
    </ThemeProvider>
  );
};

const typeJson = value => fireEvent.change(screen.getByTestId('json-editor'), { target: { value } });

const jsonWithTools = (tools, extra = {}) =>
  JSON.stringify({ name: 'My Jira', settings: { selected_tools: tools }, type: 'jira', ...extra });

describe('ToolCustom JSON view edits', () => {
  afterEach(() => cleanup());

  it.each([
    ['without', undefined],
    ['with', 'jira_name'],
  ])(
    'keeps a local jira MCP on its MCP schema across successive edits %s a toolkit name field',
    (_, nameProp) => {
      shared.toolkitNameProp = nameProp;
      shared.toolkitSchemas = { jira: BUILT_IN_JIRA_SCHEMA };
      shared.mcpSchemas = { jira: LOCAL_JIRA_SCHEMA };
      const onSetEditToolDetail = vi.fn();
      render(<StatefulJsonView onSetEditToolDetail={onSetEditToolDetail} />);

      typeJson(jsonWithTools(['jira_search']));
      typeJson(jsonWithTools(['jira_search', 'jira_get_issue']));

      expect(onSetEditToolDetail).toHaveBeenCalledTimes(2);
      expect(onSetEditToolDetail.mock.lastCall[0].meta).toEqual({ local_mcp: true });
      expect(screen.queryByText(REQUIRED_ERROR)).not.toBeInTheDocument();
    },
  );

  it('lets meta typed into the JSON override the stored one', () => {
    shared.toolkitNameProp = undefined;
    shared.toolkitSchemas = { jira: BUILT_IN_JIRA_SCHEMA };
    shared.mcpSchemas = { jira: LOCAL_JIRA_SCHEMA };
    const onSetEditToolDetail = vi.fn();
    render(<StatefulJsonView onSetEditToolDetail={onSetEditToolDetail} />);

    typeJson(jsonWithTools(['get_issue'], { meta: {} }));

    expect(onSetEditToolDetail.mock.lastCall[0].meta).toEqual({});
    expect(screen.getByText(REQUIRED_ERROR)).toBeInTheDocument();
  });
});
