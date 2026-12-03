// @vitest-environment jsdom
import { Formik } from 'formik';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import SkillEditorSaveButton from '../SkillEditorSaveButton';

const saveResult = vi.hoisted(() => ({ current: true }));

vi.mock('@/[fsd]/features/skill/lib/hooks', () => ({
  useSaveSkill: () => ({ onSave: async () => saveResult.current, isSaving: false }),
}));
vi.mock('@/[fsd]/shared/ui', () => ({
  Button: {
    BaseBtn: ({ onClick, disabled, children }) => (
      <button
        onClick={onClick}
        disabled={disabled}
      >
        {children}
      </button>
    ),
  },
}));

const formValues = llmSettings => ({
  version_details: { instructions: 'Answer briefly', run_settings: { llm_settings: llmSettings } },
});

const clickSave = async ({ isSaved = true, initialModel = 'haiku', savedModel = 'haiku' } = {}) => {
  saveResult.current = isSaved;
  const onSaved = vi.fn();
  render(
    <Formik
      initialValues={formValues({ model_name: initialModel })}
      onSubmit={vi.fn()}
    >
      {({ setFieldValue }) => (
        <>
          <button
            onClick={() => setFieldValue('version_details.run_settings.llm_settings.model_name', savedModel)}
          >
            Pick
          </button>
          <button onClick={() => setFieldValue('version_details.instructions', 'Answer in detail')}>
            Edit
          </button>
          <SkillEditorSaveButton
            isDirty
            onSaved={onSaved}
          />
        </>
      )}
    </Formik>,
  );
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Edit' })));
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Pick' })));
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })));
  return onSaved;
};

describe('SkillEditorSaveButton', () => {
  afterEach(() => cleanup());

  it('reports the saved values and a changed version model', async () => {
    const onSaved = await clickSave({ savedModel: 'sonnet' });

    expect(onSaved).toHaveBeenCalledTimes(1);
    const [savedValues, isModelChanged] = onSaved.mock.calls[0];
    expect(savedValues.version_details.instructions).toBe('Answer in detail');
    expect(isModelChanged).toBe(true);
  });

  it('reports a save that kept the version model', async () => {
    const onSaved = await clickSave();

    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(onSaved.mock.calls[0][1]).toBe(false);
  });

  it('stays silent when the save fails', async () => {
    expect(await clickSave({ isSaved: false, savedModel: 'sonnet' })).not.toHaveBeenCalled();
  });
});
