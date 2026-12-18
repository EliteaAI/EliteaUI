import { describe, expect, it, vi } from 'vitest';

import { buildApplicationCreatePayload } from '../applicationCreatePayload.helpers';

vi.mock('@/pages/Pipelines/useSavePipeline', () => ({
  calculateNodesAndEdges: vi.fn(() => ({ nodes: [{ id: 'n' }], edges: [{ id: 'e' }] })),
}));
vi.mock('@/[fsd]/features/pipelines/flow-editor/lib/constants', () => ({
  FlowEditorConstants: { LAYOUT_VERSION: '2' },
}));
vi.mock('@/common/applicationUtils', () => ({
  filterEmptyStrings: list => (list || []).filter(item => item?.trim()),
}));

const values = {
  name: '  Flow  ',
  description: 'd',
  webhook_secret: 'secret',
  version_details: {
    instructions: 'agent instructions',
    tools: [{ id: 1 }],
    conversation_starters: ['a', ' '],
    welcome_message: 'hi',
    notes: 'n',
    agent_type: 'pipeline',
    meta: { step_limit: 10, icon_meta: { x: 1 }, internal_tools: ['t'] },
  },
};

describe('buildApplicationCreatePayload', () => {
  it('builds a pipeline: the YAML is the instructions and the layout comes with it', () => {
    const payload = buildApplicationCreatePayload({
      values,
      isPipeline: true,
      yamlCode: 'nodes: []',
      orientation: 'vertical',
    });
    const [version] = payload.versions;

    expect(payload.name).toBe('Flow');
    expect(payload.webhook_secret).toBe('secret');
    expect(version.instructions).toBe('nodes: []');
    expect(version.notes).toBe('n');
    expect(version.conversation_starters).toEqual(['a']);
    expect(version.pipeline_settings).toEqual({
      nodes: [{ id: 'n' }],
      edges: [{ id: 'e' }],
      orientation: 'vertical',
      layout_version: '2',
    });
    expect(version.meta).toEqual({ step_limit: 10, icon_meta: { x: 1 }, internal_tools: ['t'] });
  });

  it('builds an agent: its own instructions, no layout, no notes, only the icon in meta', () => {
    const [version] = buildApplicationCreatePayload({ values, isPipeline: false }).versions;

    expect(version.instructions).toBe('agent instructions');
    expect(version.pipeline_settings).toBeUndefined();
    expect(version.notes).toBeUndefined();
    expect(version.meta).toEqual({ icon_meta: { x: 1 }, step_limit: 10 });
  });

  it('falls back to defaults for an empty form', () => {
    const payload = buildApplicationCreatePayload({ values: {}, isPipeline: false });

    expect(payload.name).toBe('');
    expect(payload.webhook_secret).toBeNull();
    expect(payload.versions[0]).toMatchObject({ agent_type: 'openai', welcome_message: '', tools: [] });
    expect(payload.versions[0].meta.step_limit).toBe(25);
  });
});
