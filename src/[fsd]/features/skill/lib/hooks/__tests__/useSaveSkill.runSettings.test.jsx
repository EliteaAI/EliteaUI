// @vitest-environment jsdom
import { Formik, useFormikContext } from 'formik';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { act, cleanup, renderHook } from '@testing-library/react';

import useSaveSkill from '../useSaveSkill.hooks';

const spies = vi.hoisted(() => ({ updateSkill: vi.fn() }));

vi.mock('@/[fsd]/features/skill/api', () => ({
  useSkillUpdateMutation: () => [spies.updateSkill, { isLoading: false }],
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 2,
  useToast: () => ({ toastError: vi.fn(), toastSuccess: vi.fn() }),
}));

// What the editor seeds for a version that has no model saved: the project's default model and its reasoning effort
const SEEDED_RUN_SETTINGS = {
  ignore_project_context: false,
  llm_settings: { model_name: 'luna', model_project_id: 1, max_tokens: -1, reasoning_effort: 'medium' },
};

const useSaveWithForm = () => ({ save: useSaveSkill(), form: useFormikContext() });

const saveAfter = async edit => {
  spies.updateSkill.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  const { result } = renderHook(() => useSaveWithForm(), {
    wrapper: ({ children }) => (
      <Formik
        initialValues={{
          id: 7,
          name: 'skill-a',
          description: 'Sorts issues',
          version_details: { id: 70, instructions: 'Do it.', tags: [], run_settings: SEEDED_RUN_SETTINGS },
        }}
        onSubmit={vi.fn()}
      >
        {children}
      </Formik>
    ),
  });
  await act(async () => {
    edit(result.current.form);
  });
  await act(async () => {
    await result.current.save.onSave();
  });
  return spies.updateSkill.mock.calls[0][0];
};

describe('useSaveSkill run settings', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('does not send the seeded default model when only the name changes', async () => {
    const payload = await saveAfter(form => form.setFieldValue('name', 'skill-a-edited'));

    expect(payload.name).toBe('skill-a-edited');
    expect(payload.version).not.toHaveProperty('run_settings');
  });

  it('does not send the seeded default model when only the instructions change', async () => {
    const payload = await saveAfter(form => form.setFieldValue('version_details.instructions', 'New.'));

    expect(payload.version.instructions).toBe('New.');
    expect(payload.version).not.toHaveProperty('run_settings');
  });

  it('sends the run settings when the model settings change', async () => {
    const payload = await saveAfter(form =>
      form.setFieldValue('version_details.run_settings', {
        ...SEEDED_RUN_SETTINGS,
        llm_settings: { ...SEEDED_RUN_SETTINGS.llm_settings, reasoning_effort: 'high' },
      }),
    );

    expect(payload.version.run_settings.llm_settings.reasoning_effort).toBe('high');
  });

  it('sends the run settings when Include project context changes', async () => {
    const payload = await saveAfter(form =>
      form.setFieldValue('version_details.run_settings', {
        ...SEEDED_RUN_SETTINGS,
        ignore_project_context: true,
      }),
    );

    expect(payload.version.run_settings.ignore_project_context).toBe(true);
  });
});
