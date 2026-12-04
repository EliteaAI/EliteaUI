import { useCallback, useContext, useRef, useState } from 'react';

import { useFormikContext } from 'formik';
import { flushSync } from 'react-dom';

import { NodeYamlHelpers } from '@/[fsd]/features/pipelines/flow-editor/lib/helpers';
import { NodeDraftApplyHelpers } from '@/[fsd]/features/pipelines/node-ai-draft/lib/helpers';
import { usePipelineAttachments } from '@/[fsd]/features/pipelines/tool-picker/lib/hooks';
import { FlowEditorContext } from '@/[fsd]/shared/lib/context';
import { useToast } from '@/[fsd]/shared/lib/hooks';

export const NODE_CHANGED_ERROR = 'This node changed while you were reviewing. Generate a new draft.';

// The node is gone from the editor's YAML, or differs from the one the modal opened with
const isNodeChanged = (yaml, snapshot) => {
  const node = NodeYamlHelpers.findYamlNode(yaml?.nodes, snapshot.id);
  return !node || !NodeYamlHelpers.isSameNode(node, snapshot);
};

/**
 * Apply as one unsaved editor step: the node, the checked new state variables and the attachments (spec AC-24).
 * Nothing is written when the node changed since `snapshot` (AC-29), in this editor or saved elsewhere
 * (`isSavedNodeChanged`), or when an attachment can't be built.
 * Header Discard reverts all of it (AC-25): the YAML through the pipeline reset, the tools through Formik.
 */
export const useApplyNodeDraft = ({ snapshot, isSavedNodeChanged }) => {
  const { yamlJsonObject, setYamlJsonObject, resyncFlowFromYaml } = useContext(FlowEditorContext);
  const { values, setFieldValue } = useFormikContext();
  const { prepareToolkitAttachment, prepareApplicationAttachment } = usePipelineAttachments();
  const { toastSuccess } = useToast();
  const [error, setError] = useState(null);
  const [isApplying, setIsApplying] = useState(false);
  const applyingRef = useRef(false);
  // Apply awaits the saved-node check and the attachments; the YAML it writes must be the editor's as it is after them
  const yamlRef = useRef(yamlJsonObject);
  yamlRef.current = yamlJsonObject;

  const buildAttachment = useCallback(
    ({ entity_type: entityType, id, name }) =>
      entityType === 'toolkit' || entityType === 'mcp'
        ? prepareToolkitAttachment({ id, name }, { mcp: entityType === 'mcp', toolkitName: name })
        : prepareApplicationAttachment({ id, name }),
    [prepareToolkitAttachment, prepareApplicationAttachment],
  );

  const apply = useCallback(
    async (draft, sandboxTools) => {
      if (applyingRef.current) return false;
      if (isNodeChanged(yamlJsonObject, snapshot)) {
        setError(NODE_CHANGED_ERROR);
        return false;
      }
      applyingRef.current = true;
      setIsApplying(true);
      try {
        if (await isSavedNodeChanged?.()) {
          setError(NODE_CHANGED_ERROR);
          return false;
        }
        const attachments = await Promise.all((draft.attachments || []).map(buildAttachment));
        // A failed lookup was toasted by the builder; applying without it would drop the node's toolkit
        if (attachments.some(tool => !tool)) return false;

        const latest = yamlRef.current;
        if (isNodeChanged(latest, snapshot)) {
          setError(NODE_CHANGED_ERROR);
          return false;
        }
        const nextYaml = NodeDraftApplyHelpers.applyDraftToPipeline(latest, draft.node, draft.newState);
        // Tools and YAML render together, or reconcile sees the new node without its attachment and drops it
        // (the same reason usePipelineAttachments.addToolWithNode uses flushSync)
        flushSync(() => {
          setFieldValue(
            'version_details.tools',
            NodeDraftApplyHelpers.mergeDraftTools(values?.version_details?.tools, sandboxTools, attachments),
          );
          setYamlJsonObject(nextYaml);
        });
        resyncFlowFromYaml?.(nextYaml);
        setError(null);
        toastSuccess('Node updated with AI. Review and save the pipeline.');
        return true;
      } finally {
        applyingRef.current = false;
        setIsApplying(false);
      }
    },
    [
      yamlJsonObject,
      snapshot,
      isSavedNodeChanged,
      buildAttachment,
      setFieldValue,
      values?.version_details?.tools,
      setYamlJsonObject,
      resyncFlowFromYaml,
      toastSuccess,
    ],
  );

  return { apply, error, isApplying };
};
