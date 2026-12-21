import { registerReducer } from '@/[fsd]/shared/config/reducerRegistry';
import { createSlice } from '@reduxjs/toolkit';

// Skills "Apply without Saving" of Edit with AI attached to the open pipeline version straight away (a skill is
// a separate relation request, not part of the form). Discard and leaving the page without saving detach them
// again, so this outlives the page component. Each entry: { skillId, skillProjectId, versionId }.
const entryKey = ({ skillId, skillProjectId, versionId }) => `${versionId}:${skillProjectId}:${skillId}`;

const pipelineSkillAttachmentsSlice = createSlice({
  name: 'pipelineSkillAttachments',
  initialState: {
    attached: [],
  },
  reducers: {
    // A second Apply adds to the list; a skill already in it is not added twice
    addAttachedSkills: (state, action) => {
      const known = new Set(state.attached.map(entryKey));
      (action.payload || []).forEach(entry => {
        if (!known.has(entryKey(entry))) {
          known.add(entryKey(entry));
          state.attached.push(entry);
        }
      });
    },
    clearAttachedSkills: state => {
      state.attached = [];
    },
    // The skills of one version were detached again (the user moved to another version): forget only those
    removeAttachedSkillsOfVersion: (state, action) => {
      state.attached = state.attached.filter(entry => entry.versionId !== action.payload);
    },
  },
});

export const selectAttachedSkills = state => state[pipelineSkillAttachmentsSlice.name]?.attached ?? [];
export const selectAttachedSkillsOfVersion = (state, versionId) =>
  selectAttachedSkills(state).filter(entry => entry.versionId === versionId);

export const { name, actions } = pipelineSkillAttachmentsSlice;
registerReducer(pipelineSkillAttachmentsSlice.name, pipelineSkillAttachmentsSlice.reducer);

export default pipelineSkillAttachmentsSlice.reducer;
