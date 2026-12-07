// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  getImportedUUIDMap,
  getResponseItemImportUUID,
} from '@/[fsd]/entities/import-wizard/lib/helpers/importWizardForkImport.helpers';

// The agent fork sends `applications + skills`, and the backend indexes its response by that order.
const sentItems = [
  { import_uuid: 'agent-main', versions: [{ name: 'base', import_version_uuid: 'v-main' }] },
  { import_uuid: 'pipeline', versions: [{ name: 'base', import_version_uuid: 'v-pipeline' }] },
  { import_uuid: 'skill', versions: [{ name: 'base', import_version_uuid: 'v-skill' }] },
];

describe('getImportedUUIDMap', () => {
  afterEach(() => vi.restoreAllMocks());

  it('maps a skill whose index comes after the applications', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = {
      agents: [
        { index: 0, id: 10, versions: [{ name: 'base', id: 100 }] },
        { index: 1, id: 11, versions: [{ name: 'base', id: 110 }] },
      ],
      skills: [{ index: 2, id: 12, versions: [{ name: 'base', id: 120 }] }],
    };

    expect(getImportedUUIDMap(result, sentItems)).toEqual({
      'agent-main': { id: 10, versions: { 'v-main': 100 } },
      pipeline: { id: 11, versions: { 'v-pipeline': 110 } },
      skill: { id: 12, versions: { 'v-skill': 120 } },
    });
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('skips an entry whose index is outside the sent items instead of throwing', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = {
      agents: [{ index: 0, id: 10, versions: [{ name: 'base', id: 100 }] }],
      skills: [{ index: 7, id: 12, versions: [] }],
    };

    expect(getImportedUUIDMap(result, sentItems)).toEqual({
      'agent-main': { id: 10, versions: { 'v-main': 100 } },
    });
    expect(consoleError).not.toHaveBeenCalled();
  });
});

describe('getResponseItemImportUUID', () => {
  it('prefers the import_uuid named by the entry', () => {
    expect(getResponseItemImportUUID({ index: 0, import_uuid: 'skill' }, sentItems)).toBe('skill');
  });

  it('falls back to the item at the entry index', () => {
    expect(getResponseItemImportUUID({ index: 2 }, sentItems)).toBe('skill');
    expect(getResponseItemImportUUID({ index: 9 }, sentItems)).toBeUndefined();
  });
});
