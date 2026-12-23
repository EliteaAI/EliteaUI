import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';

import YAML from 'js-yaml';
import { useDispatch, useStore } from 'react-redux';

import { Box } from '@mui/material';

import { useTrackEvent } from '@/GA';
import { useHasPendingAiAttachments } from '@/[fsd]/features/agent/lib/hooks/useHasPendingAiAttachments.hooks';
import { CreateAgentForm } from '@/[fsd]/features/agent/ui';
import { useRefetchAgentVersionDetailsOnClose } from '@/[fsd]/features/chat/lib/hooks/useRefetchAgentVersionDetailsOnClose.hooks';
import BaseEditor from '@/[fsd]/features/chat/ui/editors/BaseEditor.jsx';
import EditorTabBar from '@/[fsd]/features/chat/ui/editors/EditorTabBar';
import PipelineAttachmentYamlSync from '@/[fsd]/features/chat/ui/editors/PipelineAttachmentYamlSync';
import PipelineEditorContent from '@/[fsd]/features/chat/ui/editors/PipelineEditorContent';
import { AIEditPipelineButton, useDetachAppliedSkills } from '@/[fsd]/features/pipelines/ai-edit-pipeline';
import { FlowEditorConstants } from '@/[fsd]/features/pipelines/flow-editor/lib/constants';
import { LayoutHelpers, ParsePipelineHelpers } from '@/[fsd]/features/pipelines/flow-editor/lib/helpers';
import { AnalyticConstants } from '@/[fsd]/shared/lib/constants';
import { InstructionsInputRefProvider } from '@/[fsd]/shared/lib/context';
import { useSelectedProjectId } from '@/[fsd]/shared/lib/hooks';
import { useGetApplicationVersionDetailQuery, usePublicApplicationDetailsQuery } from '@/api/applications';
import FlowIcon from '@/assets/flow-icon.svg?react';
import { ChatParticipantType, PERMISSIONS, PUBLIC_PROJECT_ID, ViewMode } from '@/common/constants.js';
import GearIcon from '@/components/Icons/GearIcon.jsx';
import useCheckPermission from '@/hooks/useCheckPermission';
import getValidateSchema from '@/pages/Applications/Components/Applications/ApplicationCreationValidateSchema';
import ApplicationValidator from '@/pages/Applications/Components/Applications/ApplicationValidator';
import CreateApplicationSaveButton from '@/pages/Applications/Components/Applications/CreateApplicationSaveButton';
import SaveApplicationButton from '@/pages/Applications/Components/Applications/SaveApplicationButton.jsx';
import { useCreateApplicationInitialValues } from '@/pages/Applications/useApplicationInitialValues';
import { ContentContainer } from '@/pages/Common/Components/StyledComponents.jsx';
import EditorPanel from '@/pages/Pipelines/Components/EditorPanel';
import { actions } from '@/slices/pipeline';
import { actions as editorActions } from '@/slices/pipelineEditor';

const { GA_EVENT_NAMES, GA_EVENT_PARAMS } = AnalyticConstants;

const PIPELINE_TABS = [
  { label: 'Configuration', icon: <GearIcon />, testId: 'pipeline-canvas-tab-configuration' },
  { label: 'Flow editor', icon: <FlowIcon />, testId: 'pipeline-canvas-tab-flow' },
];

const getPipelineId = pipeline => {
  // pipeline is a chat participant with entity_meta structure
  return pipeline?.entity_meta?.id || pipeline?.id || pipeline?.meta?.id;
};

const PipelineEditor = memo(
  forwardRef((props, ref) => {
    const {
      pipeline,
      onClosePipelineEditor,
      isVisible,
      isCreateMode = false,
      onPipelineCreated,
      onPipelineSaved,
      onVersionCreated,
      onPipelineDirtyStateChange,
      stopRunOnNodeStop,
      activeParticipantId,
      onAttachmentToolChange,
      onConversationStartersChange,
      disableNavBlocking = false,
    } = props;

    const trackEvent = useTrackEvent();

    const dispatch = useDispatch();
    const store = useStore();
    const editorPanelRef = useRef();
    // Tracks the last instructions string used to initialize Redux pipeline state.
    // Prevents re-initialization when versionDetails refetches due to toolkit
    // association changes (only tools[] updated, instructions unchanged on backend).
    const lastInitializedInstructionsRef = useRef(null);
    // Per-instance snapshot of pipeline Redux state — saved when this tab is hidden,
    // restored when it becomes active, so edits are not lost during tab switches.
    const savedPipelineStateRef = useRef(null);
    // Per-instance baseline initState — updated only by THIS tab's versionDetails effect
    // so it is never contaminated by another tab writing to the shared Redux slice.
    const ownInitStateRef = useRef(null);
    // Tracks whether this tab has ever been visible. Prevents saving an empty snapshot
    // when a tab is hidden before it ever became active (Canvas mounts all editors at once).
    const wasEverVisibleRef = useRef(false);
    // Shadow of Redux pipeline + editor state, updated only while this tab is visible.
    // Frozen on hide so that other tabs' Redux writes (e.g. their initThePipeline calls)
    // cannot contaminate the snapshot saved at that moment.
    const latestPipelineStateRef = useRef({
      yamlCode: '',
      yamlJsonObject: {},
      layout_version: '',
      nodes: [],
      edges: [],
    });

    // Declared early so that all effects that reference pipelineKeyRef can see it.
    const selectedProjectId = useSelectedProjectId();
    const projectId = pipeline?.entity_meta?.project_id ?? selectedProjectId;
    const pipelineId = getPipelineId(pipeline);
    const versionId = pipeline?.entity_settings?.version_id;
    // Unique Redux key for this pipeline instance — isolates state from other open tabs.
    const pipelineKey = useMemo(
      () => (pipelineId ? `${pipeline?.entity_meta?.project_id || projectId}_${pipelineId}` : null),
      [pipeline?.entity_meta?.project_id, projectId, pipelineId],
    );
    // Keep a stable ref so effects can always read the latest key synchronously.
    const pipelineKeyRef = useRef(pipelineKey);
    useEffect(() => {
      pipelineKeyRef.current = pipelineKey;
    }, [pipelineKey]);

    const { checkPermission } = useCheckPermission();
    const hasEditPermission = useMemo(() => {
      return checkPermission(PERMISSIONS.applications.update);
    }, [checkPermission]);
    // State for dirty tracking
    const [isDirty, setIsDirty] = useState(false);
    const [isYamlDirty, setIsYamlDirty] = useState(false);
    // Name of the last Save and the pipeline it belongs to, so the form keeps it after the participant still
    // carries the older name, and another pipeline taking this editor never shows it
    const savedNameRef = useRef(null);
    const isDirtyRef = useRef(false);
    useEffect(() => {
      isDirtyRef.current = isDirty;
    }, [isDirty]);
    // Keep a ref so callbacks can synchronously read current visibility.
    const isVisibleRef = useRef(isVisible);
    useEffect(() => {
      isVisibleRef.current = isVisible;
    }, [isVisible]);
    // Guard passed to BaseEditor's setIsDirty so Formik's DirtyDetector cannot clear dirty
    // state when the tab is hidden. When isVisible=false, the RTK Query skip causes
    // versionDetails to become undefined → initialValues changes → Formik enableReinitialize
    // resets the form → DirtyDetector fires setIsDirty(false), wiping isDirty even though
    // the tab has unsaved changes. We suppress the false-only write while hidden.
    const setIsDirtyGuarded = useCallback(value => {
      if (value === false && !isVisibleRef.current) return;
      setIsDirty(value);
    }, []);
    // Guard passed to EditorPanel's setYamlDirty. useIsPipelineYamlCodeDirty reads from
    // selectActivePipeline, which reflects the currently active tab's key — not this tab's.
    // When this tab is hidden and another tab becomes active, the hook returns false and
    // EditorPanel would call setIsYamlDirty(false), clearing the YAML dirty flag for this
    // hidden tab. Suppressing false-only writes while hidden prevents this.
    const setIsYamlDirtyGuarded = useCallback(value => {
      if (value === false && !isVisibleRef.current) return;
      setIsYamlDirty(value);
    }, []);

    // While this tab is visible, mirror the Redux state we care about into a ref.
    // Reads from the per-key pipeline slot (keyed by pipelineKeyRef) so another tab's
    // initThePipeline call, which writes to a different key, never contaminates this ref.
    // The subscription unsubscribes when isVisible becomes false (cleanup runs before
    // the next effect), so the ref is frozen at this tab's last-known values.
    useEffect(() => {
      if (!isVisible) return;
      const syncRef = () => {
        const state = store.getState();
        const key = pipelineKeyRef.current;
        const p = (key && state.pipeline.byKey[key]) || {};
        const pe = state.pipelineEditor;
        latestPipelineStateRef.current = {
          yamlCode: p.yamlCode ?? '',
          yamlJsonObject: p.yamlJsonObject ?? {},
          layout_version: p.layout_version ?? '',
          // Use pipelineEditor nodes when non-empty (Flow tab was opened, positions captured).
          // Fall back to byKey[key].nodes so the snapshot is never empty when the Flow tab
          // was never opened but versionDetails already populated the pipeline slice.
          nodes: pe.nodes.length > 0 ? pe.nodes : (p.nodes ?? []),
          edges: pe.edges.length > 0 ? pe.edges : (p.edges ?? []),
        };
      };
      syncRef();
      const unsubscribe = store.subscribe(syncRef);
      return unsubscribe;
    }, [isVisible, store]);
    // Always start with Configuration tab (0) - reset when pipeline or mode changes
    const [activeTab, setActiveTab] = useState(0);
    const isPublic = pipeline?.entity_meta?.project_id === PUBLIC_PROJECT_ID;
    const canEditIt = !isPublic && hasEditPermission;
    const viewMode = canEditIt ? ViewMode.Owner : ViewMode.Public;
    // Node management callbacks for pipeline execution
    const onRcvAgentEvent = useCallback(
      event => {
        if (pipeline?.id && activeParticipantId === pipeline?.id) {
          editorPanelRef.current?.onRcvAgentEvent(event);
        }
      },
      [pipeline, activeParticipantId],
    );

    const deleteAllRunNodes = useCallback(() => {
      editorPanelRef.current?.deleteAllRunNodes();
    }, []);

    const onStopRun = useCallback(
      isChat => {
        if (isChat) editorPanelRef.current?.onStopRun();
        else stopRunOnNodeStop(true);
      },
      [stopRunOnNodeStop],
    );

    // Expose methods to parent component for chat integration
    useImperativeHandle(
      ref,
      () => ({
        onRcvAgentEvent,
        deleteAllRunNodes,
        onStopRun,
      }),
      [onRcvAgentEvent, deleteAllRunNodes, onStopRun],
    );

    // Track both form and YAML dirty states
    // The version comes from the pipeline entity, not the form, which is a placeholder while this tab is hidden
    const hasPendingAiAttachments = useHasPendingAiAttachments(versionId);
    const totalDirty = useMemo(
      () => isDirty || isYamlDirty || hasPendingAiAttachments,
      [isDirty, isYamlDirty, hasPendingAiAttachments],
    );

    // Keep parent (GeneratedEntityEditorPanel) in sync with the composite dirty state.
    // BaseEditor only calls onDirtyStateChange via DirtyDetector (Formik), which misses
    // changes from isYamlDirty and from restoring snapshots on tab switches.
    useEffect(() => {
      if (isVisible) {
        onPipelineDirtyStateChange?.(totalDirty);
      }
    }, [isVisible, totalDirty, onPipelineDirtyStateChange]);

    // Reset local state when pipeline identity or mode changes.
    // Does NOT touch Redux here — Redux writes are gated through the visibility effect,
    // which always sets activePipelineKey first and is the single owner of that sequence.
    // This avoids the Canvas race where all PipelineEditors mount at the same time and
    // the last-mounted inactive one steals activePipelineKey from the visible one.
    useEffect(() => {
      setActiveTab(0);
      setIsDirty(false);
      setIsYamlDirty(false);
      lastInitializedInstructionsRef.current = null;
      savedPipelineStateRef.current = null;
      ownInitStateRef.current = null;
      wasEverVisibleRef.current = false;
    }, [isCreateMode, pipeline?.entity_meta?.id]);

    // Save Redux pipeline state when this tab becomes hidden; restore it when it
    // becomes active. This keeps each tab's unsaved edits intact across tab switches.
    // On visibility gain, set activePipelineKey first so all subsequent Redux writes
    // (restorePipelineSnapshot, initThePipeline) are scoped to this tab's key.
    // pipelineKey is included as a dependency so this re-fires when the Canvas slot
    // switches to a different pipeline entity while remaining visible (e.g. the user
    // opens a different pipeline in the same tab). In that case isVisible stays true
    // but pipelineKey changes, and we must re-claim the new key and re-initialize.
    useEffect(() => {
      if (isVisible) {
        wasEverVisibleRef.current = true;
        // Claim the Redux active key for this tab — must happen before any dispatch
        // below so that initThePipeline / restorePipelineSnapshot write to this key.
        const key = pipelineKeyRef.current;
        if (key) dispatch(actions.setActivePipelineKey(key));

        if (savedPipelineStateRef.current !== null) {
          const snapshot = savedPipelineStateRef.current;
          savedPipelineStateRef.current = null;
          // restorePipelineSnapshot now sets resetFlag=true, which is safe because
          // each tab's FlowEditor reads only selectActivePipeline (keyed state).
          dispatch(actions.restorePipelineSnapshot(snapshot));
          dispatch(editorActions.resetPipelineEditor());
          setIsDirty(snapshot.isDirty);
        } else {
          // No saved snapshot — first time this tab becomes visible (or the pipeline
          // identity changed while visible, in which case wasEverVisibleRef was just
          // reset by the identity-change effect and savedPipelineStateRef is null).
          // Initialize an empty slot so activePipelineKey is claimed before
          // versionDetails fires its own initThePipeline call.
          dispatch(
            actions.initThePipeline({
              nodes: [],
              edges: [],
              yamlJsonObject: { state: FlowEditorConstants.DefaultState },
              yamlCode: '',
            }),
          );
          dispatch(editorActions.resetPipelineEditor());
        }
      } else if (wasEverVisibleRef.current) {
        // Only save a snapshot when this tab has actually been visible before.
        // Skipping this when wasEverVisibleRef is false avoids storing an empty
        // snapshot on initial mount (Canvas renders all editors at once, so inactive
        // tabs see isVisible=false before they have ever loaded any data).
        const { yamlCode, yamlJsonObject, layout_version, orientation, nodes, edges } =
          latestPipelineStateRef.current;
        // Shallow-copy nodes/edges — ReactFlow node data may contain non-serializable
        // values (functions, DOM refs); structuredClone would throw on those.
        savedPipelineStateRef.current = {
          nodes: [...nodes],
          edges: [...edges],
          yamlJsonObject: structuredClone(yamlJsonObject),
          yamlCode,
          layout_version,
          orientation,
          initState: structuredClone(ownInitStateRef.current),
          isDirty: isDirtyRef.current,
        };
      }
    }, [isVisible, pipelineKey, dispatch]);

    // On unmount: clear this pipeline's isolated key from the byKey map.
    // If this was the active key, the active selector returns initialPipelineState
    // so useSaveVersion treats the entity as a non-pipeline (empty initState).
    useEffect(() => {
      return () => {
        const key = pipelineKeyRef.current;
        if (key) dispatch(actions.clearPipelineKey(key));
        dispatch(editorActions.resetPipelineEditor());
      };
    }, [dispatch]);
    // Get standard initial values for create mode (pipelines use the same structure as applications)
    const { initialValues: createInitialValues } = useCreateApplicationInitialValues(true); // true for pipeline

    // Fetch version details in edit mode only
    const isPublishedPipeline = pipeline?.entity_meta?.project_id == PUBLIC_PROJECT_ID;
    const {
      data: privateVersionDetails,
      error: privateError,
      refetch: refetchPrivateVersionDetails,
    } = useGetApplicationVersionDetailQuery(
      projectId && pipelineId && versionId && isVisible && !isCreateMode && !isPublishedPipeline
        ? { projectId: pipeline.entity_meta?.project_id || projectId, applicationId: pipelineId, versionId }
        : { skip: true },
      {
        skip: !isVisible || !projectId || !pipelineId || !versionId || isCreateMode || isPublishedPipeline,
        refetchOnMountOrArgChange: true,
      },
    );
    const {
      data: publicAppDetails,
      error: publicError,
      refetch: refetchPublicAppDetails,
    } = usePublicApplicationDetailsQuery(
      { applicationId: pipelineId },
      { skip: !isVisible || !pipelineId || !isPublishedPipeline || isCreateMode },
    );
    const versionDetails = isPublishedPipeline ? publicAppDetails : privateVersionDetails;
    const error = isPublishedPipeline ? publicError : privateError;
    const refetchVersionDetails = isPublishedPipeline
      ? refetchPublicAppDetails
      : refetchPrivateVersionDetails;
    const { refetchAgentVersionDetailsOnClose } = useRefetchAgentVersionDetailsOnClose({
      refetchVersionDetails,
    });
    const onClose = useCallback(() => {
      onClosePipelineEditor?.();
      refetchAgentVersionDetailsOnClose();
    }, [onClosePipelineEditor, refetchAgentVersionDetailsOnClose]);
    // Transform API response to pipeline participant format for chat context
    const handlePipelineCreated = useCallback(
      result => {
        if (result && onPipelineCreated) {
          const createdPipeline = {
            participantType: ChatParticipantType.Pipelines,
            ...result,
            agent_type: result.version_details?.agent_type || 'pipeline',
            entity_settings: {
              ...result.entity_settings,
              version_id: result.version_details?.id,
              agent_type: result.version_details?.agent_type || 'pipeline',
            },
          };

          onPipelineCreated(createdPipeline);
        }
      },
      [onPipelineCreated],
    );

    const fileReaderEnhancerRef = useRef();

    // Prepare initial values for the formik
    const initialValues = useMemo(() => {
      if (isCreateMode) {
        return createInitialValues;
      }

      // Edit mode: validate version details to prevent using stale cached data
      if (versionDetails) {
        const currentVersionId = versionDetails.version_details?.id || versionDetails.id;
        const isValidVersion = currentVersionId === versionId;

        if (isValidVersion) {
          const savedName = savedNameRef.current?.id === pipelineId ? savedNameRef.current.name : null;
          const pipelineName = savedName || pipeline?.meta?.name || pipeline?.name || '';

          // Use nested structure if available, otherwise flatten
          if (versionDetails.version_details) {
            return {
              ...versionDetails,
              id: pipelineId,
              name: pipelineName,
              llm_settings: versionDetails.version_details.llm_settings,
            };
          }

          return {
            ...versionDetails,
            id: pipelineId,
            name: pipelineName,
            version_details: {
              ...versionDetails,
              llm_settings: versionDetails.llm_settings,
            },
          };
        }
        // If version doesn't match, fall through to fallback
      }

      // Fallback: return basic structure while waiting for correct version data
      if (pipeline && pipelineId) {
        return {
          id: pipelineId,
          name: pipeline?.meta?.name || pipeline?.name || '',
          description: '', // Will be populated when API data loads
          version_details: {
            instructions: '',
            llm_settings: {
              model_name: '',
              model_project_id: projectId,
              // No model is selected yet in this placeholder state (real settings load once
              // version data arrives) — default to non-reasoning shape rather than hardcoding
              // both temperature and reasoning_effort together (issue #5821).
              temperature: 0.7,

              max_tokens: 4096,
            },
            variables: pipeline?.entity_settings?.variables || [],
            conversation_starters: [],
            tags: [],
            welcome_message: '',
            agent_type: 'react', // Default for pipelines
            meta: {
              icon_meta: pipeline?.entity_settings?.icon_meta || null,
            },
          },
        };
      }

      return {};
    }, [isCreateMode, versionDetails, pipeline, pipelineId, createInitialValues, versionId, projectId]);

    // Initialize Redux state when versionDetails changes (matches Pipelines page pattern)
    // Triggers on initial load and after save when RTK Query cache updates
    useEffect(() => {
      if (isCreateMode || !versionDetails) {
        return;
      }

      const currentVersionId = versionDetails.version_details?.id || versionDetails.id;

      // Prevent initialization with stale RTK Query cached data - reject if version IDs don't match
      if (currentVersionId !== versionId) {
        return;
      }

      // Extract instructions from nested or flat API response structure
      const instructions = versionDetails.version_details?.instructions || versionDetails.instructions || '';

      // Skip re-initialization when instructions haven't changed.
      // This handles the case where versionDetails refetches due to toolkit
      // association changes (only tools[] is updated, instructions is unchanged on
      // the backend). Without this guard, initThePipeline would overwrite the
      // Redux YAML state that onRemoveTool already correctly updated, causing
      // removed tool node data to reappear when switching to the Flow tab.
      if (instructions === lastInitializedInstructionsRef.current) {
        return;
      }
      lastInitializedInstructionsRef.current = instructions;

      // Parse YAML instructions (empty string is valid - will create just an END node)
      let parsedYamlJson;
      try {
        parsedYamlJson = YAML.load(instructions);
      } catch {
        return;
      }

      const pipelineSettings =
        versionDetails.version_details?.pipeline_settings || versionDetails.pipeline_settings;
      const orientation = pipelineSettings?.orientation || FlowEditorConstants.ORIENTATION.vertical;
      const { nodes: parsedNodes, edges: parsedEdges } = ParsePipelineHelpers.parseYaml(
        parsedYamlJson,
        orientation,
      );
      // Keep the saved layout, so a Save from here doesn't overwrite it; only unplaced nodes get arranged
      const savedNodes =
        versionDetails.version_details?.pipeline_settings?.nodes ||
        versionDetails.pipeline_settings?.nodes ||
        [];
      const { nodes, edges } = LayoutHelpers.mergeCanvasPositions({
        nodes: parsedNodes,
        edges: parsedEdges,
        flowNodes: savedNodes,
        orientation,
      });

      // initThePipeline sets resetFlag, triggering FlowEditor to sync its local state
      const layout_version =
        versionDetails.version_details?.pipeline_settings?.layout_version ||
        versionDetails.pipeline_settings?.layout_version;
      const initialPipeline = {
        nodes,
        edges,
        yamlJsonObject: parsedYamlJson,
        yamlCode: instructions,
        layout_version,
        orientation,
      };

      // Keep our own baseline in sync so the snapshot always uses THIS pipeline's
      // server version as initState, not whatever another tab last wrote to Redux.
      ownInitStateRef.current = structuredClone(initialPipeline);

      dispatch(actions.initThePipeline(initialPipeline));
      dispatch(editorActions.resetPipelineEditor());
    }, [dispatch, isCreateMode, versionDetails, versionId]);

    const handleTabChange = useCallback((event, newValue) => {
      setActiveTab(newValue);
    }, []);

    // Skills and tools attached by "Apply without Saving" of Edit with AI are detached when Discarded or when leaving
    // unsaved, and they count as unsaved changes (the same as the full pipeline page)
    // The version comes from the pipeline entity, not the form, which is a placeholder while this tab is hidden
    const { detachAppliedSkills, clearAppliedSkills } = useDetachAppliedSkills(versionId);
    // A version Edit with AI saved as a new version is what the chat participant runs now, as after a normal save
    const headerAction = useMemo(
      () =>
        isCreateMode ? null : (
          <AIEditPipelineButton
            onVersionCreated={onVersionCreated}
            hideSaveAsVersion
          />
        ),
      [isCreateMode, onVersionCreated],
    );

    const handleDiscard = useCallback(() => {
      // Reset the form to initial values
      fileReaderEnhancerRef.current?.restoreValue(initialValues?.version_details?.instructions || '');
      detachAppliedSkills();
      setIsDirty(false);
      setIsYamlDirty(false);
      dispatch(actions.resetPipeline());
      dispatch(editorActions.resetPipelineEditor());
    }, [dispatch, detachAppliedSkills, initialValues?.version_details?.instructions]);

    // Reset dirty states after save; versionDetails useEffect handles Redux updates
    const handleSaveSuccess = useCallback(
      savedFormData => {
        if (savedFormData?.name) savedNameRef.current = { id: pipelineId, name: savedFormData.name };
        // Saved: the skills are part of the version now
        clearAppliedSkills();
        setIsDirty(false);
        setIsYamlDirty(false);
        onAttachmentToolChange?.(pipeline?.entity_meta?.id);

        // Notify parent component if needed
        if (onPipelineSaved && savedFormData) {
          trackEvent(GA_EVENT_NAMES.PIPELINE_MODIFIED_FROM_CHAT, {
            [GA_EVENT_PARAMS.ENTITY]: 'pipeline',
            [GA_EVENT_PARAMS.PIPELINE_ID]: pipelineId,
            [GA_EVENT_PARAMS.MODIFICATION_TYPE]: 'config_update',
            [GA_EVENT_PARAMS.TIMESTAMP]: new Date().toISOString(),
            [GA_EVENT_PARAMS.PIPELINE_NAME]: savedFormData.name || 'unknown',
          });
          onPipelineSaved(savedFormData);
        }
      },
      [
        clearAppliedSkills,
        onAttachmentToolChange,
        onPipelineSaved,
        pipeline?.entity_meta?.id,
        pipelineId,
        trackEvent,
      ],
    );

    const handleAttachmentToolChange = useCallback(() => {
      onAttachmentToolChange?.(pipeline?.entity_meta?.id);
      // Refetch agent details to get updated attachment/tool configuration
      if (refetchVersionDetails && !isCreateMode) {
        refetchVersionDetails();
      }
    }, [isCreateMode, onAttachmentToolChange, pipeline?.entity_meta?.id, refetchVersionDetails]);
    // Early return null when pipeline is null and not in create mode
    if (!pipeline && !isCreateMode) {
      return null;
    }

    const editorTitle = isCreateMode
      ? 'Create New Pipeline'
      : pipeline?.meta?.name || pipeline?.name || 'Unnamed Pipeline';
    const editorSubtitle = isCreateMode ? '' : initialValues?.version_details?.name;
    const styles = pipelineEditorStyles();

    return (
      <InstructionsInputRefProvider inputRef={fileReaderEnhancerRef}>
        <BaseEditor
          isVisible={isVisible}
          isDirty={totalDirty}
          setIsDirty={setIsDirtyGuarded}
          onClose={onClose}
          title={editorTitle}
          subtitle={editorSubtitle}
          onDiscard={handleDiscard}
          initialValues={initialValues}
          validationSchema={getValidateSchema}
          error={error}
          disableNavBlocking={disableNavBlocking}
          closeButtonTestId="pipeline-canvas-close-button"
          formContent={
            !isCreateMode ? (
              <EditorTabBar
                tabs={PIPELINE_TABS}
                value={activeTab}
                onChange={handleTabChange}
                ariaLabel="pipeline editor tabs"
              />
            ) : null
          }
          saveButton={
            isCreateMode ? (
              <CreateApplicationSaveButton
                onSuccess={handlePipelineCreated}
                data-testid="agent-save-button"
              />
            ) : (
              <SaveApplicationButton onSuccess={handleSaveSuccess} />
            )
          }
          headerAction={headerAction}
          isPublic={!canEditIt}
        >
          <ApplicationValidator
            agentId={pipelineId}
            projectId={pipeline?.entity_meta?.project_id || projectId}
            isCreateMode={isCreateMode}
          />
          <PipelineAttachmentYamlSync
            isVisible={isVisible}
            pipelineKey={pipelineKey}
          />

          {isCreateMode && (
            <CreateAgentForm
              sx={styles.createForm}
              showInstructions={false}
              entityType="pipeline"
            />
          )}

          {/* Configuration Tab Content */}
          {activeTab === 0 && (
            <PipelineEditorContent
              viewMode={viewMode}
              canEditIt={canEditIt}
              isPublic={isPublic}
              pipelineId={pipelineId}
              projectId={projectId}
              handleAttachmentToolChange={handleAttachmentToolChange}
              onConversationStartersChange={onConversationStartersChange}
              entityProjectId={pipeline?.entity_meta?.project_id}
              isCreateMode={isCreateMode}
            />
          )}

          {/* Flow Editor Tab Content */}
          {activeTab === 1 && !isCreateMode && (
            <ContentContainer sx={styles.flowEditorContainer}>
              <EditorPanel
                ref={editorPanelRef}
                setYamlDirty={setIsYamlDirtyGuarded}
                disabled={viewMode === ViewMode.Public}
                stopRun={onStopRun}
                isVisible={isVisible}
              />
            </ContentContainer>
          )}

          {/* Show message for Flow editor in create mode */}
          {activeTab === 1 && isCreateMode && (
            <Box sx={styles.createModeMessage}>Save the pipeline to access the flow editor.</Box>
          )}
        </BaseEditor>
      </InstructionsInputRefProvider>
    );
  }),
);

PipelineEditor.displayName = 'PipelineEditor';

/** @type {MuiSx} */
const pipelineEditorStyles = () => ({
  createForm: {
    margin: '0 auto',
    maxWidth: '100%',
    width: '100%',
    padding: '1rem',
  },
  flowEditorContainer: {
    height: 'calc(100% + 1rem)',
    marginLeft: '-1rem',
    marginRight: '-1rem',
    marginBottom: '-1rem',
  },
  hiddenTab: {
    display: 'none',
  },
  createModeMessage: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '12.5rem',
    color: 'text.secondary',
    fontStyle: 'italic',
  },
});

export default PipelineEditor;
