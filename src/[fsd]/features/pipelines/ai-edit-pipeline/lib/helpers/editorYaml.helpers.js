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
