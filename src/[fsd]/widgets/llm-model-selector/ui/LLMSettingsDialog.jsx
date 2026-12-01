import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { shallowEqual } from '@/[fsd]/shared/lib/utils';
import { Button, Modal } from '@/[fsd]/shared/ui';
import { VALIDATION_RULE, validateMaxTokens } from '@/[fsd]/widgets/llm-model-selector/lib';

import LLMSettings from './LLMSettings';

const LLMSettingsDialog = memo(props => {
  const {
    selectedModel,
    llmSettings = {},
    open,
    onApply,
    onCancel,
    showWebhookSecret = false,
    showStepsLimit = false,
    onResetToDefaults,
  } = props;

  const [localSettings, setLocalSettings] = useState(llmSettings);

  const onChangeLLMSettings = useCallback(
    field => value => {
      setLocalSettings(prev => ({
        ...prev,
        [field]: value,
      }));
    },
    [],
  );

  const handleOK = useCallback(() => onApply(localSettings), [localSettings, onApply]);

  const hasChanges = useMemo(() => !shallowEqual(localSettings, llmSettings), [localSettings, llmSettings]);

  const isDisabled = useMemo(() => {
    if (!hasChanges) return true;
    const validationResult = validateMaxTokens(localSettings?.max_tokens, selectedModel);
    return validationResult !== VALIDATION_RULE.VALID;
  }, [hasChanges, localSettings?.max_tokens, selectedModel]);

  useEffect(() => {
    setLocalSettings(llmSettings);
  }, [llmSettings, open]);

  const styles = llmSettingsDialogStyles();

  return (
    <Modal.BaseModal
      open={open}
      data-testid="model-settings-dialog"
      title="Model settings"
      titleVariant="headingMedium"
      onClose={onCancel}
      dialogSx={styles.content}
      content={
        <LLMSettings
          llmSettings={localSettings}
          model={selectedModel}
          onChangeLLMSettings={onChangeLLMSettings}
          showWebhookSecret={showWebhookSecret}
          showStepsLimit={showStepsLimit}
        />
      }
      actions={
        <>
          {onResetToDefaults && (
            <Button.BaseBtn
              variant="elitea"
              color="secondary"
              onClick={() => {
                onResetToDefaults();
                onCancel();
              }}
            >
              Reset to defaults
            </Button.BaseBtn>
          )}
          <Button.BaseBtn
            data-testid="model-settings-cancel-button"
            variant="elitea"
            color="secondary"
            onClick={onCancel}
          >
            Cancel
          </Button.BaseBtn>
          <Button.BaseBtn
            data-testid="model-settings-apply-button"
            variant="elitea"
            onClick={handleOK}
            disabled={isDisabled}
          >
            Apply
          </Button.BaseBtn>
        </>
      }
    />
  );
});

LLMSettingsDialog.displayName = 'LLMSettingsDialog';

/** @type {MuiSx} */
const llmSettingsDialogStyles = () => ({
  // Dialog margins (4rem) + header and footer (7.5rem) + content borders
  content: {
    maxHeight: 'calc(100vh - 11.75rem)',
    overflowY: 'auto',
  },
});

export default LLMSettingsDialog;
