import YAML from 'js-yaml';

import { DumpYamlHelpers } from '@/[fsd]/features/pipelines/flow-editor/lib/helpers';

// The backend dumps the draft with PyYAML, which indents lists differently from the editor; dumping it with the
// editor's own helper makes a diff compare like with like and the canvas start from its own format
export const toEditorYaml = yamlCode => {
  try {
    const parsed = YAML.load(yamlCode || '');
    return parsed && typeof parsed === 'object' ? DumpYamlHelpers.dumpYaml(parsed) : yamlCode;
  } catch {
    return yamlCode;
  }
};

const parseYamlOrNull = yamlCode => {
  try {
    return { parsed: YAML.load(yamlCode || '') };
  } catch {
    return null;
  }
};

// True when two YAML texts describe the same pipeline, whatever their indentation, quoting or spacing. Text that
// does not parse is only the same when it is identical.
export const isSameYamlContent = (first, second) => {
  if (first === second) return true;
  const left = parseYamlOrNull(first);
  const right = parseYamlOrNull(second);
  if (!left || !right) return false;
  return JSON.stringify(left.parsed ?? null) === JSON.stringify(right.parsed ?? null);
};
