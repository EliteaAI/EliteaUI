// @vitest-environment jsdom
import YAML from 'js-yaml';
import { describe, expect, it } from 'vitest';

import { isSameYamlContent, toEditorYaml } from '../editorYaml.helpers';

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

describe('isSameYamlContent', () => {
  it('is true for the same text', () => {
    expect(isSameYamlContent('a: 1', 'a: 1')).toBe(true);
  });

  it('ignores indentation, quoting and spacing the editor rewrites on its own', () => {
    expect(isSameYamlContent('nodes:\n- id: A\n  type: llm\n', 'nodes:\n  - id: "A"\n    type: llm\n')).toBe(
      true,
    );
  });

  it('is false when the content differs', () => {
    expect(isSameYamlContent('a: 1', 'a: 2')).toBe(false);
  });

  it('is false for text that does not parse, unless it is identical', () => {
    expect(isSameYamlContent('a: [', 'a: [1')).toBe(false);
    expect(isSameYamlContent('a: [', 'a: [')).toBe(true);
  });
});
