import { describe, expect, it, vi } from 'vitest';

import { buildCreateSkillPayload } from '../skillCreatePayload.helpers';

vi.mock('@/[fsd]/entities/version/lib/constants', () => ({ LATEST_VERSION_NAME: 'latest' }));

describe('buildCreateSkillPayload', () => {
  it('trims the name and description and puts the instructions in the latest version', () => {
    expect(
      buildCreateSkillPayload({
        projectId: 2,
        name: ' pdf-reader ',
        description: ' Reads PDFs ',
        instructions: 'Read it',
        versionDetails: undefined,
      }),
    ).toEqual({
      projectId: 2,
      name: 'pdf-reader',
      description: 'Reads PDFs',
      versions: [{ name: 'latest', instructions: 'Read it', tags: [], meta: {}, run_settings: null }],
    });
  });

  it('keeps the tags, meta and run settings set on the create page', () => {
    const { versions } = buildCreateSkillPayload({
      projectId: 2,
      name: 'a',
      description: 'b',
      instructions: 'c',
      versionDetails: {
        tags: [{ id: 1 }],
        meta: { icon_meta: 'x' },
        run_settings: { ignore_project_context: true },
      },
    });

    expect(versions[0].tags).toEqual([{ id: 1 }]);
    expect(versions[0].meta).toEqual({ icon_meta: 'x' });
    expect(versions[0].run_settings).toEqual({ ignore_project_context: true });
  });

  it('falls back to empty strings for missing text', () => {
    const payload = buildCreateSkillPayload({ projectId: 2 });

    expect(payload.name).toBe('');
    expect(payload.description).toBe('');
    expect(payload.versions[0].instructions).toBe('');
  });
});
