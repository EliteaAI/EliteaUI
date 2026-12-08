import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { EditEntityModal } from '@/[fsd]/entities/edit-entity-with-ai';
import { ModalConstants } from '@/[fsd]/shared/lib/constants';
import { useSelectedProjectId, useToast } from '@/[fsd]/shared/lib/hooks';
import { Input, Modal } from '@/[fsd]/shared/ui';
import {
  APPLY_TARGET,
  ApplyTargetChoice,
  EnhanceInstructionsStep,
  applyInstructionPatches,
  parseEvalError,
  toInstructionPatch,
  useAddEvalDatasetCaseMutation,
  useCreateEvalDatasetMutation,
  useSetAgentDefaultEvalDatasetMutation,
  useVersionInstructionForkMutation,
} from '@/[fsd]/widgets/evaluation';
import { useGetApplicationVersionDetailQuery, useUpdateApplicationVersionMutation } from '@/api/applications';
import { CollectionStatus } from '@/common/constants';

import {
  useAnalyzeMonitoredAgentMutation,
  useRunMonitoredAgentsNowMutation,
} from '../../api/agentMonitoringApi';
import { runNowErrorMessage, runNowMessage } from '../../lib/helpers/agentMonitoring.helpers';
import {
  ANALYZE_STEP_KEYS,
  computeAnalyzeSteps,
  toDatasetCaseBody,
} from '../../lib/helpers/analyzeMonitoring.helpers';
import AnalyzeFindingsStep from './AnalyzeFindingsStep';
import AnalyzeItemsStep from './AnalyzeItemsStep';

const NEW_DATASET_NAME = 'Monitoring cases';
// A version embedded into another entity (version_instruction_patch refuses it like a published one)
const EMBEDDED_STATUS = 'embedded';

// Analyze with AI on one monitored agent: findings from its real use, then the review and apply
// flow of Enhance with AI. Instruction edits go to a new version by default (or in place, opt-in);
// dataset cases go to the agent's default dataset; advice is shown only. Nothing is saved without
// the admin's Save.
const AnalyzeWithAiDialog = memo(props => {
  const { open, onClose, applicationId, agentName } = props;
  const projectId = useSelectedProjectId();
  const { toastSuccess, toastError, toastWarning } = useToast();

  const [proposal, setProposal] = useState(null);
  const [steps, setSteps] = useState([]);
  const [acceptedFixes, setAcceptedFixes] = useState([]);
  const [acceptedCases, setAcceptedCases] = useState([]);
  const [applyTarget, setApplyTarget] = useState(APPLY_TARGET.fork);
  const [showVersionModal, setShowVersionModal] = useState(false);
  const [versionName, setVersionName] = useState('');
  const [isForking, setIsForking] = useState(false);
  // The version a fork created: the dialog then offers to evaluate it before it is made the default
  const [forkedVersion, setForkedVersion] = useState(null);

  const [analyze, { error: generateError, reset: resetGenerate }] = useAnalyzeMonitoredAgentMutation();
  const [versionInstructionFork] = useVersionInstructionForkMutation();
  const [updateApplicationVersion] = useUpdateApplicationVersionMutation();
  const [addDatasetCase] = useAddEvalDatasetCaseMutation();
  const [createDataset] = useCreateEvalDatasetMutation();
  const [setDefaultDataset] = useSetAgentDefaultEvalDatasetMutation();
  const [runNow, { isLoading: isEvaluating }] = useRunMonitoredAgentsNowMutation();

  useEffect(() => {
    if (open) return;
    setProposal(null);
    setSteps([]);
    setAcceptedFixes([]);
    setAcceptedCases([]);
    setApplyTarget(APPLY_TARGET.fork);
    setShowVersionModal(false);
    setVersionName('');
    setIsForking(false);
    setForkedVersion(null);
  }, [open]);

  // The version PUT replaces the whole version: send it back with only the instructions changed, as
  // Enhance with AI does
  const { data: versionDetail } = useGetApplicationVersionDetailQuery(
    { projectId, applicationId, versionId: proposal?.version_id },
    { skip: !open || !projectId || !applicationId || !proposal?.version_id },
  );

  const agentFixes = useMemo(() => proposal?.agent_fixes ?? [], [proposal]);
  const datasetCases = useMemo(() => proposal?.dataset_cases ?? [], [proposal]);
  const currentInstructions = proposal?.instructions ?? '';
  // The version patch refuses published and embedded versions; both can only be forked
  const isPublished = [CollectionStatus.Published, EMBEDDED_STATUS].includes(proposal?.version_status);
  const target = isPublished ? APPLY_TARGET.fork : applyTarget;

  const acceptedPatches = useMemo(
    () => agentFixes.map((fix, index) => ({ fix, index })).filter(({ index }) => acceptedFixes[index]),
    [agentFixes, acceptedFixes],
  );
  const { proposedInstructions, conflictIndex } = useMemo(() => {
    const { text, conflictIndex: patchConflict } = applyInstructionPatches(
      currentInstructions,
      acceptedPatches.map(({ fix }) => toInstructionPatch(fix)),
    );
    return {
      proposedInstructions: text,
      conflictIndex: patchConflict === -1 ? -1 : acceptedPatches[patchConflict].index,
    };
  }, [currentInstructions, acceptedPatches]);

  const handleGenerate = useCallback(
    () => analyze({ projectId, applicationId }),
    [analyze, projectId, applicationId],
  );
  const handleDraftGenerated = useCallback(result => {
    setProposal(result);
    setSteps(computeAnalyzeSteps(result));
    // Edits start ticked, as in Enhance; dataset cases start unticked (they write immediately)
    setAcceptedFixes((result.agent_fixes ?? []).map(() => true));
    setAcceptedCases((result.dataset_cases ?? []).map(() => false));
    return result;
  }, []);
  const handleToggleFix = useCallback(
    index => setAcceptedFixes(prev => prev.map((value, i) => (i === index ? !value : value))),
    [],
  );
  const handleToggleCase = useCallback(
    index => setAcceptedCases(prev => prev.map((value, i) => (i === index ? !value : value))),
    [],
  );

  const createOwnDataset = useCallback(async () => {
    const created = await createDataset({
      projectId,
      body: { name: NEW_DATASET_NAME, agent_id: applicationId, is_shared: false },
    }).unwrap();
    await setDefaultDataset({ projectId, agentId: applicationId, datasetId: created?.id }).unwrap();
    return created?.id;
  }, [createDataset, setDefaultDataset, projectId, applicationId]);

  // Dataset cases are direct writes: a failure is reported per case and never undoes the rest.
  // agentId makes the server check the agent owns the dataset: another agent's shared one is
  // read-only to it (answered 404), and the cases then go into a new dataset of its own.
  const addAcceptedCases = useCallback(async () => {
    const picked = datasetCases.filter((_, index) => acceptedCases[index]);
    if (!picked.length) return;
    let datasetId = proposal?.default_dataset_id;
    try {
      if (!datasetId) datasetId = await createOwnDataset();
    } catch (err) {
      toastError(parseEvalError(err, 'The dataset for the new cases could not be created.'));
      return;
    }
    let added = 0;
    let createdOwn = !proposal?.default_dataset_id;
    for (const item of picked) {
      try {
        await addDatasetCase({
          projectId,
          datasetId,
          agentId: applicationId,
          body: toDatasetCaseBody(item),
        }).unwrap();
        added += 1;
      } catch (err) {
        // 404, not 403: the server hides a dataset the agent may not write (eval dataset scoping)
        if (err?.status === 404 && !createdOwn) {
          try {
            datasetId = await createOwnDataset();
            createdOwn = true;
            await addDatasetCase({
              projectId,
              datasetId,
              agentId: applicationId,
              body: toDatasetCaseBody(item),
            }).unwrap();
            added += 1;
            continue;
          } catch (retryError) {
            toastWarning(`A case could not be added: ${parseEvalError(retryError, 'unknown error')}`);
            continue;
          }
        }
        toastWarning(`A case could not be added: ${parseEvalError(err, 'unknown error')}`);
      }
    }
    if (added) {
      toastSuccess(
        createdOwn && proposal?.default_dataset_id
          ? `${added} case(s) added to a new "${NEW_DATASET_NAME}" dataset: the default one is shared and read-only to this agent.`
          : `${added} case(s) added to the agent's evaluation dataset.`,
      );
    }
  }, [
    datasetCases,
    acceptedCases,
    proposal,
    createOwnDataset,
    addDatasetCase,
    projectId,
    applicationId,
    toastSuccess,
    toastWarning,
    toastError,
  ]);

  const saveInPlace = useCallback(async () => {
    if (!acceptedPatches.length) return;
    if (conflictIndex !== -1) {
      toastError('Some accepted edits no longer apply to the instructions. Untick them and retry.');
      throw new Error('instruction patch conflict');
    }
    try {
      if (!versionDetail) throw new Error('version not loaded');
      // The edits were made against the analysed text. If the version changed since, saving would
      // overwrite those changes: refuse and offer a new version instead.
      if ((versionDetail.instructions ?? '') !== currentInstructions) {
        toastError(
          `Version "${proposal.version_name}" changed after the analysis. Create a new version instead, or analyze again.`,
        );
        throw new Error('instructions changed since the analysis');
      }
      await updateApplicationVersion({
        ...versionDetail,
        projectId,
        applicationId,
        versionId: proposal.version_id,
        instructions: proposedInstructions,
      }).unwrap();
      toastSuccess(`Instructions updated in version "${proposal.version_name}".`);
    } catch (err) {
      toastError(parseEvalError(err, 'The instructions could not be updated.'));
      throw err;
    }
  }, [
    acceptedPatches.length,
    conflictIndex,
    updateApplicationVersion,
    versionDetail,
    currentInstructions,
    projectId,
    applicationId,
    proposal,
    proposedInstructions,
    toastSuccess,
    toastError,
  ]);

  // A fork needs a name first: Save opens the name dialog and keeps the wizard open (returns false)
  const handleSave = useCallback(async () => {
    if (acceptedPatches.length && target === APPLY_TARGET.fork) {
      setShowVersionModal(true);
      return false;
    }
    await saveInPlace();
    await addAcceptedCases();
    return true;
  }, [acceptedPatches.length, target, saveInPlace, addAcceptedCases]);

  const handleConfirmVersion = useCallback(async () => {
    const name = versionName.trim();
    if (!name || !acceptedPatches.length) return;
    setIsForking(true);
    try {
      const fork = await versionInstructionFork({
        projectId,
        applicationId,
        versionId: proposal.version_id,
        body: {
          expected_instructions_sha256: proposal.instructions_sha256,
          patches: acceptedPatches.map(({ fix }) => toInstructionPatch(fix)),
          new_version_name: name,
        },
      }).unwrap();
      await addAcceptedCases();
      setShowVersionModal(false);
      // Kept open on a short confirmation: the new version has no traffic yet, so the admin can
      // evaluate it live now and see the change against the version before it
      setForkedVersion({ id: fork?.id, name: fork?.name || name });
    } catch (err) {
      toastError(parseEvalError(err, 'The new version could not be created.'));
    } finally {
      setIsForking(false);
    }
  }, [
    versionName,
    acceptedPatches,
    versionInstructionFork,
    projectId,
    applicationId,
    proposal,
    addAcceptedCases,
    toastError,
  ]);
  const handleEvaluateFork = useCallback(async () => {
    try {
      const result = await runNow({
        projectId,
        applicationIds: [applicationId],
        versionId: forkedVersion.id,
      }).unwrap();
      toastSuccess(`${runNowMessage(result)} The result shows in the agent's row when it finishes.`);
      onClose();
    } catch (err) {
      toastError(runNowErrorMessage(err));
    }
  }, [runNow, projectId, applicationId, forkedVersion, toastSuccess, toastError, onClose]);
  const handleCancelVersion = useCallback(() => {
    setShowVersionModal(false);
    setVersionName('');
  }, []);
  const handleVersionName = useCallback(event => setVersionName(event.target.value), []);

  const renderStep = useCallback(
    (stepKey, draft) => {
      switch (stepKey) {
        case ANALYZE_STEP_KEYS.findings:
          return <AnalyzeFindingsStep proposal={draft} />;
        case ANALYZE_STEP_KEYS.instructions:
          return (
            <>
              <EnhanceInstructionsStep
                currentInstructions={currentInstructions}
                proposedInstructions={proposedInstructions}
                agentFixes={agentFixes}
                acceptedFlags={acceptedFixes}
                onToggle={handleToggleFix}
                conflictIndex={conflictIndex}
              />
              <ApplyTargetChoice
                value={target}
                onChange={setApplyTarget}
                versionName={proposal?.version_name}
                isPublished={isPublished}
              />
            </>
          );
        case ANALYZE_STEP_KEYS.datasetCases:
          return (
            <AnalyzeItemsStep
              applicationId={applicationId}
              items={datasetCases}
              accepted={acceptedCases}
              onToggle={handleToggleCase}
              hasDataset={Boolean(proposal?.default_dataset_id)}
            />
          );
        case ANALYZE_STEP_KEYS.advisory:
          return (
            <AnalyzeItemsStep
              applicationId={applicationId}
              items={draft?.advisory ?? []}
              advisory
            />
          );
        default:
          return null;
      }
    },
    [
      currentInstructions,
      proposedInstructions,
      agentFixes,
      acceptedFixes,
      handleToggleFix,
      conflictIndex,
      target,
      proposal,
      isPublished,
      applicationId,
      datasetCases,
      acceptedCases,
      handleToggleCase,
    ],
  );

  const hasSomethingToSave = acceptedPatches.length > 0 || acceptedCases.some(Boolean);
  const saveLabel = acceptedPatches.length && target === APPLY_TARGET.fork ? 'Save as new version' : 'Save';

  return (
    <>
      <EditEntityModal
        open={open}
        onClose={onClose}
        title={agentName ? `Analyze with AI: ${agentName}` : 'Analyze with AI'}
        entityLabel="analysis"
        skipPrompt
        loadingText="Reading the agent's recent monitoring results…"
        onGenerate={handleGenerate}
        generateError={generateError}
        resetGenerate={resetGenerate}
        onDraftGenerated={handleDraftGenerated}
        steps={steps}
        renderStep={renderStep}
        onSave={handleSave}
        saveButtonTestId="analyze-save"
        saveDisabled={
          !hasSomethingToSave ||
          conflictIndex !== -1 ||
          isForking ||
          // In place needs the full version to send back
          (acceptedPatches.length > 0 && target === APPLY_TARGET.inPlace && !versionDetail)
        }
        saveLabel={saveLabel}
        savingLabel="Saving…"
        modalTestId="analyze-dialog"
        closeButtonTestId="analyze-close"
        errorAlertTestId="analyze-error"
        loadingIndicatorTestId="analyze-loading"
        cancelButtonTestId="analyze-cancel"
        retryButtonTestId="analyze-retry"
      />
      <Modal.BaseModal
        open={Boolean(forkedVersion)}
        variant={ModalConstants.MODAL_VARIANT.simple}
        titleIcon={ModalConstants.MODAL_ICON_TYPE.success}
        title="Version created"
        onClose={onClose}
        onConfirm={handleEvaluateFork}
        confirmButtonText="Evaluate the new version now"
        cancelButtonText="Later"
        confirming={isEvaluating}
        confirmButtonTestId="analyze-evaluate-fork"
        cancelButtonTestId="analyze-evaluate-later"
        data-testid="analyze-fork-created"
        content={`"${forkedVersion?.name}" is a draft with the accepted edits; the agent keeps its default version. Evaluate it now (a live run) to compare, then make it the default to monitor it.`}
      />
      <Modal.BaseModal
        open={showVersionModal}
        variant={ModalConstants.MODAL_VARIANT.simple}
        titleIcon={ModalConstants.MODAL_ICON_TYPE.success}
        title="Create version"
        onClose={isForking ? undefined : handleCancelVersion}
        onConfirm={handleConfirmVersion}
        confirmButtonText="Save"
        confirming={!versionName.trim() || isForking}
        confirmButtonTestId="analyze-version-save"
        cancelButtonTestId="analyze-version-cancel"
        content={
          <Input.InputBase
            label="Name"
            value={versionName}
            onChange={handleVersionName}
            inputProps={{ maxLength: 128, 'data-testid': 'analyze-version-name' }}
            autoFocus
          />
        }
      />
    </>
  );
});

AnalyzeWithAiDialog.displayName = 'AnalyzeWithAiDialog';

export default AnalyzeWithAiDialog;
