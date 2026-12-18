import { registerReducer } from '@/[fsd]/shared/config/reducerRegistry';
import { createSlice } from '@reduxjs/toolkit';

// Tools and skills "Apply without Saving" of Edit with AI attached to the open agent version straight away (each is
// a relation request of its own, not part of the form). Discard detaches them again, so this outlives the modal.
// Each entry names the relation, so it can be undone:
//   { kind: 'toolkit', toolkitId, entityId, versionId }
//   { kind: 'application', applicationId, applicationProjectId, applicationVersionId, entityId, versionId }
//   { kind: 'skill', skillId, skillProjectId, versionId }
const entryKey = entry =>
  [entry.kind, entry.versionId, entry.toolkitId ?? entry.applicationId ?? entry.skillId].join(':');

const agentAppliedAttachmentsSlice = createSlice({
  name: 'agentAppliedAttachments',
  initialState: {
    attached: [],
  },
  reducers: {
    // A second Apply adds to the list; a relation already in it is not added twice
    addAppliedAttachments: (state, action) => {
      const known = new Set(state.attached.map(entryKey));
      (action.payload || []).forEach(entry => {
        if (!known.has(entryKey(entry))) {
          known.add(entryKey(entry));
          state.attached.push(entry);
        }
      });
    },
    // Takes the entries of one version out, keeping those of other versions
    removeAppliedAttachmentsOfVersion: (state, action) => {
      state.attached = state.attached.filter(entry => entry.versionId !== action.payload);
    },
    // A Save (or Save as Version) makes the attachments part of the saved agent
    clearAppliedAttachments: state => {
      state.attached = [];
    },
  },
});

export const selectAppliedAttachmentsOfVersion = (state, versionId) =>
  (state[agentAppliedAttachmentsSlice.name]?.attached ?? []).filter(entry => entry.versionId === versionId);

export const { name, actions } = agentAppliedAttachmentsSlice;
registerReducer(agentAppliedAttachmentsSlice.name, agentAppliedAttachmentsSlice.reducer);

export default agentAppliedAttachmentsSlice.reducer;
