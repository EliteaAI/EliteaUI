// Slot props that make a FolderAccordion read as a group header (Pinned, Today...):
// the arrow takes the place of the folder icon, and the rows under it start on the header's own line,
// because the only indent in the list is inside a folder
/** @type {Record<string, object>} */
export const groupAccordionSlotProps = {
  summary: { sx: { paddingInline: '0 !important', minHeight: '0 !important', height: '100%' } },
  summaryContainer: {
    sx: { padding: '0.25rem 0.25rem 0.25rem 0.5rem !important', height: '2.25rem' },
  },
  // The space under a group belongs to its open part: a folded group is one row high, like a folder
  detail: { sx: { paddingLeft: '0 !important', paddingBottom: '0.5rem' } },
  sx: { background: 'transparent !important', boxShadow: 'none' },
};
