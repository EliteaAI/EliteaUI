// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useFormDirtyExcluding } from '../useFormDirtyExcluding.hooks';

const formik = vi.hoisted(() => ({ value: {} }));
vi.mock('formik', () => ({ useFormikContext: () => formik.value }));

const dirtyFor = (initialValues, values) => {
  formik.value = { dirty: true, initialValues, values };
  return renderHook(() => useFormDirtyExcluding()).result.current;
};

describe('useFormDirtyExcluding', () => {
  // #7923: switching an auth option away and back nulls the other options' fields; nothing really changed
  it('treats a field cleared to null like one never set', () => {
    const saved = { settings: { base_url: 'https://api.github.com', oauth_app_id: 'a' } };
    const switchedBack = { settings: { ...saved.settings, access_token: null, username: null } };
    expect(dirtyFor(saved, switchedBack)).toBe(false);
  });

  it('still reports a real change', () => {
    const saved = { settings: { oauth_app_id: 'a' } };
    expect(dirtyFor(saved, { settings: { oauth_app_id: null, access_token: 't' } })).toBe(true);
  });

  it('ignores excluded fields', () => {
    expect(dirtyFor({ is_pinned: false, name: 'x' }, { is_pinned: true, name: 'x' })).toBe(false);
  });
});
