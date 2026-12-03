import { describe, expect, it } from 'vitest';

import {
  findDuplicateNodeId,
  getDuplicateNodeIdError,
  getDuplicateNodeIdMessage,
  getYamlDuplicateNodeIdError,
} from '../pipelineNodeIds.helpers';

describe('findDuplicateNodeId', () => {
  it('returns the first id used by two nodes', () => {
    expect(findDuplicateNodeId([{ id: 'Summarize' }, { id: 'Classify' }, { id: 'Classify' }])).toBe(
      'Classify',
    );
  });

  it('returns undefined when every id is unique', () => {
    expect(findDuplicateNodeId([{ id: 'Summarize' }, { id: 'Classify' }])).toBeUndefined();
  });

  it('ignores ids that are not node names yet', () => {
    expect(findDuplicateNodeId([{ id: '' }, { id: '' }, {}, {}, { id: 1 }, { id: 1 }, null])).toBeUndefined();
  });

  it('returns undefined for a missing node list', () => {
    expect(findDuplicateNodeId(undefined)).toBeUndefined();
    expect(findDuplicateNodeId({ id: 'a' })).toBeUndefined();
  });
});

describe('getDuplicateNodeIdError', () => {
  it('names the duplicate id', () => {
    expect(getDuplicateNodeIdError([{ id: 'Done' }, { id: 'Done' }])).toBe(getDuplicateNodeIdMessage('Done'));
  });

  it('is empty for unique ids', () => {
    expect(getDuplicateNodeIdError([{ id: 'Done' }])).toBe('');
  });
});

describe('getYamlDuplicateNodeIdError', () => {
  it('finds a duplicate in the pipeline YAML', () => {
    const yamlCode = 'entry_point: Summarize\nnodes:\n  - id: Classify\n  - id: Classify\n';
    expect(getYamlDuplicateNodeIdError(yamlCode)).toBe(getDuplicateNodeIdMessage('Classify'));
  });

  it('is empty for YAML that does not parse or has no nodes', () => {
    expect(getYamlDuplicateNodeIdError('nodes: [\n')).toBe('');
    expect(getYamlDuplicateNodeIdError('')).toBe('');
    expect(getYamlDuplicateNodeIdError('state: {}\n')).toBe('');
  });
});
