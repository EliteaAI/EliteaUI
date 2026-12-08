import { createContext, useContext } from 'react';

// The skill controls the host of the compare dialog supplies (this entity cannot import the skill feature):
// `renderSkillVersionSelect({ skill, onSelect })`, `renderSkillContentEditor({ skill, edit, onChange })`
// `renderSkillContentDiff({ skill, other, edit, otherEdit, editable, onChange, onEdit, editLabel, editTestId })`
// (what differs from the skill on the other side, if there is one; "Include project context" to change when
// `editable`; the Edit button of the instructions, which calls `onEdit`)
// and, comparing with a public version, `resolveSkillToAttach(skill)`: the skill of this project to attach.
// Without a provider there are no controls.
export const CompareSkillControlsContext = createContext({});

export const useCompareSkillControls = () => useContext(CompareSkillControlsContext);
