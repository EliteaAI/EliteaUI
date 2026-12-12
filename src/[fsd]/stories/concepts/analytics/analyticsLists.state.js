import { createContext, useCallback, useContext } from 'react';

export const ListStateContext = createContext(null);

// Keep controls when returning from another tab, as the prototype keeps SW and G.
export const useListState = (key, initial, shared = false) => {
  const { tab, values, setValues } = useContext(ListStateContext);
  const name = shared ? key : `${tab}:${key}`;
  const value = values[name] ?? initial;
  const setValue = useCallback(
    next => {
      setValues(previous => ({
        ...previous,
        [name]: typeof next === 'function' ? next(previous[name] ?? initial) : next,
      }));
    },
    [name, initial, setValues],
  );
  return [value, setValue];
};
