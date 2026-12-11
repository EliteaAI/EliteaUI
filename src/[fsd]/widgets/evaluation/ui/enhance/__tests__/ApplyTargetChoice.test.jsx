// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import ApplyTargetChoice from '../ApplyTargetChoice';

vi.mock('@/[fsd]/shared/ui', () => ({
  Checkbox: {
    RadioButtonGroup: ({ value, onChange, items, testId }) => (
      <div data-testid={testId}>
        {items.map(item => (
          <label key={item.value}>
            <input
              type="radio"
              name="target"
              value={item.value}
              checked={value === item.value}
              disabled={item.disabled}
              onChange={() => onChange(item.value)}
            />
            {item.label}
            <span>{item.description}</span>
          </label>
        ))}
      </div>
    ),
  },
}));

describe('ApplyTargetChoice', () => {
  afterEach(() => cleanup());

  it('offers a new version or the version in place, named', () => {
    const onChange = vi.fn();
    render(
      <ApplyTargetChoice
        value="fork"
        onChange={onChange}
        versionName="base"
      />,
    );
    expect(screen.getByLabelText(/Create a new version/)).toBeChecked();
    expect(
      screen.getByText('"base" stays as it is; the edits go into a new draft version.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/Update "base" in place/));
    expect(onChange).toHaveBeenCalledWith('in_place');
  });

  it('locks a published version to a new version and says why', () => {
    render(
      <ApplyTargetChoice
        value="fork"
        onChange={vi.fn()}
        versionName="v2"
        isPublished
      />,
    );
    expect(screen.getByLabelText(/Update "v2" in place/)).toBeDisabled();
    expect(
      screen.getByText(/this version is published, and a published version is never edited/),
    ).toBeInTheDocument();
  });
});
