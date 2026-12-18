// @vitest-environment jsdom
import YAML from 'js-yaml';
import { describe, expect, it } from 'vitest';

import { toEditorYaml } from '../editorYaml.helpers';

describe('toEditorYaml', () => {
  it('keeps the content when the draft is dumped in the editor format', () => {
    const backendYaml = 'name: demo\nnodes:\n- id: a\n  type: llm\n- id: b\n  type: end\n';

    expect(YAML.load(toEditorYaml(backendYaml))).toEqual(YAML.load(backendYaml));
  });

  it('returns the text unchanged when it is not valid YAML', () => {
    const broken = 'nodes: [unclosed';

    expect(toEditorYaml(broken)).toBe(broken);
  });

  it('returns the text unchanged when it is a plain scalar, not a mapping', () => {
    expect(toEditorYaml('just text')).toBe('just text');
  });

  it('returns an empty value as it came', () => {
    expect(toEditorYaml('')).toBe('');
    expect(toEditorYaml(undefined)).toBeUndefined();
  });
});
