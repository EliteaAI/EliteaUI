// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { mdToApplicationJson, parseMdFrontmatter } from '../importWizardParser.helpers';

const agentMarkdown = switchLine => `---
name: payroll-agent
description: Runs payroll
${switchLine}
---

Agent instructions.`;

const importedVersionMeta = switchLine => {
  const { frontmatter, body } = parseMdFrontmatter(agentMarkdown(switchLine));
  return mdToApplicationJson(frontmatter, body).applications[0].versions[0].meta;
};

describe('markdown import of the auto-discovery switch', () => {
  it('imports an agent exported while turned off as turned off', () => {
    expect(importedVersionMeta('discovery_off: true').discovery_off).toBe(true);
  });

  it.each(['discovery_off: "false"', 'discovery_off: 0', 'discovery_off: yes'])(
    'keeps an agent held back when the value is not a plain true or false, as the server does (%s)',
    switchLine => {
      expect(importedVersionMeta(switchLine).discovery_off).toBe(true);
    },
  );

  it.each(['', 'discovery_off: false', 'discovery_off:'])(
    'imports an agent that was not turned off without the switch (%s)',
    switchLine => {
      expect(importedVersionMeta(switchLine)).not.toHaveProperty('discovery_off');
    },
  );
});
