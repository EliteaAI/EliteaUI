import { memo, useCallback } from 'react';

import { Button } from '@/[fsd]/shared/ui';
import { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';

/** A choice shown as a chip. It is a toggle: selecting a chosen chip again clears it. */
const NpsSelectableChip = memo(props => {
  const { label, value, isSelected, onToggle, testId } = props;

  const handleClick = useCallback(() => onToggle(value), [onToggle, value]);

  return (
    <Button.BaseBtn
      variant={BUTTON_VARIANTS.secondary}
      aria-pressed={isSelected}
      onClick={handleClick}
      data-testid={testId}
      sx={isSelected ? styles.selected : styles.default}
    >
      {label}
    </Button.BaseBtn>
  );
});

NpsSelectableChip.displayName = 'NpsSelectableChip';

const chipBase = {
  minWidth: 0,
  height: 'auto',
  padding: '0.25rem 0.75rem',
  borderRadius: '0.5rem',
  fontWeight: 500,
  fontSize: '0.875rem',
  lineHeight: '1.5rem',
};

/** @type {MuiSx} */
const styles = {
  default: ({ palette }) => ({
    ...chipBase,
    background: palette.components.npsSurvey.optionBackground,
    border: '0.0625rem solid transparent',
    color: palette.text.alwaysDark,
    '&:hover': {
      background: palette.components.npsSurvey.optionBackgroundHover,
      border: `0.0625rem solid ${palette.components.npsSurvey.accent}`,
    },
    '&.Mui-focusVisible, &:focus-visible': {
      outline: `0.125rem solid ${palette.components.npsSurvey.accent}`,
      outlineOffset: '0.125rem',
    },
  }),
  selected: ({ palette }) => ({
    ...chipBase,
    background: palette.components.npsSurvey.accentSubtle,
    border: `0.0625rem solid ${palette.components.npsSurvey.accent}`,
    color: palette.text.alwaysDark,
    '&:hover': {
      background: palette.components.npsSurvey.accentSubtle,
      border: `0.0625rem solid ${palette.components.npsSurvey.accent}`,
    },
    '&.Mui-focusVisible, &:focus-visible': {
      outline: `0.125rem solid ${palette.components.npsSurvey.accent}`,
      outlineOffset: '0.125rem',
    },
  }),
};

export default NpsSelectableChip;
