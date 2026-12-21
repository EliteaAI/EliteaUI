import { registerReducer } from '@/[fsd]/shared/config/reducerRegistry';
import { createSlice } from '@reduxjs/toolkit';

// Tools and skills "Apply without Saving" of Edit with AI attached to the open agent version straight away (each is
// a relation request of its own, not part of the form). Discard detaches them again, so this outlives the modal.
// Each entry names the relation, so it can be undone:
//   { kind: 'toolkit', toolkitId, entityId, versionId }
//   { kind: 'application', applicationId, applicationProjectId, applicationVersionId, entityId, versionId }
//   { kind: 'skill', skillId, skillProjectId, versionId }
// What an Apply removed is kept too (`removed`), with what is needed to attach it again: a toolkit's `selectedTools`,
// an agent's `applicationVersionId`, a skill's `skillVersionId`. Discard attaches those again.
const entryKey = entry =>
  [entry.kind, entry.versionId, entry.toolkitId ?? entry.applicationId ?? entry.skillId].join(':');

const agentAppliedAttachmentsSlice = createSlice({
  name: 'agentAppliedAttachments',
  initialState: {
    attached: [],
    removed: [],
  },
  reducers: {
    // A second Apply adds to the list; a relation already in it is not added twice. Attaching what an earlier Apply
    // removed puts it back as it was, so it is no longer a change.
    addAppliedAttachments: (state, action) => {
      const known = new Set(state.attached.map(entryKey));
      (action.payload || []).forEach(entry => {
        const key = entryKey(entry);
        const wasRemoved = state.removed.some(item => entryKey(item) === key);
        if (wasRemoved) {
          state.removed = state.removed.filter(item => entryKey(item) !== key);
        } else if (!known.has(key)) {
          known.add(key);
          state.attached.push(entry);
        }
      });
    },
    // What an Apply removed. Removing what an earlier Apply attached just undoes that one, so it leaves no trace.
    addRemovedAttachments: (state, action) => {
      const known = new Set(state.removed.map(entryKey));
      (action.payload || []).forEach(entry => {
        const key = entryKey(entry);
        const wasAttached = state.attached.some(item => entryKey(item) === key);
        if (wasAttached) {
          state.attached = state.attached.filter(item => entryKey(item) !== key);
        } else if (!known.has(key)) {
          known.add(key);
          state.removed.push(entry);
        }
      });
    },
    // Takes the entries of one version out, keeping those of other versions
    removeAppliedAttachmentsOfVersion: (state, action) => {
      state.attached = state.attached.filter(entry => entry.versionId !== action.payload);
      state.removed = state.removed.filter(entry => entry.versionId !== action.payload);
    },
    // A Save (or Save as Version) makes the attachments part of the saved agent
    clearAppliedAttachments: state => {
      state.attached = [];
      state.removed = [];
    },
  },
});

export const selectAppliedAttachmentsOfVersion = (state, versionId) =>
  (state[agentAppliedAttachmentsSlice.name]?.attached ?? []).filter(entry => entry.versionId === versionId);

export const selectRemovedAttachmentsOfVersion = (state, versionId) =>
  (state[agentAppliedAttachmentsSlice.name]?.removed ?? []).filter(entry => entry.versionId === versionId);

export const { name, actions } = agentAppliedAttachmentsSlice;
registerReducer(agentAppliedAttachmentsSlice.name, agentAppliedAttachmentsSlice.reducer);

export default agentAppliedAttachmentsSlice.reducer;
