// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material';

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, within } from '@testing-library/react';

import IWModalDetails from '../IWModalDetails';

const state = vi.hoisted(() => ({ values: undefined }));

vi.mock('formik', () => ({
  useFormikContext: () => ({ values: state.values, setFieldValue: vi.fn() }),
}));
vi.mock('@/[fsd]/entities/import-wizard/api', () => ({
  useSkillsLimitsQuery: () => ({ data: undefined }),
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({ useSelectedProjectId: () => 7 }));
vi.mock('../IWModalEntityCard', () => ({
  default: ({ entity }) => <div data-testid={`card-${entity.import_uuid}`}>{entity.name}</div>,
}));
vi.mock('../IWModalEntityToolkitsField', () => ({
  default: ({ toolkits }) => (
    <div data-testid="toolkits-field">
      {toolkits.map(toolkit => (
        <div
          key={toolkit.import_uuid}
          data-testid={`toolkit-${toolkit.import_uuid}`}
        >
          {`${toolkit.agent_type ?? toolkit.type}:${toolkit.name}`}
        </div>
      ))}
    </div>
  ),
}));

const toolRef = importUUID => ({ type: 'toolkit', import_uuid: importUUID, settings: {} });

const toolkitItem = (importUUID, type, name) => ({
  entity: 'toolkits',
  import_uuid: importUUID,
  isSelected: true,
  type,
  name,
  settings: {},
});

// Mirrors the reported case: an agent with a toolkit, an MCP, a nested agent and a pipeline.
const buildValues = () => ({
  selectedProject: { id: 5 },
  importItems: [
    {
      entity: 'agents',
      import_uuid: 'agent-main',
      isSelected: true,
      name: 'Main agent',
      versions: [{ name: 'base', tools: [toolRef('tk-git'), toolRef('tk-mcp')] }],
    },
    {
      entity: 'agents',
      import_uuid: 'agent-nested',
      isSelected: true,
      name: 'New Agent',
      versions: [{ name: 'base', tools: [toolRef('tk-git')] }],
    },
    {
      entity: 'agents',
      import_uuid: 'pipeline-nested',
      isSelected: true,
      name: 'sample',
      versions: [{ name: 'base', agent_type: 'pipeline', tools: [] }],
    },
    toolkitItem('tk-git', 'github', 'AB git'),
    toolkitItem('tk-mcp', 'mcp', 'Asana'),
  ],
});

const renderDetails = isForking =>
  render(
    <ThemeProvider theme={createTheme()}>
      <IWModalDetails isForking={isForking} />
    </ThemeProvider>,
  );

describe('IWModalDetails nested toolkits', () => {
  beforeEach(() => {
    state.values = buildValues();
  });
  afterEach(() => cleanup());

  it('lists toolkits and MCPs under nested entities when forking', () => {
    renderDetails(true);

    const toolkits = screen.getByTestId('agent-import-preview-nested-toolkits');

    expect(within(toolkits).getByTestId('toolkit-tk-git')).toHaveTextContent('github:AB git');
    expect(within(toolkits).getByTestId('toolkit-tk-mcp')).toHaveTextContent('mcp:Asana');
    expect(screen.getByTestId('card-agent-nested')).toBeInTheDocument();
    expect(screen.getByTestId('card-pipeline-nested')).toBeInTheDocument();
  });

  it('lists a toolkit shared by several agents once', () => {
    state.values.importItems.push(toolkitItem('tk-git', 'github', 'AB git'));

    renderDetails(true);

    expect(screen.getAllByTestId('toolkit-tk-git')).toHaveLength(1);
  });

  it('shows the nested entities section when the agent has only toolkits', () => {
    state.values.importItems = state.values.importItems.filter(
      item => item.entity !== 'agents' || item.import_uuid === 'agent-main',
    );

    renderDetails(true);

    expect(screen.getByText('Nested entities')).toBeInTheDocument();
    expect(screen.getByTestId('toolkit-tk-mcp')).toBeInTheDocument();
  });

  it('shows no toolkits section when the agent has none', () => {
    state.values.importItems = state.values.importItems.filter(item => item.entity !== 'toolkits');

    renderDetails(true);

    expect(screen.queryByTestId('agent-import-preview-nested-toolkits')).not.toBeInTheDocument();
  });

  it('marks a pipeline tool with its agent type so the chip is not labelled "Agent"', () => {
    state.values.importItems.push(
      {
        entity: 'toolkits',
        import_uuid: 'tk-app-agent',
        isSelected: true,
        type: 'application',
        name: 'New Agent',
        settings: { import_uuid: 'agent-nested' },
      },
      {
        entity: 'toolkits',
        import_uuid: 'tk-app-pipeline',
        isSelected: true,
        type: 'application',
        name: 'sample',
        settings: { import_uuid: 'pipeline-nested' },
      },
    );

    renderDetails(true);

    expect(screen.getByTestId('toolkit-tk-app-pipeline')).toHaveTextContent('pipeline:sample');
    expect(screen.getByTestId('toolkit-tk-app-agent')).toHaveTextContent('application:New Agent');
  });

  it('keeps the import dialog unchanged', () => {
    // The import flow reads versions[0] of every nested item, so give toolkits an empty versions list here.
    state.values.importItems = state.values.importItems.map(item =>
      item.entity === 'toolkits' ? { ...item, versions: [] } : item,
    );

    renderDetails(false);

    expect(screen.queryByTestId('agent-import-preview-nested-toolkits')).not.toBeInTheDocument();
  });
});
