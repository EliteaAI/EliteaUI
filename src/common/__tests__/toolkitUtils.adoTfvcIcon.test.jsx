// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { getToolIcon, getToolIconByType } from '../toolkitUtils';

const theme = { palette: { icon: { default: '#fff' } } };

describe('icon of the ADO TFVC toolkit', () => {
  it('is the ADO Repos icon where the toolkit schema is not available', () => {
    expect(getToolIconByType('ado_tfvc', theme).type).toBe(getToolIconByType('ado_repos', theme).type);
    expect(getToolIconByType('ado_tfvc', theme).type).not.toBe(getToolIconByType('unknown', theme).type);
  });

  it('is the same icon when only the component is requested', () => {
    expect(getToolIcon('ado_tfvc')).toBe(getToolIcon('ado_repos'));
    expect(getToolIcon('ado_tfvc')).not.toBe(getToolIcon('unknown'));
  });
});
