import { memo, useCallback } from 'react';

import { LLMSettingsConstants } from '@/[fsd]/shared/lib/constants';
import DiscreteSlider from '@/[fsd]/shared/ui/slider/DiscreteSlider';

const { CREATIVITY_LEVELS, DEFAULT_TEMPERATURE, temperatureToCreativityLevel } = LLMSettingsConstants;

/**
 * Creativity Slider Component
 * Maps temperature values to 5 discrete creativity levels (1-5), from the shared levels in llmSettings.constants
 */

const CreativitySlider = memo(props => {
  const { temperature = DEFAULT_TEMPERATURE, onChange } = props;

  const creativity = temperatureToCreativityLevel(temperature);

  const handleChange = useCallback(
    (event, newValue) => {
      const newTemperature = CREATIVITY_LEVELS[newValue].temperature;
      if (onChange) {
        onChange(newTemperature);
      }
    },
    [onChange],
  );

  const tooltipFormatter = useCallback(value => {
    return `${CREATIVITY_LEVELS[value].label} (${CREATIVITY_LEVELS[value].temperature})`;
  }, []);

  return (
    <DiscreteSlider
      label="Creativity"
      value={creativity}
      onChange={handleChange}
      min={1}
      max={5}
      levels={CREATIVITY_LEVELS}
      tooltipFormatter={tooltipFormatter}
      labelTooltip="Controls response randomness and creativity. Lower values produce more focused and deterministic outputs, while higher values generate more diverse and creative responses."
      aria-label="Creativity level"
    />
  );
});

CreativitySlider.displayName = 'CreativitySlider';

export default CreativitySlider;
