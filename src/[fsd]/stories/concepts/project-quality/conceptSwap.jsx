// Which stories show Project Quality instead of the team's Monitoring page: the switch in ./swaps renders the team's
// page unless a story wraps the screen in <QualitySwapProvider value={{ quality: true }}>. See CONCEPT_SWAPS in
// .storybook/main.js.
import { createContext, useContext } from 'react';

const QualitySwapContext = createContext({});

export const QualitySwapProvider = QualitySwapContext.Provider;

export const useQualitySwap = () => useContext(QualitySwapContext);
