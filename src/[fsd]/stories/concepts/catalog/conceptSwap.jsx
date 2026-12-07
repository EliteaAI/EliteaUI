// Which parts of the team's Agents page a catalog concept story replaces. The switches in ./swaps render the team's code
// unless a story wraps the screen in <ConceptSwapProvider value={{ catalog: true }}>. See CONCEPT_SWAPS in
// .storybook/main.js.
import { createContext, memo, useContext, useEffect, useMemo, useRef } from 'react';

const ConceptSwapContext = createContext({});

export const ConceptSwapProvider = memo(props => {
  const { value, children } = props;
  const leftTabs = useRef(new Set());
  const swap = useMemo(() => ({ ...value, leftTabs: leftTabs.current }), [value]);
  return <ConceptSwapContext.Provider value={swap}>{children}</ConceptSwapContext.Provider>;
});

ConceptSwapProvider.displayName = 'ConceptSwapProvider';

export const useConceptSwap = () => useContext(ConceptSwapContext);

const NO_START = {};

// The state a Discover tab opens with: the story's own (a card open, a category picked) the first time, then the usual
// one, as in the product — a person who left for Yours, Team or another page comes back to the list
export const useDiscoverStart = name => {
  const { [name]: start, leftTabs } = useConceptSwap();
  useEffect(
    () => () => {
      leftTabs?.add(name);
    },
    [leftTabs, name],
  );
  return start && leftTabs?.has(name) ? NO_START : start;
};
