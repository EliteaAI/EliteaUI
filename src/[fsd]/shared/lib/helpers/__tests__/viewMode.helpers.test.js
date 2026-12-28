import { describe, expect, it } from 'vitest';

import { PUBLIC_PROJECT_ID, ViewMode } from '@/common/constants';

import { getLinkedEntityViewMode } from '../viewMode.helpers';

describe('getLinkedEntityViewMode', () => {
  it('is owner for an entity of the user project', () => {
    expect(getLinkedEntityViewMode({ projectId: PUBLIC_PROJECT_ID + 1 })).toBe(ViewMode.Owner);
  });

  it('is public for an entity of the public project', () => {
    expect(getLinkedEntityViewMode({ projectId: PUBLIC_PROJECT_ID })).toBe(ViewMode.Public);
    expect(getLinkedEntityViewMode({ projectId: String(PUBLIC_PROJECT_ID) })).toBe(ViewMode.Public);
  });

  it('is public when the parent page was opened in public mode', () => {
    expect(
      getLinkedEntityViewMode({ projectId: PUBLIC_PROJECT_ID + 1, parentViewMode: ViewMode.Public }),
    ).toBe(ViewMode.Public);
  });

  it('stays owner when the parent page is in owner mode or has no mode', () => {
    expect(
      getLinkedEntityViewMode({ projectId: PUBLIC_PROJECT_ID + 1, parentViewMode: ViewMode.Owner }),
    ).toBe(ViewMode.Owner);
    expect(getLinkedEntityViewMode({ projectId: PUBLIC_PROJECT_ID + 1, parentViewMode: undefined })).toBe(
      ViewMode.Owner,
    );
  });

  it('is owner without arguments', () => {
    expect(getLinkedEntityViewMode()).toBe(ViewMode.Owner);
  });
});
