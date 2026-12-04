import { useCallback, useEffect, useRef } from 'react';

import YAML from 'js-yaml';

import { NodeYamlHelpers } from '@/[fsd]/features/pipelines/flow-editor/lib/helpers';
import { useLazyGetApplicationVersionDetailQuery } from '@/api/applications';

/**
 * Detects a save of the same node made elsewhere (another tab or user) while the modal is open (AC-29).
 * The editor's own state can't show it, so the saved node is read when the modal opens (baseline) and again on
 * Apply. The baseline is never refreshed while the modal is open: a draft is built from this editor's node, so
 * once the node was saved elsewhere every Apply stays refused, or it would overwrite that save. The way out is to
 * close the modal and reload the pipeline. A failed read answers "not changed": a false conflict is worse than a
 * missed one.
 * `guard: true` gives the read its own cache entry: a refreshed shared entry would re-initialize the editor behind
 * the modal from the other tab's save and drop the unsaved edits.
 */
export const useSavedNodeGuard = ({ projectId, applicationId, versionId, nodeId }) => {
  const [fetchVersion] = useLazyGetApplicationVersionDetailQuery();
  // The latest baseline read: a promise of `{ node }`, or of null when it failed
  const baselineRef = useRef(null);

  const readSavedNode = useCallback(async () => {
    const detail = await fetchVersion({ projectId, applicationId, versionId, guard: true }).unwrap();
    const nodes = YAML.load(detail?.instructions || '')?.nodes;
    return { node: NodeYamlHelpers.findYamlNode(Array.isArray(nodes) ? nodes : [], nodeId) };
  }, [fetchVersion, projectId, applicationId, versionId, nodeId]);

  useEffect(() => {
    baselineRef.current = versionId ? readSavedNode().catch(() => null) : null;
  }, [versionId, readSavedNode]);

  const isChanged = useCallback(async () => {
    if (!versionId) return false;
    const baseline = await baselineRef.current;
    if (!baseline) return false;
    try {
      const { node } = await readSavedNode();
      // Not saved at the baseline: only a save made since then is a change, not a node added in this editor
      if (!baseline.node) return Boolean(node);
      return !node || !NodeYamlHelpers.isSameNode(node, baseline.node);
    } catch {
      return false;
    }
  }, [versionId, readSavedNode]);

  return { isChanged };
};
