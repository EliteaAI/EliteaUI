import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useFormikContext } from 'formik';
import { useSelector } from 'react-redux';

import { Box, Button as MuiButton, Typography } from '@mui/material';

import { McpToolsHelpers } from '@/[fsd]/features/mcp/lib/helpers';
import { selectIndexesAvailable } from '@/[fsd]/features/toolkits/indexes/model/indexes.slice';
import { ModalConstants } from '@/[fsd]/shared/lib/constants';
import { useFormDirtyExcluding, useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { Button, Modal } from '@/[fsd]/shared/ui';
import { useToolkitEditMutation } from '@/api/toolkits';
import { PERMISSIONS } from '@/common/constants';
import eventEmitter from '@/common/eventEmitter';
import { buildErrorMessage } from '@/common/utils';
import { StyledCircleProgress } from '@/components/Chat/StyledComponents';
import useCheckPermission from '@/hooks/useCheckPermission';
import { ToolEvents, ValidateToolEventReason } from '@/pages/Applications/Components/Tools/consts';
import useDiscardApplicationChanges from '@/pages/Applications/useDiscardApplicationChanges';
import { TabBarItems } from '@/pages/Common/Components';

const ToolkitsTabBarContainer = memo(props => {
  const {
    onDiscard,
    onClearEditTool,
    hasNotSavedCredentials,
    toolSchema,
    hasValidationErrors = false,
    editToolDetail,
    publicToolkitData,
  } = props;

  const saveNewVersionButtonRef = useRef();
  const { toastError, toastSuccess } = useToast();
  const projectId = useSelectedProjectId();
  const { checkPermission } = useCheckPermission();
  const canUpdateToolkit = checkPermission(PERMISSIONS.toolkits.update);

  const { discardApplicationChanges } = useDiscardApplicationChanges(onDiscard);

  const { values, resetForm, initialValues } = useFormikContext();

  const isFormDirtyExcluding = useFormDirtyExcluding();

  const isIndexesAvailable = useSelector(selectIndexesAvailable);

  const [reasonFor, setReasonFor] = useState();
  const [alertSaving, setAlertSaving] = useState();

  const hasEditToolDetailChanges = useMemo(() => {
    if (!editToolDetail || !publicToolkitData) return false;
    return JSON.stringify(editToolDetail) !== JSON.stringify(publicToolkitData);
  }, [editToolDetail, publicToolkitData]);

  const isCompositelyDirty = useMemo(
    () => isFormDirtyExcluding || hasEditToolDetailChanges,
    [isFormDirtyExcluding, hasEditToolDetailChanges],
  );

  const shouldAlertSaving = useMemo(() => {
    const isEmbeddingModelDirty = values.settings.embedding_model !== initialValues.settings.embedding_model;

    return isCompositelyDirty && isEmbeddingModelDirty && isIndexesAvailable;
  }, [values, initialValues, isCompositelyDirty, isIndexesAvailable]);

  const [onSave, { isError: isSaveError, isSuccess: isSaveSuccess, error: saveError, isLoading: isSaving }] =
    useToolkitEditMutation();

  const onSaveRef = useRef(onSave);

  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  const handleConfirmSave = useCallback(() => {
    setReasonFor(ValidateToolEventReason.saveLatestVersion);
    eventEmitter.emit(ToolEvents.ToolkitsUpdateToolkit, ValidateToolEventReason.saveLatestVersion);
  }, []);

  const onClickSave = useCallback(() => {
    if (shouldAlertSaving) setAlertSaving(true);
    else handleConfirmSave();
  }, [handleConfirmSave, shouldAlertSaving]);

  const onSaveEvent = useCallback(
    async reason => {
      if (!canUpdateToolkit) return;

      if (reason === ValidateToolEventReason.saveLatestVersion) {
        setTimeout(async () => {
          const toolkitNameKey = Object.keys(toolSchema?.properties || {}).find(
            key => toolSchema?.properties?.[key]?.toolkit_name,
          );
          await onSave({
            projectId,
            toolId: values?.id,
            ...values,
            settings: McpToolsHelpers.withoutUnchangedAvailableTools(
              values?.settings,
              initialValues?.settings,
            ),
            name: toolkitNameKey ? values?.settings?.[toolkitNameKey] : values?.name,
          }).then(async () => {
            resetForm({ values });
          });

          setReasonFor('');
          onClearEditTool();
        }, 0);
      } else if (reason === ValidateToolEventReason.saveNewVersion) {
        saveNewVersionButtonRef.current?.onSaveVersion();
      }
    },
    [
      canUpdateToolkit,
      toolSchema?.properties,
      projectId,
      values,
      initialValues?.settings,
      onSave,
      onClearEditTool,
      resetForm,
    ],
  );

  const onDiscardAlertChanges = useCallback(() => {
    discardApplicationChanges();
    setAlertSaving(false);
  }, [discardApplicationChanges]);

  const shouldDisableSave = useMemo(
    () =>
      isSaving ||
      !canUpdateToolkit ||
      !isCompositelyDirty ||
      reasonFor === ValidateToolEventReason.saveNewVersion ||
      hasValidationErrors,
    [isSaving, canUpdateToolkit, isCompositelyDirty, reasonFor, hasValidationErrors],
  );

  const onResetValidateEvent = useCallback(async () => {
    setReasonFor('');
  }, []);

  useEffect(() => {
    eventEmitter.on(ToolEvents.SaveEvent, onSaveEvent);

    return () => {
      eventEmitter.off(ToolEvents.SaveEvent, onSaveEvent);
    };
  }, [onSaveEvent]);

  useEffect(() => {
    if (isSaveError) {
      toastError(buildErrorMessage(saveError));
    }
  }, [saveError, isSaveError, toastError]);

  useEffect(() => {
    if (isSaveSuccess) {
      toastSuccess('The toolkit has been updated successfully');

      if (alertSaving) setAlertSaving(false);
    }
  }, [isSaveSuccess, toastSuccess, alertSaving]);

  useEffect(() => {
    eventEmitter.on(ToolEvents.ResetValidateEvent, onResetValidateEvent);

    return () => {
      eventEmitter.off(ToolEvents.ResetValidateEvent, onResetValidateEvent);
    };
  }, [onResetValidateEvent]);

  return (
    <>
      <TabBarItems>
        <MuiButton
          data-testid="toolkit-detail-save-button"
          disabled={shouldDisableSave}
          variant="elitea"
          color="primary"
          onClick={onClickSave}
        >
          {hasNotSavedCredentials ? 'Save Credentials' : 'Save'}
          {isSaving && <StyledCircleProgress size={20} />}
        </MuiButton>
        <Button.DiscardButton
          dataTestId="toolkit-detail-discard-button"
          disabled={isSaving || !isCompositelyDirty}
          onDiscard={discardApplicationChanges}
        />
      </TabBarItems>

      <Modal.BaseModal
        hideSections
        open={alertSaving}
        variant={ModalConstants.MODAL_VARIANT.simple}
        title="Warning!"
        titleIcon={ModalConstants.MODAL_ICON_TYPE.warning}
        showCloseButton={false}
        content={
          <Typography>
            Are you sure to save changes for the Embedding Model? That will make all existing indexes
            non-operational. Make this decision considering the potential risks.
          </Typography>
        }
        actions={
          <Box sx={{ display: 'flex', gap: '1rem' }}>
            <MuiButton
              variant="elitea"
              color="secondary"
              onClick={onDiscardAlertChanges}
              disableRipple
            >
              Discard changes
            </MuiButton>
            <MuiButton
              variant="elitea"
              color="alarm"
              onClick={handleConfirmSave}
              disableRipple
              disabled={isSaving}
            >
              Save changes
            </MuiButton>
          </Box>
        }
      />
    </>
  );
});

ToolkitsTabBarContainer.displayName = 'ToolkitsTabBarContainer';

export default ToolkitsTabBarContainer;
