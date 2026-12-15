import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { Alert, Box, CircularProgress, Tooltip, Typography } from '@mui/material';

import { ModalConstants } from '@/[fsd]/shared/lib/constants';
import { Banner, Input, Modal } from '@/[fsd]/shared/ui';
import BaseBtn, { BUTTON_VARIANTS } from '@/[fsd]/shared/ui/button/BaseBtn';
import ArrowBackIcon from '@/components/Icons/ArrowBackIcon';

import {
  COMPARE_ENTITY_TYPES,
  COMPARE_MESSAGES,
  COMPARE_MODES,
  COMPARE_STEPS_BY_ENTITY,
  PUBLIC_AGENT_COMPARE_STEPS,
  SKILL_COMPARE_STEPS,
} from '../lib/constants/compareVersions.constants';
import { CompareSkillControlsContext } from '../lib/context';
import {
  filterEmptyStarters,
  hasUnsavedEdits,
  isSkillContentEdit,
  pickUnsavedEdits,
  splitSkillEdits,
  validatePipelineYaml,
} from '../lib/helpers';
import ComparePublicVersionSelector from './ComparePublicVersionSelector';
import CompareVersionSelector from './CompareVersionSelector';
import CompareVersionsStepIndicator from './CompareVersionsStepIndicator';
import {
  CompareInstructionsStep,
  CompareNestedAgentsStep,
  ComparePipelineYamlStep,
  CompareRunSettingsSchedulesStep,
  CompareRunSettingsStep,
  CompareToolsSkillsStep,
  CompareUserInteractionStep,
} from './steps';

const DISCARD_TARGETS = {
  close: 'close',
  changeVersions: 'changeVersions',
  navigate: 'navigate',
};

const VALID_YAML = { valid: true, message: '' };

const validateEditedYaml = (isPipeline, instructions) =>
  isPipeline && instructions !== undefined ? validatePipelineYaml(instructions) : VALID_YAML;

const invalidInstructionsReason = (
  entityType,
  instructions,
  storedInstructions,
  yamlValidation,
  isPublic = false,
) => {
  if (instructions === undefined || instructions === storedInstructions) return undefined;
  // Skills, and the agent compared with a public version, cannot be saved without instructions
  if (entityType === COMPARE_ENTITY_TYPES.skill || isPublic) {
    return instructions.trim() ? undefined : COMPARE_MESSAGES.blankInstructions;
  }
  return yamlValidation.valid ? undefined : COMPARE_MESSAGES.invalidPipelineYaml;
};

const toSavePayload = edits =>
  edits.conversation_starters === undefined
    ? edits
    : { ...edits, conversation_starters: filterEmptyStarters(edits.conversation_starters) };

// Skills are saved with their own button: the other Save buttons leave the staged skill changes alone
const withoutSkillEdits = edits => splitSkillEdits(edits).fieldEdits;

const PHASES = {
  SELECTION: 'selection',
  LOADING: 'loading',
  WIZARD: 'wizard',
};

const CompareVersionsModal = memo(props => {
  const {
    open,
    onClose,
    entityType,
    leftVersionId,
    versions = [],
    onLoadVersions,
    savingLeftKeys,
    savingRightKeys,
    onSaveLeft,
    onSaveRight,
    onSaveAsVersion,
    resetSavingState,
    // Pipelines: the editor has unsaved changes, so the open version can't be saved from here
    isEditorDirty = false,
    entityId,
    canListSchedules = false,
    isScheduleAdmin = false,
    // Called after the dialog closes, to open a schedule (pipelines)
    onOpenSchedule,
    // "public": the right side is a published version of the public agent this agent was forked from (read only),
    // and the user picks which version of this agent to compare it with
    mode = COMPARE_MODES.versions,
    // The user may change their own version (the left side); without it, both sides are read only
    canEditLeft = true,
    // Skills of an agent can be attached, detached, moved to another version and edited (Compare versions only);
    // the host supplies the skill-specific controls
    renderSkillVersionSelect,
    renderSkillContentEditor,
    renderSkillContentDiff,
    // Public comparison: the skill of this project to attach in place of a public one
    resolveSkillToAttach,
    publicVersions = [],
    isLoadingPublicVersions = false,
    publicLoadError = '',
    renderFilesStep,
  } = props;

  const isPublic = mode === COMPARE_MODES.public;

  // Attaching a public skill by its name is for the public comparison only
  const skillControls = useMemo(
    () => ({
      renderSkillVersionSelect,
      renderSkillContentEditor,
      renderSkillContentDiff,
      resolveSkillToAttach: isPublic ? resolveSkillToAttach : undefined,
    }),
    [
      renderSkillVersionSelect,
      renderSkillContentEditor,
      renderSkillContentDiff,
      resolveSkillToAttach,
      isPublic,
    ],
  );

  const [phase, setPhase] = useState(PHASES.SELECTION);
  const [localVersionId, setLocalVersionId] = useState(leftVersionId ?? null);
  const [rightVersionId, setRightVersionId] = useState(null);
  const [leftData, setLeftData] = useState(null);
  const [rightData, setRightData] = useState(null);
  const [leftVersionMeta, setLeftVersionMeta] = useState(null);
  const [rightVersionMeta, setRightVersionMeta] = useState(null);
  const [leftEdits, setLeftEdits] = useState({});
  const [rightEdits, setRightEdits] = useState({});
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [loadError, setLoadError] = useState(null);
  const [discardTarget, setDiscardTarget] = useState(null);
  // The schedule Open schedule asks for while the discard confirm is shown: { scheduleId, versionId }
  const [pendingSchedule, setPendingSchedule] = useState(null);
  // The sub-agents of both versions, and theirs in turn, paired and ready to show (agents only)
  const [nestedRows, setNestedRows] = useState([]);
  const [versionName, setVersionName] = useState('');
  const [showVersionDialog, setShowVersionDialog] = useState(false);
  const [isCreatingVersion, setIsCreatingVersion] = useState(false);
  const [createError, setCreateError] = useState('');

  const hasFiles = Boolean(leftData?.files?.length || rightData?.files?.length);

  const steps = useMemo(() => {
    const baseSteps = isPublic
      ? PUBLIC_AGENT_COMPARE_STEPS
      : (COMPARE_STEPS_BY_ENTITY[entityType] ?? SKILL_COMPARE_STEPS);
    // The sub-agents step is only worth a click when either version has sub-agents
    return baseSteps.filter(
      step => (step.key !== 'sub-agents' || nestedRows.length > 0) && (step.key !== 'files' || hasFiles),
    );
  }, [isPublic, entityType, nestedRows.length, hasFiles]);
  const isPipeline = entityType === COMPARE_ENTITY_TYPES.pipeline;
  // Comparing with a public version, a user without edit rights can only read their own version too
  const isLeftReadOnly = isPublic && !canEditLeft;
  const isLastStep = activeStepIndex === steps.length - 1;
  const leftSaveDisabledReason = isEditorDirty ? COMPARE_MESSAGES.editorDirtySave : undefined;
  // In public mode the user chooses the version of this agent; otherwise it is the open one
  const effectiveLeftId = isPublic ? localVersionId : leftVersionId;

  const leftVersion = useMemo(
    () => leftVersionMeta ?? versions.find(v => v.id === effectiveLeftId),
    [leftVersionMeta, versions, effectiveLeftId],
  );
  const rightVersion = useMemo(
    () => rightVersionMeta ?? (isPublic ? publicVersions : versions).find(v => v.id === rightVersionId),
    [rightVersionMeta, isPublic, publicVersions, versions, rightVersionId],
  );
  const availableVersions = useMemo(
    () => versions.filter(v => v.id !== leftVersionId),
    [versions, leftVersionId],
  );

  useEffect(() => {
    if (open) {
      setLocalVersionId(leftVersionId ?? null);
      if (isPublic) {
        // The public versions arrive after the dialog opens; the newest one is picked below once they are here
        setRightVersionId(null);
        return;
      }
      const sorted = [...availableVersions].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      setRightVersionId(sorted[0]?.id ?? null);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open || !isPublic || rightVersionId !== null) return;
    const newest = [...publicVersions].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
    if (newest) setRightVersionId(newest.id);
  }, [open, isPublic, publicVersions, rightVersionId]);

  useEffect(() => {
    if (!open) {
      setPhase(PHASES.SELECTION);
      setLocalVersionId(leftVersionId ?? null);
      setRightVersionId(null);
      setLeftData(null);
      setRightData(null);
      setLeftVersionMeta(null);
      setRightVersionMeta(null);
      setLeftEdits({});
      setRightEdits({});
      setNestedRows([]);
      setActiveStepIndex(0);
      setLoadError(null);
      setDiscardTarget(null);
      setPendingSchedule(null);
      setShowVersionDialog(false);
      setVersionName('');
      setCreateError('');
      resetSavingState?.();
    }
  }, [open, resetSavingState]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCompare = useCallback(async () => {
    if (!rightVersionId || !effectiveLeftId) return;
    setPhase(PHASES.LOADING);
    setLoadError(null);

    try {
      const result = await onLoadVersions(effectiveLeftId, rightVersionId);
      setLeftData(result.leftData);
      setRightData(result.rightData);
      setLeftVersionMeta(result.leftVersionMeta);
      setRightVersionMeta(result.rightVersionMeta);
      setNestedRows(result.nestedRows ?? []);
      setLeftEdits({});
      setRightEdits({});
      setActiveStepIndex(0);
      setPhase(PHASES.WIZARD);
    } catch {
      setLoadError('Failed to load version details. Please try again.');
      setPhase(PHASES.SELECTION);
    }
  }, [rightVersionId, effectiveLeftId, onLoadVersions]);

  const isLeftDirty = useMemo(() => hasUnsavedEdits(leftEdits, leftData), [leftEdits, leftData]);
  const isRightDirty = useMemo(() => hasUnsavedEdits(rightEdits, rightData), [rightEdits, rightData]);
  const isDirty = isLeftDirty || isRightDirty;
  // What each side's own Save buttons would store: the version fields, and apart from them, the skills
  const leftFieldEdits = useMemo(() => withoutSkillEdits(leftEdits), [leftEdits]);
  const rightFieldEdits = useMemo(() => withoutSkillEdits(rightEdits), [rightEdits]);
  const isLeftFieldsDirty = useMemo(
    () => hasUnsavedEdits(leftFieldEdits, leftData),
    [leftFieldEdits, leftData],
  );
  const isRightFieldsDirty = useMemo(
    () => hasUnsavedEdits(rightFieldEdits, rightData),
    [rightFieldEdits, rightData],
  );
  const leftSaving = Object.keys(savingLeftKeys ?? {}).length > 0;
  const rightSaving = Object.keys(savingRightKeys ?? {}).length > 0;
  const isComparisonSaving = leftSaving || rightSaving || isCreatingVersion;

  const handleClose = useCallback(() => {
    if (isComparisonSaving) return;
    if (isDirty) {
      setDiscardTarget(DISCARD_TARGETS.close);
    } else {
      onClose();
    }
  }, [isComparisonSaving, isDirty, onClose]);

  const openSchedule = useCallback(
    (scheduleId, versionId) => {
      onClose();
      onOpenSchedule?.(scheduleId, versionId);
    },
    [onClose, onOpenSchedule],
  );

  const handleOpenSchedule = useCallback(
    (scheduleId, versionId) => {
      if (isComparisonSaving) return;
      if (isDirty) {
        setPendingSchedule({ scheduleId, versionId });
        setDiscardTarget(DISCARD_TARGETS.navigate);
      } else {
        openSchedule(scheduleId, versionId);
      }
    },
    [isDirty, isComparisonSaving, openSchedule],
  );

  const handleDiscardConfirm = useCallback(() => {
    const target = discardTarget;
    setDiscardTarget(null);
    if (target === DISCARD_TARGETS.close) {
      onClose();
    } else if (target === DISCARD_TARGETS.navigate) {
      openSchedule(pendingSchedule?.scheduleId, pendingSchedule?.versionId);
    } else if (target === DISCARD_TARGETS.changeVersions) {
      setLeftEdits({});
      setRightEdits({});
      setActiveStepIndex(0);
      setPhase(PHASES.SELECTION);
      setLeftVersionMeta(null);
      setRightVersionMeta(null);
    }
  }, [discardTarget, onClose, openSchedule, pendingSchedule]);

  const handleSaveLeftField = useCallback(
    fieldPayload =>
      onSaveLeft?.({
        fieldPayload,
        data: leftData,
        edits: leftEdits,
        versionId: effectiveLeftId,
        versionName: leftVersion?.name,
        matchSkillsByName: isPublic,
        setEdits: setLeftEdits,
        setData: setLeftData,
      }),
    [leftData, leftEdits, effectiveLeftId, leftVersion?.name, isPublic, onSaveLeft],
  );

  const handleSaveRightField = useCallback(
    fieldPayload =>
      onSaveRight?.({
        fieldPayload,
        data: rightData,
        edits: rightEdits,
        versionId: rightVersionId,
        versionName: rightVersion?.name,
        setEdits: setRightEdits,
        setData: setRightData,
      }),
    [rightData, rightEdits, rightVersionId, rightVersion?.name, onSaveRight],
  );

  const handlePrevious = useCallback(() => setActiveStepIndex(prev => Math.max(0, prev - 1)), []);
  const handleNext = useCallback(
    () => setActiveStepIndex(prev => Math.min(steps.length - 1, prev + 1)),
    [steps.length],
  );

  const handleChangeVersions = useCallback(() => {
    if (isComparisonSaving) return;
    if (isDirty) {
      setDiscardTarget(DISCARD_TARGETS.changeVersions);
    } else {
      setActiveStepIndex(0);
      setPhase(PHASES.SELECTION);
      setLeftVersionMeta(null);
      setRightVersionMeta(null);
    }
  }, [isDirty, isComparisonSaving]);

  const leftYamlValidation = useMemo(
    () => validateEditedYaml(isPipeline, leftEdits.instructions),
    [isPipeline, leftEdits.instructions],
  );
  const rightYamlValidation = useMemo(
    () => validateEditedYaml(isPipeline, rightEdits.instructions),
    [isPipeline, rightEdits.instructions],
  );
  const leftInvalidReason = invalidInstructionsReason(
    entityType,
    leftEdits.instructions,
    leftData?.instructions,
    leftYamlValidation,
    isPublic,
  );
  const rightInvalidReason = invalidInstructionsReason(
    entityType,
    rightEdits.instructions,
    rightData?.instructions,
    rightYamlValidation,
    isPublic,
  );
  const leftSaveReason = leftSaveDisabledReason ?? leftInvalidReason;
  const hasSharedSkillEdits = Object.values(pickUnsavedEdits(leftEdits, leftData)).some(isSkillContentEdit);
  const saveAsReason =
    leftSaveReason ??
    (hasSharedSkillEdits ? 'Save or discard the shared skill edits before creating a version.' : undefined);
  const duplicateVersionName = versions.some(version => version.name === versionName.trim());

  const handleSaveAllLeft = useCallback(() => {
    handleSaveLeftField(toSavePayload(pickUnsavedEdits(leftEdits, leftData)));
  }, [handleSaveLeftField, leftEdits, leftData]);

  const handleCreateVersion = useCallback(async () => {
    const name = versionName.trim();
    if (!name || duplicateVersionName || !onSaveAsVersion || isCreatingVersion) return;
    setIsCreatingVersion(true);
    setCreateError('');
    try {
      const result = await onSaveAsVersion({
        name,
        versionId: effectiveLeftId,
        data: leftData,
        edits: toSavePayload(pickUnsavedEdits(leftEdits, leftData)),
      });
      if (result?.created) {
        setShowVersionDialog(false);
        setVersionName('');
        if (result.complete) {
          setLeftEdits({});
          if (isRightDirty) {
            setDiscardTarget(DISCARD_TARGETS.close);
          } else {
            onClose();
          }
        }
      }
    } catch {
      setCreateError('Failed to create version. Please try again.');
    } finally {
      setIsCreatingVersion(false);
    }
  }, [
    versionName,
    duplicateVersionName,
    onSaveAsVersion,
    isCreatingVersion,
    effectiveLeftId,
    leftData,
    leftEdits,
    isRightDirty,
    onClose,
  ]);

  // Your own version has a header Save unless it is read only; a public version never has one
  const leftHeaderSave = useMemo(
    () =>
      isLeftReadOnly
        ? undefined
        : {
            isDirty: isLeftFieldsDirty,
            isSaving: Object.keys(savingLeftKeys ?? {}).length > 0,
            disabledReason: leftSaveDisabledReason ?? leftInvalidReason,
            onSave: () => handleSaveLeftField(toSavePayload(leftFieldEdits)),
          },
    [
      isLeftReadOnly,
      isLeftFieldsDirty,
      leftFieldEdits,
      savingLeftKeys,
      leftSaveDisabledReason,
      leftInvalidReason,
      handleSaveLeftField,
    ],
  );

  const rightHeaderSave = useMemo(
    () =>
      isPublic
        ? undefined
        : {
            isDirty: isRightFieldsDirty,
            isSaving: Object.keys(savingRightKeys ?? {}).length > 0,
            disabledReason: rightInvalidReason,
            onSave: () => handleSaveRightField(toSavePayload(rightFieldEdits)),
          },
    [
      isPublic,
      isRightFieldsDirty,
      rightFieldEdits,
      savingRightKeys,
      rightInvalidReason,
      handleSaveRightField,
    ],
  );

  // "Save skills <version>": only the staged skill changes that still differ from what is stored
  const buildSkillsSave = (edits, data, isSaving, disabledReason, onSave) => {
    const skillEdits = pickUnsavedEdits(splitSkillEdits(edits).skillEdits, data);
    return {
      isDirty: Object.keys(skillEdits).length > 0,
      isSaving,
      disabledReason,
      onSave: () => onSave(skillEdits),
    };
  };
  const leftSkillsSave = buildSkillsSave(
    leftEdits,
    leftData,
    Object.keys(savingLeftKeys ?? {}).length > 0,
    leftSaveDisabledReason,
    handleSaveLeftField,
  );
  const rightSkillsSave = buildSkillsSave(
    rightEdits,
    rightData,
    Object.keys(savingRightKeys ?? {}).length > 0,
    undefined,
    handleSaveRightField,
  );

  // A value can be a function of the edit staged so far: a change that waits for something (the skill to attach is
  // looked up first) is then applied to the latest edits, not to the ones of the moment it was started
  const stageEdit = useCallback(
    (setEdits, field, val) =>
      setEdits(prev => ({ ...prev, [field]: typeof val === 'function' ? val(prev[field]) : val })),
    [],
  );
  const onLeftEdit = useCallback((field, val) => stageEdit(setLeftEdits, field, val), [stageEdit]);
  const onRightEdit = useCallback((field, val) => stageEdit(setRightEdits, field, val), [stageEdit]);

  const renderStep = stepKey => {
    if (!leftData || !rightData) return null;
    const stepProps = {
      leftVersion,
      rightVersion,
      leftData,
      rightData,
      leftEdits,
      rightEdits,
      onLeftEdit,
      onRightEdit,
      // A public version can be read and copied from, but not changed. Your own version can be, with edit rights.
      leftReadOnly: isLeftReadOnly,
      rightReadOnly: isPublic,
    };
    const headerSaveProps = { leftHeaderSave, rightHeaderSave };

    switch (stepKey) {
      case 'instructions':
        return (
          <CompareInstructionsStep
            {...stepProps}
            {...headerSaveProps}
          />
        );
      case 'files':
        return renderFilesStep?.({ ...stepProps, ...headerSaveProps }) ?? null;
      case 'user-interaction':
        return (
          <CompareUserInteractionStep
            {...stepProps}
            {...headerSaveProps}
            alwaysShowStarters={isPipeline}
          />
        );
      case 'tools-skills':
        return (
          <CompareToolsSkillsStep
            {...stepProps}
            skillsEditable
            compareSkillVersions={!isPublic}
            leftSkillsSave={leftSkillsSave}
            rightSkillsSave={rightSkillsSave}
          />
        );
      case 'sub-agents':
        return (
          <CompareNestedAgentsStep
            leftVersion={leftVersion}
            rightVersion={rightVersion}
            nestedRows={nestedRows}
            mode={mode}
          />
        );
      case 'run-settings':
        return <CompareRunSettingsStep {...stepProps} />;
      case 'pipeline-yaml':
        return (
          <ComparePipelineYamlStep
            {...stepProps}
            {...(activeStepKey === 'pipeline-yaml' ? headerSaveProps : {})}
            leftYamlValidation={leftYamlValidation}
            rightYamlValidation={rightYamlValidation}
          />
        );
      case 'tools':
        return (
          <CompareToolsSkillsStep
            {...stepProps}
            emptyText={COMPARE_MESSAGES.noPipelineTools}
          />
        );
      case 'run-settings-schedules':
        return (
          <CompareRunSettingsSchedulesStep
            {...stepProps}
            entityId={entityId}
            canListSchedules={canListSchedules}
            isScheduleAdmin={isScheduleAdmin}
            onOpenSchedule={handleOpenSchedule}
          />
        );
      default:
        return null;
    }
  };

  const activeStepKey = steps[activeStepIndex]?.key;
  // The YAML editors stay mounted while other steps show, so expanded blocks and scroll survive a step change
  const keepsYamlMounted = isPipeline && phase === PHASES.WIZARD;

  const renderContent = () => {
    if (phase === PHASES.LOADING) {
      return (
        <Box sx={compareVersionsModalStyles.loadingContainer}>
          <CircularProgress size={24} />
          <Typography
            variant="bodyMedium"
            color="text.secondary"
          >
            Loading version details...
          </Typography>
        </Box>
      );
    }

    if (phase === PHASES.WIZARD) {
      return (
        <Box sx={compareVersionsModalStyles.wizardContainer}>
          <CompareVersionsStepIndicator
            steps={steps}
            activeStepIndex={activeStepIndex}
            onStepChange={setActiveStepIndex}
          />
          {keepsYamlMounted && (
            <Box
              sx={[
                compareVersionsModalStyles.stepContent,
                activeStepKey !== 'pipeline-yaml' && compareVersionsModalStyles.hiddenStep,
              ]}
            >
              {renderStep('pipeline-yaml')}
            </Box>
          )}
          {activeStepKey !== 'pipeline-yaml' && (
            <Box sx={compareVersionsModalStyles.stepContent}>{renderStep(activeStepKey)}</Box>
          )}
        </Box>
      );
    }

    return (
      <Box sx={compareVersionsModalStyles.selectionContainer}>
        {isPublic ? (
          <ComparePublicVersionSelector
            versions={versions}
            leftVersionId={localVersionId}
            onLeftVersionChange={setLocalVersionId}
            publicVersions={publicVersions}
            rightVersionId={rightVersionId}
            onRightVersionChange={setRightVersionId}
            isLoading={isLoadingPublicVersions}
            loadError={publicLoadError}
          />
        ) : (
          <CompareVersionSelector
            leftVersion={leftVersion}
            rightVersionId={rightVersionId}
            availableVersions={availableVersions}
            onRightVersionChange={setRightVersionId}
          />
        )}
        {isEditorDirty && (
          <Box
            sx={compareVersionsModalStyles.errorAlert}
            data-testid="compare-editor-dirty-banner"
          >
            <Banner.BannerMessage
              variant="info"
              message={COMPARE_MESSAGES.editorDirty}
            />
          </Box>
        )}
        {loadError && (
          <Alert
            severity="error"
            sx={compareVersionsModalStyles.errorAlert}
          >
            {loadError}
          </Alert>
        )}
      </Box>
    );
  };

  const renderActions = () => {
    if (phase !== PHASES.SELECTION) return null;

    return (
      <>
        <Box sx={{ flex: 1 }} />
        <BaseBtn
          variant={BUTTON_VARIANTS.secondary}
          size="small"
          onClick={onClose}
        >
          Cancel
        </BaseBtn>
        <BaseBtn
          variant={BUTTON_VARIANTS.elitea}
          size="small"
          disabled={!rightVersionId || !effectiveLeftId}
          onClick={handleCompare}
          sx={{ margin: '0 !important' }}
        >
          Compare
        </BaseBtn>
      </>
    );
  };

  const renderWizardFooter = () => {
    if (phase !== PHASES.WIZARD) return null;

    return (
      <Box sx={compareVersionsModalStyles.wizardFooter}>
        <BaseBtn
          variant={BUTTON_VARIANTS.tertiary}
          size="small"
          startIcon={<ArrowBackIcon />}
          onClick={handleChangeVersions}
          disabled={isComparisonSaving}
          data-testid="compare-select-versions"
        >
          Select versions
        </BaseBtn>
        <Box sx={compareVersionsModalStyles.wizardFooterRight}>
          {activeStepIndex > 0 && (
            <BaseBtn
              variant={BUTTON_VARIANTS.secondary}
              size="small"
              onClick={handlePrevious}
            >
              Previous
            </BaseBtn>
          )}
          {!isLastStep && (
            <BaseBtn
              variant={BUTTON_VARIANTS.elitea}
              size="small"
              onClick={handleNext}
            >
              Next
            </BaseBtn>
          )}
          {isLastStep && (
            <>
              {!isLeftReadOnly && (
                <>
                  <Tooltip title={leftSaveReason ?? ''}>
                    <Box component="span">
                      <BaseBtn
                        variant={BUTTON_VARIANTS.secondary}
                        size="small"
                        disabled={!isLeftDirty || leftSaving || isCreatingVersion || Boolean(leftSaveReason)}
                        onClick={handleSaveAllLeft}
                      >
                        Save
                      </BaseBtn>
                    </Box>
                  </Tooltip>
                  {onSaveAsVersion && (
                    <Tooltip title={saveAsReason ?? ''}>
                      <Box component="span">
                        <BaseBtn
                          variant={BUTTON_VARIANTS.secondary}
                          size="small"
                          disabled={leftSaving || isCreatingVersion || Boolean(saveAsReason)}
                          onClick={() => setShowVersionDialog(true)}
                        >
                          Save as Version
                        </BaseBtn>
                      </Box>
                    </Tooltip>
                  )}
                </>
              )}
              <BaseBtn
                variant={BUTTON_VARIANTS.elitea}
                size="small"
                onClick={handleClose}
                disabled={isComparisonSaving}
              >
                Finish
              </BaseBtn>
            </>
          )}
        </Box>
      </Box>
    );
  };

  return (
    <CompareSkillControlsContext.Provider value={skillControls}>
      <Modal.BaseModal
        open={showVersionDialog}
        variant={ModalConstants.MODAL_VARIANT.simple}
        title="Create version"
        onClose={() => {
          if (!isCreatingVersion) {
            setShowVersionDialog(false);
            setVersionName('');
            setCreateError('');
          }
        }}
        onConfirm={handleCreateVersion}
        confirmButtonText="Save"
        confirming={isCreatingVersion || !versionName.trim() || duplicateVersionName}
        content={
          <>
            <Input.InputBase
              label="Name"
              value={versionName}
              onChange={event => setVersionName(event.target.value)}
              inputProps={{ maxLength: 255, 'data-testid': 'compare-new-version-name' }}
              autoFocus
            />
            {duplicateVersionName && <Alert severity="error">A version with that name already exists.</Alert>}
            {createError && <Alert severity="error">{createError}</Alert>}
          </>
        }
      />
      <Modal.BaseModal
        open={open}
        title={isPublic ? COMPARE_MESSAGES.publicTitle : 'Compare versions'}
        onClose={handleClose}
        content={renderContent()}
        actions={renderActions()}
        footer={renderWizardFooter()}
        dialogSx={compareVersionsModalStyles.dialogContent}
        sx={
          phase === PHASES.WIZARD
            ? compareVersionsModalStyles.dialogWizard
            : compareVersionsModalStyles.dialog
        }
      />
      <Modal.BaseModal
        open={discardTarget !== null}
        variant={ModalConstants.MODAL_VARIANT.simple}
        titleIcon={ModalConstants.MODAL_ICON_TYPE.warning}
        title="Discard unsaved changes?"
        content="You have unsaved changes in the compared versions. This action will discard them."
        onClose={() => setDiscardTarget(null)}
        onConfirm={handleDiscardConfirm}
        cancelButtonText="Keep editing"
        confirmButtonText="Discard and continue"
        alarm
      />
    </CompareSkillControlsContext.Provider>
  );
});

CompareVersionsModal.displayName = 'CompareVersionsModal';

/** @type {MuiSx} */
const compareVersionsModalStyles = {
  dialog: () => ({
    width: '45rem !important',
    maxWidth: '90vw !important',
  }),
  dialogWizard: () => ({
    width: 'calc(100vw - 6rem) !important',
    maxWidth: '90vw !important',
    height: 'calc(100vh - 6rem) !important',
    maxHeight: '90vh !important',
  }),
  dialogContent: {
    flex: 1,
    minHeight: 0,
    maxHeight: 'none',
    padding: '0 !important',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    overflowY: 'hidden',
  },
  loadingContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.75rem',
    padding: '2rem 0',
    minHeight: '16rem',
  },
  selectionContainer: {
    display: 'flex',
    flexDirection: 'column',
  },
  errorAlert: {
    mx: '1.5rem',
    mb: '1rem',
  },
  wizardContainer: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    flex: 1,
    minHeight: 0,
  },
  stepContent: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  hiddenStep: {
    display: 'none',
  },
  wizardFooter: ({ palette }) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    flexShrink: 0,
    boxSizing: 'border-box',
    padding: '0.75rem 1.5rem',
    borderTop: `0.0625rem solid ${palette.border.lines}`,
  }),
  wizardFooterRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  },
};

export default CompareVersionsModal;
