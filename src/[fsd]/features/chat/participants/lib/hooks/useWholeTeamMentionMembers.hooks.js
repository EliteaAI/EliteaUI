import { useMemo } from 'react';

import { useDebounceValue, useUserList } from '@/[fsd]/shared/lib/hooks';

import { toMemberParticipant } from '../helpers/participants.helpers';

const MEMBERS_PAGE_SIZE = 50;
const MEMBERS_CACHE_KEY = 'chat-input-mentions';
const SEARCH_DEBOUNCE_MS = 300;
const NO_MEMBERS = [];

// Whole Team: anyone in the project can be mentioned, so the "@" list asks the server, filtered by the typed text
export const useWholeTeamMentionMembers = ({ isWholeTeamChat, isOpen, atQuery = '' }) => {
  const search = useDebounceValue(atQuery.slice(1), SEARCH_DEBOUNCE_MS).trim();
  const { data } = useUserList({
    sortBy: 'name',
    sortOrder: 'asc',
    query: search,
    pageSize: MEMBERS_PAGE_SIZE,
    cacheKey: MEMBERS_CACHE_KEY,
    forceSkip: !isWholeTeamChat || !isOpen,
  });
  const rows = data?.rows;

  return useMemo(() => (rows ? rows.map(toMemberParticipant) : NO_MEMBERS), [rows]);
};
