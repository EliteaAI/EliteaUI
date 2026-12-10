import { useCallback, useEffect, useState } from 'react';

import { useSocket } from '@/[fsd]/features/auth/lib/hooks';
import { sioEvents } from '@/common/constants';

// ISO timestamps from the server compare correctly as strings
const isNewer = (candidate, current) =>
  Boolean(candidate?.text) && (!current?.updated_at || (candidate.updated_at || '') > current.updated_at);

// Persisted on conversation.meta.recap; live updates arrive to the whole chat room.
export const useChatRecap = ({ conversationUuid, storedRecap }) => {
  const [recap, setRecap] = useState(storedRecap || null);

  useEffect(() => {
    setRecap(null);
  }, [conversationUuid]);

  // A refetch can carry older meta than the live update already shown
  useEffect(() => {
    setRecap(prev => (isNewer(storedRecap, prev) ? storedRecap : prev));
  }, [storedRecap]);

  const handleRecapReady = useCallback(
    payload => {
      if (payload?.conversation_id !== conversationUuid) return;
      setRecap(prev => (isNewer(payload?.recap, prev) ? payload.recap : prev));
    },
    [conversationUuid],
  );

  useSocket(sioEvents.chat_recap_ready, handleRecapReady);

  return recap;
};
