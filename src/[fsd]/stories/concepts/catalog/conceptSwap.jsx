// Which parts of the team's Agents page a catalog concept story replaces. The switches in ./swaps render the team's code
// unless a story wraps the screen in <ConceptSwapProvider value={{ catalog: true }}>. See CONCEPT_SWAPS in
// .storybook/main.js.
import { createContext, useContext } from 'react';

const ConceptSwapContext = createContext({});

export const ConceptSwapProvider = ConceptSwapContext.Provider;

export const useConceptSwap = () => useContext(ConceptSwapContext);
