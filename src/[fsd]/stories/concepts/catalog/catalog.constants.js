// Sizes the catalog concept's list and card share.

// The grid cell: the card's top band with details (3.75rem) + three lines of bodySmall in their box (3.5rem) and the
// slot's bottom padding (0.75rem) + the bottom band with details (2.25rem) + the card's margins (1.25rem)
export const CONCEPT_CARD_HEIGHT = '11.5rem';

// «Used by» › Not in any agent of the Skills project list: the address and the list request (a name the back end will
// choose; dev has no such filter yet)
export const NOT_IN_AGENTS_PARAM = 'not_in_agents';

// What every catalog story replaces (conceptSwap), so a walk from one story to another page stays in the concept; the
// two Discover tabs take the story's starting state
export const CATALOG_CONCEPT = { catalog: true, agentsDiscover: {}, skillsDiscover: {} };
