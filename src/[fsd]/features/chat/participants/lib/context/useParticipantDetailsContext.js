import { createContext, useContext } from 'react';

export const ParticipantDetailsContextObject = createContext(null);

export const useParticipantDetailsContext = () => {
  const context = useContext(ParticipantDetailsContextObject);
  if (!context) {
    throw new Error('useParticipantDetailsContext must be used within ParticipantDetailsProvider');
  }
  return context;
};
